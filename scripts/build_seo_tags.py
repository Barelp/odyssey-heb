#!/usr/bin/env python3
"""
build_seo_tags.py — מנהל ומעדכן באופן אידמפוטנטי את תגיות ה-SEO בכל עמודי אתר האודיסאה (odyssey-heb).

שימוש:
    python3 scripts/build_seo_tags.py

הסקריפט מעדכן אך ורק בלוק מנוהל בתוך <head> (בין <!-- SEO:START --> ל-<!-- SEO:END -->)
ואיננו נוגע בשירה, בניקוד, במספור השורות, בביאורים או בכל תוכן בתוך <body>:
  - תגיות <meta name="description"> ייחודיות (בעברית נקייה מניקוד)
  - תגיות <link rel="canonical"> מדויקות
  - תגיות Open Graph ו-Twitter Card
  - נתונים מובנים (Schema.org JSON-LD): WebSite, Book, Chapter, Article, AboutPage,
    SearchResultsPage ו-BreadcrumbList

הערה: עמודי המפתחות (names.html, places.html, terms.html) מנוהלים ישירות ע״י
scripts/build_indexes.py ולכן אינם נערכים כאן.

ללא תלויות חיצוניות (Python 3 סטנדרטי בלבד).
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parent.parent
TOC_PATH = ROOT / "data" / "toc.json"

BASE_URL = "https://barelp.github.io/odyssey-heb/"
SITE_NAME = "האודיסאה להומרוס"
OG_IMAGE = f"{BASE_URL}assets/images/og-cover.jpg"
OG_IMAGE_ALT = "ספינה יוונית עתיקה מפליגה בים האגאי לעבר האי איתקה בזריחה"

NIKKUD_RE = re.compile(r"[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]")
LINE_NUM_RE = re.compile(r'<span[^>]*class=["\']line-num["\'][^>]*>(\d+)</span>')
TITLE_RE = re.compile(r"<title>(.*?)</title>", re.S | re.I)
SEO_BLOCK_RE = re.compile(r"\n?[ \t]*<!-- SEO:START -->.*?<!-- SEO:END -->[ \t]*", re.S)


def strip_nikkud(text: str) -> str:
    return NIKKUD_RE.sub("", text).strip()


def trim_description(text: str, max_len: int = 165) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if len(clean) <= max_len:
        return clean
    cut = clean[: max_len - 1].rsplit(" ", 1)[0].rstrip(" ,;:-־–—")
    return cut + "…"


def json_ld_script(data: dict, indent_prefix: str = "") -> str:
    raw = json.dumps(data, ensure_ascii=False, indent=2).replace("</", "<\\/")
    # אימות תקינות JSON
    json.loads(raw.replace("<\\/", "</"))
    indented = "\n".join(
        f"{indent_prefix}{line}" if line else "" for line in raw.splitlines()
    )
    return (
        f'{indent_prefix}<script type="application/ld+json">\n'
        f"{indented}\n"
        f"{indent_prefix}</script>"
    )


def render_meta_block(
    *,
    url: str,
    title: str,
    description: str,
    og_type: str,
    ld_data: dict,
    include_description: bool = True,
    include_canonical: bool = True,
    include_social: bool = True,
    indent: str = "",
) -> str:
    lines: List[str] = [f"{indent}<!-- SEO:START -->"]
    esc_title = html.escape(title, quote=True)
    esc_desc = html.escape(description, quote=True)
    esc_url = html.escape(url, quote=True)

    if include_description:
        lines.append(f'{indent}<meta name="description" content="{esc_desc}"/>')
    if include_canonical:
        lines.append(f'{indent}<link rel="canonical" href="{esc_url}"/>')
    if include_social:
        lines.extend(
            [
                f'{indent}<meta property="og:type" content="{og_type}"/>',
                f'{indent}<meta property="og:locale" content="he_IL"/>',
                f'{indent}<meta property="og:site_name" content="{SITE_NAME}"/>',
                f'{indent}<meta property="og:url" content="{esc_url}"/>',
                f'{indent}<meta property="og:title" content="{esc_title}"/>',
                f'{indent}<meta property="og:description" content="{esc_desc}"/>',
                f'{indent}<meta property="og:image" content="{OG_IMAGE}"/>',
                f'{indent}<meta property="og:image:alt" content="{OG_IMAGE_ALT}"/>',
                f'{indent}<meta name="twitter:card" content="summary_large_image"/>',
                f'{indent}<meta name="twitter:title" content="{esc_title}"/>',
                f'{indent}<meta name="twitter:description" content="{esc_desc}"/>',
                f'{indent}<meta name="twitter:image" content="{OG_IMAGE}"/>',
            ]
        )
    lines.append(json_ld_script(ld_data, indent))
    lines.append(f"{indent}<!-- SEO:END -->")
    return "\n".join(lines)


def breadcrumb_ld(items: List[Tuple[str, str]]) -> dict:
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": idx,
                "name": name,
                "item": url,
            }
            for idx, (name, url) in enumerate(items, start=1)
        ],
    }


def extract_line_range(html_text: str) -> Optional[Tuple[int, int]]:
    nums = [int(m) for m in LINE_NUM_RE.findall(html_text)]
    if not nums:
        return None
    return min(nums), max(nums)


def inject_into_head(html_text: str, block: str, anchor_pattern: str) -> str:
    """
    מזריק או מעדכן את בלוק ה-SEO אך ורק בתוך <head> ושומר את <body> זהה בייט-לבייט.
    """
    split_match = re.search(r"</head>", html_text, re.I)
    if not split_match:
        raise ValueError("לא נמצאה תגית </head> בקובץ HTML")

    head_part = html_text[: split_match.start()]
    rest_part = html_text[split_match.start() :]

    if "<!-- SEO:START -->" in head_part and "<!-- SEO:END -->" in head_part:
        new_head = SEO_BLOCK_RE.sub("\n" + block, head_part, count=1)
    else:
        m = re.search(anchor_pattern, head_part, re.I)
        if not m:
            raise ValueError(f"לא נמצא עוגן מתאים ב-<head>: {anchor_pattern}")
        insert_pos = m.end()
        new_head = head_part[:insert_pos] + "\n" + block + head_part[insert_pos:]

    return new_head + rest_part


def get_plain_title(html_text: str, fallback: str) -> str:
    m = TITLE_RE.search(html_text)
    if not m:
        return fallback
    return strip_nikkud(html.unescape(m.group(1)))


def build_index_ld(books: List[dict]) -> dict:
    has_part = [
        {
            "@type": "Chapter",
            "position": book["num"],
            "name": strip_nikkud(book["title"]),
            "url": BASE_URL + book["intro"],
        }
        for book in books
    ]
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": f"{BASE_URL}#website",
                "url": BASE_URL,
                "name": "האודיסאה להומרוס — מהדורה מבוארת ומאוירת",
                "inLanguage": "he",
                "potentialAction": {
                    "@type": "SearchAction",
                    "target": f"{BASE_URL}search.html?q={{search_term_string}}",
                    "query-input": "required name=search_term_string",
                },
            },
            {
                "@type": "Book",
                "@id": f"{BASE_URL}#book",
                "name": "האודיסאה",
                "alternateName": "האודיסאה להומרוס — מהדורה מבוארת ומאוירת",
                "author": {
                    "@type": "Person",
                    "name": "הומרוס",
                    "alternateName": "Homer",
                },
                "inLanguage": "he",
                "bookFormat": "https://schema.org/EBook",
                "isAccessibleForFree": True,
                "url": BASE_URL,
                "image": OG_IMAGE,
                "description": (
                    "מסעו של אודיסאוס מחורבן טרויה ועד השיבה לאיתקה — "
                    "מהדורה עברית מאוירת ומבוארת עם ניקוד וביאורים."
                ),
                "hasPart": has_part,
            },
        ],
    }


def process_file(
    rel_path: str,
    block: str,
    anchor_pattern: str,
) -> bool:
    file_path = ROOT / rel_path
    original = file_path.read_text(encoding="utf-8")
    updated = inject_into_head(original, block, anchor_pattern)
    if updated != original:
        file_path.write_text(updated, encoding="utf-8")
        return True
    return False


def main() -> int:
    toc = json.loads(TOC_PATH.read_text(encoding="utf-8"))
    books = toc.get("books", [])

    updated_count = 0
    total_count = 0

    # 1. index.html — כבר מכיל description, canonical, OG ו-Twitter; מוסיפים JSON-LD בלבד
    total_count += 1
    index_block = render_meta_block(
        url=BASE_URL,
        title="האודיסאה להומרוס מהדורה מבוארת",
        description=(
            "מסעו של אודיסאוס מחורבן טרויה ועד השיבה לאיתקה — "
            "מהדורה עברית מאוירת ומבוארת עם ניקוד וביאורים."
        ),
        og_type="website",
        ld_data=build_index_ld(books),
        include_description=False,
        include_canonical=False,
        include_social=False,
        indent="",
    )
    if process_file(
        "index.html",
        index_block,
        r'<meta\s+name="twitter:image"[^>]*/>',
    ):
        updated_count += 1

    # 2. intro.html
    total_count += 1
    intro_url = BASE_URL + "intro.html"
    intro_title = "מבוא כללי לאודיסאה — האודיסאה להומרוס (מהדורה מבוארת)"
    intro_desc = (
        "מבוא כללי לאודיסאה להומרוס: תקציר מסע השיבה של אודיסאוס, "
        "סוגי הישויות בסדר הקוסמי, השאול (האדס), טרויה ואיתקה, "
        "מפת הזירה ההומרית וביטויים מן האודיסאה."
    )
    intro_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                "@id": f"{intro_url}#article",
                "url": intro_url,
                "headline": intro_title,
                "description": intro_desc,
                "inLanguage": "he",
                "image": OG_IMAGE,
                "isPartOf": {"@id": f"{BASE_URL}#website"},
                "about": {"@id": f"{BASE_URL}#book"},
            },
            breadcrumb_ld(
                [(SITE_NAME, BASE_URL), ("מבוא כללי לאודיסאה", intro_url)]
            ),
        ],
    }
    intro_block = render_meta_block(
        url=intro_url,
        title=intro_title,
        description=intro_desc,
        og_type="article",
        ld_data=intro_ld,
        indent="  ",
    )
    if process_file("intro.html", intro_block, r"</title>"):
        updated_count += 1

    # 2b. iliad.html (נספח: האיליאדה — האפוס המקביל)
    if (ROOT / "iliad.html").is_file():
        total_count += 1
        iliad_url = BASE_URL + "iliad.html"
        iliad_title = "האיליאדה: האפוס המקביל — נספח לאודיסאה להומרוס"
        iliad_desc = (
            "נספח על האיליאדה להומרוס, האפוס המקביל לאודיסאה: הקשר בין שתי היצירות, "
            "טבלת השוואה בין האיליאדה לאודיסאה ותקציר מלא של 24 שירי האיליאדה."
        )
        iliad_ld = {
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "Article",
                    "@id": f"{iliad_url}#article",
                    "url": iliad_url,
                    "headline": iliad_title,
                    "description": iliad_desc,
                    "inLanguage": "he",
                    "image": OG_IMAGE,
                    "isPartOf": {"@id": f"{BASE_URL}#website"},
                    "about": {"@id": f"{BASE_URL}#book"},
                },
                breadcrumb_ld(
                    [
                        (SITE_NAME, BASE_URL),
                        ("נספחים: האיליאדה — האפוס המקביל", iliad_url),
                    ]
                ),
            ],
        }
        iliad_block = render_meta_block(
            url=iliad_url,
            title=iliad_title,
            description=iliad_desc,
            og_type="article",
            ld_data=iliad_ld,
            indent="  ",
        )
        if process_file("iliad.html", iliad_block, r"</title>"):
            updated_count += 1

    # 3. about.html
    total_count += 1
    about_url = BASE_URL + "about.html"
    about_title = "האודיסאה להומרוס — על המהדורה המבוארת"
    about_desc = (
        "אודות המהדורה העברית המאוירת והמבוארת של האודיסאה להומרוס: "
        "עקרונות התרגום מן המקור היווני, הביאורים הלחיצים, "
        "מנוע החיפוש המורפולוגי ותוכנית השלמת הספר."
    )
    about_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "AboutPage",
                "@id": f"{about_url}#webpage",
                "url": about_url,
                "name": about_title,
                "description": about_desc,
                "inLanguage": "he",
                "isPartOf": {"@id": f"{BASE_URL}#website"},
                "about": {"@id": f"{BASE_URL}#book"},
            },
            breadcrumb_ld(
                [(SITE_NAME, BASE_URL), ("אודות המהדורה", about_url)]
            ),
        ],
    }
    about_block = render_meta_block(
        url=about_url,
        title=about_title,
        description=about_desc,
        og_type="website",
        ld_data=about_ld,
        indent="  ",
    )
    if process_file("about.html", about_block, r"</title>"):
        updated_count += 1

    # 4. search.html — כבר מכיל meta description
    total_count += 1
    search_url = BASE_URL + "search.html"
    search_title = "חיפוש באודיסאה — האודיסאה להומרוס (מהדורה מבוארת)"
    search_desc = (
        "מנוע חיפוש מורפולוגי בטקסט השירה ובביאורים של האודיסאה להומרוס בעברית."
    )
    search_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "SearchResultsPage",
                "@id": f"{search_url}#webpage",
                "url": search_url,
                "name": search_title,
                "description": search_desc,
                "inLanguage": "he",
                "isPartOf": {"@id": f"{BASE_URL}#website"},
            },
            breadcrumb_ld(
                [(SITE_NAME, BASE_URL), ("חיפוש באודיסאה", search_url)]
            ),
        ],
    }
    search_block = render_meta_block(
        url=search_url,
        title=search_title,
        description=search_desc,
        og_type="website",
        ld_data=search_ld,
        include_description=False,
        indent="  ",
    )
    if process_file(
        "search.html",
        search_block,
        r'<meta\s+name="description"[^>]*/>',
    ):
        updated_count += 1

    # 5. כל השירים: דפי מבוא + עמודי קריאה
    for book in books:
        book_num = book["num"]
        book_title = strip_nikkud(book["title"])
        intro_path = book["intro"]
        book_url = BASE_URL + intro_path
        pages = book.get("pages", [])

        # דף המבוא של השיר (book-XX/index.html)
        total_count += 1
        intro_html = (ROOT / intro_path).read_text(encoding="utf-8")
        page_titles = [strip_nikkud(p["title"]) for p in pages]
        topics_preview = "; ".join(page_titles[:3])
        book_desc = trim_description(
            f"מבוא ל{book_title} באודיסאה להומרוס ({len(pages)} עמודי קריאה מנוקדים ומבוארים): "
            f"{topics_preview}."
        )
        book_page_title = get_plain_title(
            intro_html, f"האודיסאה להומרוס — מבוא ל{book_title}"
        )
        book_ld = {
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "Chapter",
                    "@id": f"{book_url}#chapter",
                    "url": book_url,
                    "name": book_title,
                    "headline": book_page_title,
                    "position": book_num,
                    "inLanguage": "he",
                    "description": book_desc,
                    "image": OG_IMAGE,
                    "isPartOf": {"@id": f"{BASE_URL}#book"},
                },
                breadcrumb_ld([(SITE_NAME, BASE_URL), (book_title, book_url)]),
            ],
        }
        book_block = render_meta_block(
            url=book_url,
            title=book_page_title,
            description=book_desc,
            og_type="article",
            ld_data=book_ld,
            indent="",
        )
        if process_file(intro_path, book_block, r"</title>"):
            updated_count += 1

        # עמודי הקריאה של השיר (book-XX/page-YY.html)
        for page in pages:
            total_count += 1
            page_num = page["num"]
            page_path = page["path"]
            page_url = BASE_URL + page_path
            page_topic = strip_nikkud(page["title"])
            page_html = (ROOT / page_path).read_text(encoding="utf-8")
            line_range = extract_line_range(page_html)
            lines_clause = (
                f" (שורות {line_range[0]}–{line_range[1]})" if line_range else ""
            )
            page_desc = trim_description(
                f"האודיסאה להומרוס, {book_title} — עמוד {page_num}{lines_clause}: "
                f"{page_topic}. תרגום עברי מנוקד ומבואר עם ביאורים לחיצים."
            )
            page_title = get_plain_title(
                page_html, f"{book_title} — עמוד {page_num}: {page_topic}"
            )
            page_ld_node: Dict[str, object] = {
                "@type": "WebPage",
                "@id": f"{page_url}#webpage",
                "url": page_url,
                "name": page_title,
                "description": page_desc,
                "inLanguage": "he",
                "isPartOf": {
                    "@type": "Chapter",
                    "@id": f"{book_url}#chapter",
                    "name": book_title,
                    "url": book_url,
                },
                "about": {"@id": f"{BASE_URL}#book"},
            }
            page_ld = {
                "@context": "https://schema.org",
                "@graph": [
                    page_ld_node,
                    breadcrumb_ld(
                        [
                            (SITE_NAME, BASE_URL),
                            (book_title, book_url),
                            (f"עמוד {page_num}: {page_topic}", page_url),
                        ]
                    ),
                ],
            }
            page_block = render_meta_block(
                url=page_url,
                title=page_title,
                description=page_desc,
                og_type="article",
                ld_data=page_ld,
                indent="",
            )
            if process_file(page_path, page_block, r"</title>"):
                updated_count += 1

    print(
        f"עודכנו תגיות SEO ב-{updated_count} מתוך {total_count} קובצי HTML "
        "(לא כולל 3 עמודי המפתחות המנוהלים ע״י build_indexes.py)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
