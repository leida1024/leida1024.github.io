"""Build the public archive, translation links, feeds, and search catalog."""

from datetime import timezone
from email.utils import format_datetime
from html.parser import HTMLParser
import json
from pathlib import Path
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


def on_env(env, *, config, files):
    global _pages, _posts, _alternates, _topics, _series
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
    context["article_links"] = []
    if page.meta.get("published_at"):
        posts = _posts[_language(page.url)]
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
        if page is None or not (page.meta.get("published_at") or url.startswith(("topics/", "en/topics/"))):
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
