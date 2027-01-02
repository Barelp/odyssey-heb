#!/usr/bin/env python3
"""
build_sitemap.py — בונה את קובץ מפת האתר (sitemap.xml) לאתר האודיסאה (odyssey-heb).

שימוש:
    python3 scripts/build_sitemap.py

הסקריפט קורא את data/toc.json, מוסיף את עמודי השער, המבואות, המפתחות והחיפוש
ואת כל עמודי השירים הקיימים במאגר, מפיק לכל עמוד את תאריך העדכון האחרון מ-git,
ויוצר את קובץ sitemap.xml בשורש המאגר לפי תקן sitemaps.org 0.9.

ללא תלויות חיצוניות (Python 3 סטנדרטי בלבד).
"""

from __future__ import annotations

import datetime
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Dict, List, Tuple
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
TOC_PATH = ROOT / "data" / "toc.json"
OUT_SITEMAP_PATH = ROOT / "sitemap.xml"
BASE_URL = "https://barelp.github.io/odyssey-heb/"

SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
GOOGLE_VERIFICATION_RE = re.compile(r"^google[0-9a-f]+\.html$")


def get_git_lastmod_map() -> Dict[str, str]:
    """מחזיר מילון של נתיב יחסי -> תאריך עדכון אחרון (YYYY-MM-DD) מתוך היסטוריית git."""
    lastmod_map: Dict[str, str] = {}
    try:
        result = subprocess.run(
            ["git", "log", "--format=DATE:%cs", "--name-only"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
    except (subprocess.SubprocessError, OSError):
        return lastmod_map

    current_date = ""
    for line in result.stdout.splitlines():
        if line.startswith("DATE:"):
            current_date = line[5:].strip()
        elif line.strip() and current_date:
            rel_path = line.strip()
            # git log רץ מהקומיט החדש לישן, ולכן ההופעה הראשונה היא העדכון האחרון
            if rel_path not in lastmod_map:
                lastmod_map[rel_path] = current_date

    return lastmod_map


def get_file_lastmod(rel_path: str, git_map: Dict[str, str]) -> str:
    """מחזיר תאריך YYYY-MM-DD עבור קובץ, לפי git או זמן שינוי קובץ כגיבוי."""
    if rel_path in git_map:
        return git_map[rel_path]
    full_path = ROOT / rel_path
    mtime = datetime.datetime.fromtimestamp(
        full_path.stat().st_mtime, tz=datetime.timezone.utc
    )
    return mtime.strftime("%Y-%m-%d")


def collect_entries() -> List[Tuple[str, str, str, str]]:
    """
    אוסף את כל עמודי האתר לפי סדר לוגי.
    מחזיר רשימת tuples: (rel_path, url, changefreq, priority).
    """
    with TOC_PATH.open("r", encoding="utf-8") as fh:
        toc = json.load(fh)

    entries: List[Tuple[str, str, str, str]] = []
    seen: set[str] = set()

    def add_entry(rel_path: str, url: str, changefreq: str, priority: str) -> None:
        if rel_path in seen:
            return
        full_path = ROOT / rel_path
        if not full_path.is_file():
            raise FileNotFoundError(f"הקובץ המופיע ב-toc.json לא נמצא בדיסק: {rel_path}")
        seen.add(rel_path)
        entries.append((rel_path, url, changefreq, priority))

    # 1. שער הספר (עמוד הבית)
    add_entry("index.html", BASE_URL, "weekly", "1.0")

    # 2. מבוא כללי, אודות, מפתחות וחיפוש
    guide_defaults: Dict[str, Tuple[str, str]] = {
        "intro.html": ("monthly", "0.9"),
        "about.html": ("monthly", "0.7"),
        "iliad.html": ("monthly", "0.85"),
        "names.html": ("weekly", "0.85"),
        "places.html": ("weekly", "0.85"),
        "terms.html": ("weekly", "0.85"),
        "search.html": ("monthly", "0.6"),
    }

    for guide in toc.get("guides", []):
        guide_path = guide.get("path", "").split("#")[0]
        if guide_path:
            cf, prio = guide_defaults.get(guide_path, ("monthly", "0.8"))
            add_entry(guide_path, BASE_URL + guide_path, cf, prio)
        for sec in guide.get("sections", []):
            sec_path = sec.get("path", "").split("#")[0]
            if sec_path and sec_path != guide_path:
                cf, prio = guide_defaults.get(sec_path, ("monthly", "0.8"))
                add_entry(sec_path, BASE_URL + sec_path, cf, prio)

    if (ROOT / "search.html").is_file():
        cf, prio = guide_defaults["search.html"]
        add_entry("search.html", BASE_URL + "search.html", cf, prio)

    # 3. כל השירים ועמודי הקריאה מתוך data/toc.json
    for book in toc.get("books", []):
        intro_path = book.get("intro", "").split("#")[0]
        if intro_path:
            add_entry(intro_path, BASE_URL + intro_path, "monthly", "0.85")
        for page in book.get("pages", []):
            page_path = page.get("path", "").split("#")[0]
            if page_path:
                add_entry(page_path, BASE_URL + page_path, "monthly", "0.8")

    return entries


def check_unlisted_html(listed_paths: set[str]) -> List[str]:
    """מאתר קובצי HTML בדיסק שאינם כלולים ב-sitemap."""
    unlisted: List[str] = []
    for html_file in sorted(ROOT.rglob("*.html")):
        rel = html_file.relative_to(ROOT).as_posix()
        if rel.startswith(".") or "/." in rel:
            continue
        if GOOGLE_VERIFICATION_RE.match(rel):
            continue
        if rel not in listed_paths:
            unlisted.append(rel)
    return unlisted


def render_sitemap_xml(
    entries: List[Tuple[str, str, str, str]], git_map: Dict[str, str]
) -> str:
    """יוצר מחרוזת XML תקנית לפי תקן sitemaps.org 0.9."""
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        f'<urlset xmlns="{SITEMAP_NS}">',
    ]
    for rel_path, url, changefreq, priority in entries:
        lastmod = get_file_lastmod(rel_path, git_map)
        lines.append("  <url>")
        lines.append(f"    <loc>{escape(url)}</loc>")
        lines.append(f"    <lastmod>{escape(lastmod)}</lastmod>")
        lines.append(f"    <changefreq>{escape(changefreq)}</changefreq>")
        lines.append(f"    <priority>{escape(priority)}</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def main() -> int:
    entries = collect_entries()
    git_map = get_git_lastmod_map()
    xml_text = render_sitemap_xml(entries, git_map)

    # אימות תחביר XML לפני הכתיבה
    ET.fromstring(xml_text)

    OUT_SITEMAP_PATH.write_text(xml_text, encoding="utf-8")

    listed_paths = {rel for rel, _, _, _ in entries}
    unlisted = check_unlisted_html(listed_paths)
    if unlisted:
        print("אזהרה: נמצאו קובצי HTML שאינם מופיעים ב-sitemap.xml:", file=sys.stderr)
        for path in unlisted:
            print(f"  - {path}", file=sys.stderr)
        return 1

    print(f"נוצר {OUT_SITEMAP_PATH.relative_to(ROOT)} בהצלחה ({len(entries)} כתובות URL).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
