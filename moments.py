"""Add the 动态 page from a directory outside this repository.

MOMENTS_DIR names a checkout that keeps its entries in posts/. Without it the site has no such page.
"""

from datetime import datetime
from html import escape
import os
from pathlib import Path
import re
import struct
from urllib.parse import unquote

from mkdocs.exceptions import PluginError
from mkdocs.structure.files import File, InclusionLevel


_WEEKDAYS = "一二三四五六日"
_URL = re.compile(r"https?://[A-Za-z0-9\-._~:/?#\[\]@!$&()*+,;=%]+")
_months = []


def _verify_photo(path):
    """The pictures are public. Refuse anything that could carry a location or a device name."""
    data = path.read_bytes()
    chunks, position = set(), 12
    while position + 8 <= len(data):
        chunks.add(data[position:position + 4])
        size = struct.unpack("<I", data[position + 4:position + 8])[0]
        position += 8 + size + size % 2
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP" or chunks - {b"VP8 ", b"VP8L", b"VP8X", b"ALPH"}:
        raise PluginError(f"{path.name} of {path.parent.name} is not a clean WebP")


def _html(text):
    parts, last = [], 0
    for match in _URL.finditer(text):
        url = match[0].rstrip(".,;:!?)]")
        parts += [escape(text[last:match.start()]), f'<a href="{escape(url)}" rel="noopener">{escape(url)}</a>']
        last = match.start() + len(url)
    return "".join(parts + [escape(text[last:])]).replace("\n", "<br>")


def _read(folder):
    ident = f"{folder.parent.name}/{folder.name}"
    head, _, text = (folder / "动态.md").read_text(encoding="utf-8").replace("\r\n", "\n").partition("\n\n")
    fields, photos = {}, []
    for line in head.rstrip("\n").split("\n"):
        key, colon, value = line.partition("：")
        if not colon or key not in ("时间", "地点", "文章", "照片"):
            raise PluginError(f"Unknown line in moment {ident}")
        if key != "照片":
            fields[key] = value
            continue
        match = re.fullmatch(r"([1-9]\.webp) (\d+)x(\d+)", value)
        if not match:
            raise PluginError(f"Invalid photo line in moment {ident}")
        _verify_photo(folder / match[1])
        photos.append({"name": match[1], "src": f"moments/{ident}/{match[1]}", "width": match[2], "height": match[3]})
    if {p.name for p in folder.iterdir()} != {"动态.md", *(photo["name"] for photo in photos)}:
        raise PluginError(f"Unexpected or missing files in moment {ident}")
    when = datetime.strptime(fields["时间"], "%Y-%m-%d %H:%M")
    text = text.rstrip("\n")
    for number, photo in enumerate(photos, 1):
        photo["alt"] = f"{when:%Y-%m-%d} 的照片 {number}"
    return {
        "id": ident.replace("/", "-"), "when": when, "day": f"{when:%d}", "weekday": "周" + _WEEKDAYS[when.weekday()],
        "time": f"{when:%H:%M}", "date": f"{when:%Y-%m-%d}", "place": fields.get("地点", ""),
        "article": fields.get("文章", ""), "text": text, "html": _html(text), "photos": photos, "folder": folder,
    }


def on_files(files, *, config):
    global _months
    _months = []
    source = os.environ.get("MOMENTS_DIR")
    if not source:
        return files
    if not Path(source).is_dir():
        raise PluginError("MOMENTS_DIR is set but does not exist")
    try:
        posts = [_read(folder) for folder in (Path(source) / "posts").glob("*/*")]
    except (OSError, KeyError, ValueError) as error:
        raise PluginError(f"Cannot read the moments: {error}")
    for post in sorted(posts, key=lambda post: (post["when"], post["id"]), reverse=True):
        name = f"{post['when'].year} 年 {post['when'].month} 月"
        if not _months or _months[-1]["name"] != name:
            _months.append({"id": f"{post['when']:%Y-%m}", "name": name, "posts": []})
        _months[-1]["posts"].append(post)
        for photo in post["photos"]:
            files.append(File.generated(config, photo["src"], abs_src_path=str(post["folder"] / photo["name"])))
    if posts:
        files.append(File.generated(config, "moments/index.md", inclusion=InclusionLevel.INCLUDED,
                                    content="---\ntitle: 动态\ntemplate: moments.html\n---\n\n# 动态\n"))
    return files


def on_env(env, *, config, files):
    env.globals["has_moments"] = bool(_months)
    pages = {unquote(file.page.url): file.page for file in files.documentation_pages() if file.page is not None}
    for month in _months:
        for post in month["posts"]:
            if not post["article"]:
                continue
            article = pages.get(post["article"])
            if article is None:
                raise PluginError(f"Moment {post['id']} links to a missing article")
            post["article"] = article
    return env


def on_page_context(context, *, page, config, nav):
    if page.url == "moments/":
        context["moments_months"] = _months
    return context
