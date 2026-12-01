"""Build the public archive, translation links, feeds, and search catalog."""

from datetime import timezone
from email.utils import format_datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import posixpath
import re
from urllib.parse import urljoin
from xml.etree import ElementTree as ET

from mkdocs.exceptions import PluginError
from mkdocs.plugins import event_priority


_TRANSLATED_ROUTES = {
    "": "en/",
    "about/": "en/about/",
    "timeline/": "en/timeline/",
    "category/": "en/category/",
    "topics/": "en/topics/",
    "search/": "en/search/",
}
_pages = {}
_posts = {"zh": [], "en": []}
_alternates = {}
_topics = {}
_series = {}
_courses = {}

# Fenced code, inline code and math keep their double brackets.
_LITERAL = re.compile(
    r"(?P<fence>^[ >\t]*(?P<mark>`{3,}|~{3,}).*?^[ >\t]*(?P=mark)[ \t]*$)"
    r"|(?P<tick>`+)(?!`).+?(?<!`)(?P=tick)(?!`)|\$\$.+?\$\$|\$[^$\n]+\$",
    re.S | re.M,
)
_WIKILINK = re.compile(r"(?<!!)\[\[([^\[\]|#\n]*)(#[^\[\]|\n]+)?(?:\\?\|([^\[\]\n]+))?\]\]")


class _PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def _plain(html):
    parser = _PlainText()
    parser.feed(html)
    return " ".join(" ".join(parser.parts).split())


def _ordered(posts):
    return sorted(posts, key=lambda post: post.meta["published_at"], reverse=True)


def _language(url):
    return "en" if url.startswith("en/") else "zh"


def _category_label(config, category):
    return config.extra.get("category_labels", {}).get(category.title, category.title)


@event_priority(-100)
def on_nav(nav, *, config, files):
    for title, path in (("分类", "category/index.md"), ("时间线", "timeline/index.md")):
        section = next((item for item in nav.items if item.title == title), None)
        file = files.get_file_from_path(path)
        if section and file and file.page not in section.children:
            section.children.insert(0, file.page)
            file.page.parent = section
    return nav


def on_page_markdown(markdown, *, page, config, files):
    """Turn [[note|text]] into a link, or into plain text when the note is unpublished."""
    if "[[" not in markdown:
        return markdown
    notes = {}
    for file in files.documentation_pages():
        name = posixpath.splitext(posixpath.basename(file.src_uri))[0]
        notes.setdefault(name, []).append(file)

    def link(match):
        name, anchor, text = (part or "" for part in match.groups())
        label = text or name or anchor.lstrip("#")
        targets = notes.get(name, [])
        if len(targets) > 1:
            raise PluginError(f"Ambiguous wikilink {name!r} in {page.file.src_uri}")
        if not targets:
            return label
        path = posixpath.relpath(targets[0].src_uri, posixpath.dirname(page.file.src_uri) or ".")
        return f"[{label}](<{path}>)"

    parts, end = [], 0
    for literal in _LITERAL.finditer(markdown):
        parts += [_WIKILINK.sub(link, markdown[end:literal.start()]), literal.group()]
        end = literal.end()
    return "".join(parts) + _WIKILINK.sub(link, markdown[end:])


def on_env(env, *, config, files):
    global _pages, _posts, _alternates, _topics, _series, _courses
    _pages = {
        file.page.url: file.page
        for file in files.documentation_pages() if file.page is not None
    }
    _posts = {
        language: _ordered(page for page in _pages.values()
                           if _language(page.url) == language and page.meta.get("published_at"))
        for language in ("zh", "en")
    }
    alternates = {}
    pairs = list(_TRANSLATED_ROUTES.items()) + [
        (post.meta.get("translation_of"), post.url) for post in _posts["en"]
    ]
    for zh, en in pairs:
        if zh not in _pages or en not in _pages or zh in alternates or en in alternates:
            raise PluginError(f"Missing or duplicate translation pair: {zh!r} and {en!r}")
        alternates[zh] = _pages[en]
        alternates[en] = _pages[zh]
    _alternates = alternates
    _topics = {}
    _series = {}
    for topic in _pages.values():
        reading_list = topic.meta.get("reading_list")
        if not reading_list:
            continue
        if len(reading_list) != len(set(reading_list)) or any(
            url not in _pages or not _pages[url].meta.get("published_at")
            for url in reading_list
        ):
            raise PluginError(f"Invalid reading list in {topic.url}")
        posts = [_pages[url] for url in reading_list]
        _topics[topic.url] = posts
        for index, post in enumerate(posts):
            following = posts[index + 1] if index + 1 < len(posts) else None
            _series.setdefault(post.url, []).append({
                "title": topic.title, "url": topic.url, "next": following
            })
    _courses = {}
    for url, item in _pages.items():
        if item.meta.get("template") == "course.html":
            _courses.setdefault(posixpath.dirname(item.file.src_uri), []).append(item)
    for lessons in _courses.values():
        lessons.sort(key=lambda item: item.file.src_uri)
    return env


def on_page_context(context, *, page, config, nav):
    context["alternate_page"] = _alternates.get(page.url)
    section = next((item for item in nav.items if item.title == "分类"), None)
    context["site_categories"] = [
        item for item in (section.children if section else [])
        if item.url and item.url != "category/"
    ]
    years = {}
    for post in _posts["zh"]:
        published = post.meta["published_at"]
        years.setdefault(published.year, {}).setdefault(published.month, []).append(post)
    context["timeline_years"] = [
        {
            "year": year,
            "url": f"timeline/{year}/",
            "count": sum(len(posts) for posts in months.values()),
            "months": [{"month": month, "posts": posts} for month, posts in months.items()],
        }
        for year, months in years.items()
    ]
    context["english_posts"] = _posts["en"]
    context["topic_posts"] = _topics.get(page.url, [])
    context["article_series"] = _series.get(page.url, [])
    lessons = _courses.get(posixpath.dirname(page.file.src_uri), []) if page in sum(_courses.values(), []) else []
    position = lessons.index(page) if lessons else 0
    context["course_pages"] = lessons
    context["course_title"] = page.meta.get("course", "课程")
    context["course_previous"] = lessons[position - 1] if position else None
    context["course_next"] = lessons[position + 1] if position + 1 < len(lessons) else None
    context["article_links"] = []
    context["article_older"] = context["article_newer"] = None
    if page.meta.get("published_at"):
        posts = _posts[_language(page.url)]
        position = posts.index(page)
        context["article_newer"] = posts[position - 1] if position else None
        context["article_older"] = posts[position + 1] if position + 1 < len(posts) else None
        categories = set(page.meta.get("categories", []))
        topic = page.meta.get("topic")
        if categories or topic:
            context["article_links"] = [
                item for item in posts
                if item.url != page.url and (
                    categories.intersection(item.meta.get("categories", []))
                    or (topic and item.meta.get("topic") == topic)
                )
            ][:2]
    return context


def _write_feed(config, language, posts):
    root = "" if language == "zh" else "en/"
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = config.site_name if language == "zh" else "leida’s notebook"
    ET.SubElement(channel, "link").text = urljoin(config.site_url, root)
    ET.SubElement(channel, "description").text = "近期文章" if language == "zh" else "Recent writing"
    ET.SubElement(channel, "language").text = language
    for post in posts[:20]:
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = post.title
        ET.SubElement(item, "description").text = post.meta.get("description")
        ET.SubElement(item, "link").text = post.canonical_url
        ET.SubElement(item, "guid").text = post.canonical_url
        ET.SubElement(item, "pubDate").text = format_datetime(
            post.meta["published_at"].astimezone(timezone.utc), usegmt=True
        )
    path = Path(config.site_dir) / root / "feed.xml"
    ET.indent(rss)
    ET.ElementTree(rss).write(path, encoding="utf-8", xml_declaration=True)


@event_priority(-100)
def on_post_build(config):
    for language, posts in _posts.items():
        _write_feed(config, language, posts)

    search_dir = Path(config.site_dir) / "search"
    index = json.loads((search_dir / "search_index.json").read_text(encoding="utf-8"))
    catalog = {}
    for result in index["docs"]:
        url, separator, fragment = result["location"].partition("#")
        page = _pages.get(url)
        if page is None or not (page.meta.get("published_at") or url.startswith(("courses/", "topics/", "en/topics/"))):
            continue
        if url not in catalog:
            published = page.meta.get("published_at")
            categories = [_category_label(config, category) for category in getattr(page, "categories", [])]
            catalog[url] = {
                "url": url,
                "title": page.title,
                "language": _language(url),
                "date": published.date().isoformat() if published else "",
                "category": ", ".join(categories) or page.meta.get("topic", ""),
                "sections": [],
            }
        catalog[url]["sections"].append({
            "anchor": separator + fragment,
            "heading": result["title"],
            "text": _plain(result["text"]),
        })
    (search_dir / "catalog.json").write_text(
        json.dumps(list(catalog.values()), ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
