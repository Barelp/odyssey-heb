#!/usr/bin/env python3
"""
build_indexes.py — בונה ומעדכן אוטומטית את מפתח השמות (names.html), מפתח המקומות (places.html)
ומפתח המונחים המיתולוגיים (terms.html) עבור אתר האודיסאה להומרוס (odyssey-heb).

שימוש:
    python3 scripts/build_indexes.py
    python3 scripts/build_indexes.py --discover   # מדפיס גם דוח מועמדים חדשים משירים שנוספו

הסקריפט סורק את עמודי הקריאה הקיימים (book-XX/page-YY.html):
  - עבור מפתח השמות ומפתח המקומות: טקסט השירה בלבד (.verse-line).
  - עבור מפתח המונחים המיתולוגיים: ביאורי העמוד (.note-card) וטקסט השירה (.verse-line).
ממיין אלפביתית לפי הא״ב העברי, ומייצר:
    - names.html  + assets/js/names-data.js
    - places.html + assets/js/places-data.js
    - terms.html  + assets/js/terms-data.js

ללא תלויות חיצוניות (Python 3 סטנדרטי בלבד).
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import unicodedata
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

ROOT = Path(__file__).resolve().parent.parent
TOC_PATH = ROOT / "data" / "toc.json"
CHARS_PATH = ROOT / "data" / "characters.json"
PLACES_PATH = ROOT / "data" / "places.json"
TERMS_PATH = ROOT / "data" / "terms.json"
SITE_NAV_VERSION = "22"

NIKKUD_RE = re.compile(r"[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]")
DAGESH_RE = re.compile(r"[\u05BC\u05BF]")
TOKEN_RE = re.compile(
    r"[\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05D0-\u05EA]*"
)
GREEK_TOKEN_RE = re.compile(r"[\u0370-\u03FF\u1F00-\u1FFF]+")
FINAL_TRANS = str.maketrans({"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"})

HEBREW_LETTERS = list("אבגדהוזחטיכלמנסעפצקרשת")
HEB_ORDER = {ch: idx for idx, ch in enumerate(HEBREW_LETTERS)}

PROCLITIC_PREFIXES = [
    "ולכש", "וכשב", "וכשה", "וכשל", "וכשמ",
    "וכש", "לכש", "מכש", "ובה", "וכה", "ולה", "ומה",
    "ושב", "ושה", "ושכ", "ושל", "ושמ", "ובש", "ולש", "ומש", "והש",
    "כשב", "כשה", "כשכ", "כשל", "כשמ", "שבה", "שלה", "שמה", "שבכ",
    "וה", "וב", "וכ", "ול", "ומ", "וש", "כש", "לש", "מש",
    "שה", "שב", "שכ", "של", "שמ", "מה", "בה", "כה", "לה",
    "ה", "ו", "ב", "כ", "ל", "מ", "ש",
]
PROCLITIC_SET = set(PROCLITIC_PREFIXES)

HEB_ORDINALS = [
    "", "א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ז׳", "ח׳", "ט׳", "י׳", "י״א", "י״ב",
    "י״ג", "י״ד", "ט״ו", "ט״ז", "י״ז", "י״ח", "י״ט", "כ׳", "כ״א", "כ״ב", "כ״ג", "כ״ד",
]
GREEK_LETTERS = [
    "", "α", "β", "γ", "δ", "ε", "ζ", "η", "θ", "ι", "κ", "λ", "μ",
    "ν", "ξ", "ο", "π", "ρ", "σ", "τ", "υ", "φ", "χ", "ψ", "ω",
]


def strip_nikkud(text: str) -> str:
    return NIKKUD_RE.sub("", text)


def normalize_plain(text: str) -> str:
    return strip_nikkud(text).translate(FINAL_TRANS)


def split_pointed_units(tok: str) -> List[Tuple[str, str]]:
    """מפרק מילה מנוקדת לזוגות (אות בסיס מנורמלת, סימני ניקוד ללא דגש)."""
    units: List[Tuple[str, str]] = []
    for ch in tok:
        code = ord(ch)
        if 0x05D0 <= code <= 0x05EA:
            units.append((ch.translate(FINAL_TRANS), ""))
        elif units and (
            0x0591 <= code <= 0x05BD
            or code in (0x05BF, 0x05C1, 0x05C2, 0x05C4, 0x05C5, 0x05C7)
        ):
            # דגש שומר משמעות ב־וּ (שורוק), אך באותיות אחרות (כמו בְּתֵבִי מול תֵּבִי) מתעלמים מדגש קל/חזק
            if ch == "\u05BC" and units[-1][0] != "ו":
                continue
            if ch in ("\u05BF", "\u05C1", "\u05C2"):
                continue
            base, marks = units[-1]
            units[-1] = (base, marks + ch)
    return [(b, "".join(sorted(m))) for b, m in units]


def pointed_sig(tok: str) -> str:
    return "|".join(f"{b}:{m}" for b, m in split_pointed_units(tok))


def _is_valid_pointed_prefix(units: List[Tuple[str, str]], plen: int) -> bool:
    """בודק שסימני הניקוד של התחילית תואמים תחיליות מש״ה וכל״ב אמיתיות (מונע זיהוי הֵפַיְסְטוֹס כ־ה+פַיְסְטוֹס או מֶנֶלָאוֹס כ־מ+נֶלָאוֹס)."""
    for idx in range(plen):
        base, marks = units[idx]
        if base == "ה" and "\u05B5" in marks:  # הֵ (צירי) אינה ה׳ הידיעה
            return False
        if base == "מ" and ("\u05B6" in marks or "\u05B8" in marks or "\u05B7" in marks):  # מֶ/מָ/מַ אינה מ׳ שימוש
            return False
    return True


def pointed_stem_sigs(tok: str) -> Set[str]:
    """מחזיר חתימת ניקוד למילה ולגרסאותיה לאחר הסרת תחיליות מש״ה וכל״ב תקפות."""
    units = split_pointed_units(tok)
    sigs: Set[str] = set()
    if not units:
        return sigs
    sigs.add("|".join(f"{b}:{m}" for b, m in units))
    letters = "".join(b for b, _ in units)
    for pref in PROCLITIC_PREFIXES:
        plen = len(pref)
        if len(units) - plen >= 2 and letters.startswith(pref) and _is_valid_pointed_prefix(units, plen):
            sigs.add("|".join(f"{b}:{m}" for b, m in units[plen:]))
    return sigs


def plain_stems(tok: str) -> Set[str]:
    """מחזיר את הצורה המנורמלת וגרסאותיה לאחר הסרת תחיליות מש״ה וכל״ב."""
    plain = normalize_plain(tok)
    out = {plain}
    for pref in PROCLITIC_PREFIXES:
        if len(plain) - len(pref) >= 2 and plain.startswith(pref):
            out.add(plain[len(pref):])
    return out


def hebrew_sort_tuple(sort_key: str) -> Tuple[int, ...]:
    cleaned = normalize_plain(sort_key).replace("־", " ")
    vals = []
    for ch in cleaned:
        if ch in HEB_ORDER:
            vals.append(HEB_ORDER[ch] + 1)
        elif ch == " ":
            vals.append(0)
        else:
            vals.append(100 + ord(ch))
    return tuple(vals)


def first_hebrew_letter(sort_key: str) -> str:
    cleaned = normalize_plain(sort_key)
    for ch in cleaned:
        if ch in HEB_ORDER:
            return ch
    return "א"


def normalize_greek(text: str) -> str:
    """מנרמל טקסט יווני פוליטוני לאותיות קטנות ללא סימני הטעמה ונשימה."""
    nfd = unicodedata.normalize("NFD", text.lower())
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return stripped.replace("ς", "σ")


def extract_greek_tokens(text: str) -> List[str]:
    return [normalize_greek(tok) for tok in GREEK_TOKEN_RE.findall(text)]


def _tokenize_hebrew_block(text: str) -> dict:
    tokens = TOKEN_RE.findall(text.replace("־", " "))
    return {
        "text": text,
        "tokens": tokens,
        "plain": [normalize_plain(t) for t in tokens],
        "stems": [plain_stems(t) for t in tokens],
        "pointed": [pointed_stem_sigs(t) for t in tokens],
        "greek": extract_greek_tokens(text),
    }


class PoetryOnlyParser(HTMLParser):
    """מחלץ שורות שירה (.verse-line) וכרטיסיות ביאור (.note-card) מתוך עמוד קריאה."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.lines: List[Tuple[str, str]] = []
        self._in_verse = False
        self._verse_depth = 0
        self._in_num = False
        self._num_depth = 0
        self._in_text = False
        self._text_depth = 0
        self._cur_num: List[str] = []
        self._cur_text: List[str] = []
        self._in_note_card = False
        self._note_depth = 0
        self.term_spans: List[str] = []
        self._in_term = False
        self._term_buf: List[str] = []
        self.note_titles: List[Tuple[str, str]] = []
        self.note_cards: List[dict] = []
        self._cur_note_id: str = ""
        self._in_note_tag = False
        self._in_note_title = False
        self._cur_tag: List[str] = []
        self._cur_ntitle: List[str] = []
        self._cur_nbody: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        attr_dict = dict(attrs)
        cls = set((attr_dict.get("class") or "").split())

        if self._in_verse:
            self._verse_depth += 1
            if "line-num" in cls:
                self._in_num = True
                self._num_depth = 1
            elif self._in_num:
                self._num_depth += 1
            if "line-text" in cls:
                self._in_text = True
                self._text_depth = 1
            elif self._in_text:
                self._text_depth += 1
            if self._in_text and ("term" in cls or "term-link" in cls):
                self._in_term = True
                self._term_buf = []
        elif "verse-line" in cls:
            self._in_verse = True
            self._verse_depth = 1
            self._cur_num = []
            self._cur_text = []

        if self._in_note_card:
            self._note_depth += 1
            if "note-tag" in cls:
                self._in_note_tag = True
            elif "note-title" in cls:
                self._in_note_title = True
        elif "note-card" in cls:
            self._in_note_card = True
            self._note_depth = 1
            self._cur_note_id = (attr_dict.get("id") or "").strip()
            self._cur_tag = []
            self._cur_ntitle = []
            self._cur_nbody = []

    def handle_endtag(self, tag: str) -> None:
        if self._in_verse:
            if self._in_term and tag == "span":
                txt = re.sub(r"\s+", " ", "".join(self._term_buf)).strip()
                if txt:
                    self.term_spans.append(txt)
                self._in_term = False
            if self._in_num:
                self._num_depth -= 1
                if self._num_depth <= 0:
                    self._in_num = False
            if self._in_text:
                self._text_depth -= 1
                if self._text_depth <= 0:
                    self._in_text = False
            self._verse_depth -= 1
            if self._verse_depth <= 0:
                num = "".join(self._cur_num).strip()
                text = re.sub(r"\s+", " ", "".join(self._cur_text)).strip()
                if text:
                    self.lines.append((num, text))
                self._in_verse = False

        if self._in_note_card:
            if self._in_note_tag and tag in ("span", "div"):
                self._in_note_tag = False
            if self._in_note_title and tag in ("h3", "h4", "div", "p"):
                self._in_note_title = False
            self._note_depth -= 1
            if self._note_depth <= 0:
                ntag = "".join(self._cur_tag).strip()
                ntitle = re.sub(r"\s+", " ", "".join(self._cur_ntitle)).strip()
                nbody = re.sub(r"\s+", " ", "".join(self._cur_nbody)).strip()
                if ntag or ntitle:
                    self.note_titles.append((ntag, ntitle))
                if self._cur_note_id or ntitle or nbody:
                    self.note_cards.append({
                        "id": self._cur_note_id,
                        "tag": ntag,
                        "title": ntitle,
                        "body": nbody,
                    })
                self._in_note_card = False

    def handle_data(self, data: str) -> None:
        if self._in_num:
            self._cur_num.append(data)
        if self._in_text:
            self._cur_text.append(data)
        if self._in_term:
            self._term_buf.append(data)
        if self._in_note_card:
            if self._in_note_tag:
                self._cur_tag.append(data)
            elif self._in_note_title:
                self._cur_ntitle.append(data)
            else:
                self._cur_nbody.append(data)


def load_poetry_pages(toc: dict) -> List[dict]:
    """טוען את כל עמודי הקריאה מ־data/toc.json (שירה וביאורים)."""
    pages = []
    for book in toc.get("books", []):
        bnum = book["num"]
        for pg in book.get("pages", []):
            path_rel = pg["path"]
            full_path = ROOT / path_rel
            if not full_path.exists():
                continue
            parser = PoetryOnlyParser()
            parser.feed(full_path.read_text(encoding="utf-8"))
            parsed_lines = []
            for line_num, line_text in parser.lines:
                # מפריד מקף עברי לרווח כדי לזהות צירופים כמו בֶּן־קְרוֹנוֹס או בֵּית־הָאדֵס
                blk = _tokenize_hebrew_block(line_text)
                blk["num"] = line_num
                parsed_lines.append(blk)
            parsed_notes = []
            for nc in parser.note_cards:
                parsed_notes.append({
                    "id": nc["id"],
                    "tag": nc["tag"],
                    "title": nc["title"],
                    "body": nc["body"],
                    "title_tok": _tokenize_hebrew_block(nc["title"]),
                    "body_tok": _tokenize_hebrew_block(nc["body"]),
                })
            pages.append({
                "book": bnum,
                "page": pg["num"],
                "title": pg["title"],
                "path": path_rel,
                "lines": parsed_lines,
                "terms": parser.term_spans,
                "notes": parser.note_titles,
                "note_cards": parsed_notes,
            })
    return pages


def _phrase_positions(ln: dict, phrase: List[str]) -> Set[int]:
    """מחזיר את כל אינדקסי הטוקנים בשורה השייכים להתאמה של ביטוי."""
    hits: Set[int] = set()
    plen = len(phrase)
    n_toks = len(ln["plain"])
    if plen == 0 or plen > n_toks:
        return hits
    for i in range(n_toks - plen + 1):
        if phrase[0] in ln["stems"][i]:
            ok = True
            for j in range(1, plen):
                if phrase[j] not in ln["stems"][i + j]:
                    ok = False
                    break
            if ok:
                for k in range(i, i + plen):
                    hits.add(k)
    return hits


def match_entry_on_page(entry: dict, page: dict) -> Tuple[int, Optional[str]]:
    """מחזיר (מספר שורות מתאימות, מספר שורה ראשון) בעמוד שירה יחיד."""
    m = entry.get("match", {})
    exclude_pages = set(m.get("excludePages", []))
    if page["path"] in exclude_pages:
        return 0, None

    include_pages = set(m.get("includePages", []))
    forms = {normalize_plain(f) for f in m.get("forms", []) if f}
    pointed_sigs = {pointed_sig(pf) for pf in m.get("pointedForms", []) if pf}
    exclude_tokens = {normalize_plain(t) for t in m.get("excludeTokens", []) if t}
    exclude_phrases = [
        [normalize_plain(w) for w in ph.replace("־", " ").split() if w]
        for ph in m.get("excludePhrases", [])
        if ph.strip()
    ]
    phrases = [
        [normalize_plain(w) for w in ph.replace("־", " ").split() if w]
        for ph in m.get("phrases", [])
        if ph.strip()
    ]

    hit_count = 0
    first_line: Optional[str] = None

    for ln in page["lines"]:
        excluded_idx: Set[int] = set()
        for eph in exclude_phrases:
            excluded_idx |= _phrase_positions(ln, eph)

        matched_line = False
        if forms or pointed_sigs:
            for idx, (ptok, sset, pset) in enumerate(zip(ln["plain"], ln["stems"], ln["pointed"])):
                if idx in excluded_idx or ptok in exclude_tokens:
                    continue
                if (forms and (sset & forms)) or (pointed_sigs and (pset & pointed_sigs)):
                    matched_line = True
                    break
        if not matched_line and phrases:
            for ph in phrases:
                pos = _phrase_positions(ln, ph)
                if pos and not (pos <= excluded_idx):
                    matched_line = True
                    break

        if matched_line:
            hit_count += 1
            if first_line is None and ln["num"]:
                first_line = ln["num"]

    if hit_count == 0 and page["path"] in include_pages:
        # עקיפה ידנית מפורשת (למשל להפרדה בין איאס הקטן לאיאס הגדול)
        fallback_line = page["lines"][0]["num"] if page["lines"] else "1"
        q_norm = normalize_plain(entry.get("searchQuery", ""))
        if q_norm:
            for ln in page["lines"]:
                if any(q_norm in sset for sset in ln["stems"]):
                    fallback_line = ln["num"] or fallback_line
                    break
        return 1, fallback_line

    return hit_count, first_line


def _greek_phrase_match(tokens: List[str], phrase: List[str]) -> bool:
    plen = len(phrase)
    if plen == 0 or plen > len(tokens):
        return False
    for i in range(len(tokens) - plen + 1):
        if tokens[i : i + plen] == phrase:
            return True
    return False


def _match_block(
    blk: dict,
    forms: Set[str],
    pointed_sigs: Set[str],
    phrases: List[List[str]],
    greek_phrases: List[List[str]],
    exclude_tokens: Set[str],
    exclude_phrases: List[List[str]],
) -> bool:
    if greek_phrases and blk["greek"]:
        for gph in greek_phrases:
            if _greek_phrase_match(blk["greek"], gph):
                return True

    excluded_idx: Set[int] = set()
    for eph in exclude_phrases:
        excluded_idx |= _phrase_positions(blk, eph)

    if forms or pointed_sigs:
        for idx, (ptok, sset, pset) in enumerate(zip(blk["plain"], blk["stems"], blk["pointed"])):
            if idx in excluded_idx or ptok in exclude_tokens:
                continue
            if (forms and (sset & forms)) or (pointed_sigs and (pset & pointed_sigs)):
                return True

    if phrases:
        for ph in phrases:
            pos = _phrase_positions(blk, ph)
            if pos and not (pos <= excluded_idx):
                return True

    return False


def match_term_on_page(entry: dict, page: dict) -> Tuple[int, Optional[str], Optional[str], str, str]:
    """
    מתאים ערך מונח מיתולוגי מול כרטיסיות הביאור (.note-card) ושורות השירה (.verse-line) בעמוד קריאה.
    מחזיר: (סך פגיעות, מספר שורה ראשון בשירה, מזהה ביאור מועדף, כותרת ביאור מועדף, מקור ['note'|'poetry'|'both'|'']).
    """
    m = entry.get("match", {})
    exclude_pages = set(m.get("excludePages", []))
    if page["path"] in exclude_pages:
        return 0, None, None, "", ""

    exclude_notes = set(m.get("excludeNotes", []))
    include_notes: Dict[str, str] = m.get("includeNotes", {})

    note_forms = {normalize_plain(f) for f in (list(m.get("forms", [])) + list(m.get("noteForms", []))) if f}
    note_pointed = {pointed_sig(pf) for pf in m.get("pointedForms", []) if pf}
    note_phrases = [
        [normalize_plain(w) for w in ph.replace("־", " ").split() if w]
        for ph in (list(m.get("phrases", [])) + list(m.get("notePhrases", [])))
        if ph.strip()
    ]
    greek_phrases = [
        extract_greek_tokens(gf)
        for gf in m.get("greekForms", [])
        if gf.strip()
    ]
    greek_phrases = [gp for gp in greek_phrases if gp]

    exclude_tokens = {normalize_plain(t) for t in m.get("excludeTokens", []) if t}
    exclude_phrases = [
        [normalize_plain(w) for w in ph.replace("־", " ").split() if w]
        for ph in m.get("excludePhrases", [])
        if ph.strip()
    ]

    # 1. סריקת כרטיסיות ביאור (.note-card) — עדיפות לביאור שכותרתו מתאימה
    title_hits: List[dict] = []
    body_hits: List[dict] = []
    for nc in page.get("note_cards", []):
        nid = nc["id"]
        if nid in exclude_notes or f"{page['path']}#{nid}" in exclude_notes:
            continue
        t_ok = _match_block(
            nc["title_tok"], note_forms, note_pointed, note_phrases, greek_phrases, exclude_tokens, exclude_phrases
        )
        if t_ok:
            title_hits.append(nc)
            continue
        b_ok = _match_block(
            nc["body_tok"], note_forms, note_pointed, note_phrases, greek_phrases, exclude_tokens, exclude_phrases
        )
        if b_ok:
            body_hits.append(nc)

    if page["path"] in include_notes and not (title_hits or body_hits):
        target_nid = include_notes[page["path"]]
        for nc in page.get("note_cards", []):
            if nc["id"] == target_nid:
                title_hits.append(nc)
                break

    note_count = len(title_hits) + len(body_hits)
    best_note = title_hits[0] if title_hits else (body_hits[0] if body_hits else None)
    best_note_id = best_note["id"] if best_note and best_note["id"] else None
    best_note_title = best_note["title"] if best_note else ""

    # 2. סריקת שורות שירה (.verse-line) לפי שדות poetry* המפורשים בלבד
    p_forms = {normalize_plain(f) for f in m.get("poetryForms", []) if f}
    p_pointed = {pointed_sig(pf) for pf in m.get("poetryPointedForms", []) if pf}
    p_phrases = [
        [normalize_plain(w) for w in ph.replace("־", " ").split() if w]
        for ph in m.get("poetryPhrases", [])
        if ph.strip()
    ]
    verse_count = 0
    first_line: Optional[str] = None
    if p_forms or p_pointed or p_phrases:
        for ln in page["lines"]:
            if _match_block(ln, p_forms, p_pointed, p_phrases, [], exclude_tokens, exclude_phrases):
                verse_count += 1
                if first_line is None and ln["num"]:
                    first_line = ln["num"]

    total = note_count + verse_count
    if total == 0:
        return 0, None, None, "", ""

    if note_count > 0 and verse_count > 0:
        source = "both"
    elif note_count > 0:
        source = "note"
    else:
        source = "poetry"

    return total, first_line, best_note_id, best_note_title, source


def build_dataset(raw_data: dict, pages: List[dict], toc: dict, kind: str = "poetry") -> dict:
    books_meta = [
        {
            "num": b["num"],
            "ordinal": HEB_ORDINALS[b["num"]] if b["num"] < len(HEB_ORDINALS) else str(b["num"]),
            "greek": GREEK_LETTERS[b["num"]] if b["num"] < len(GREEK_LETTERS) else "",
            "title": b["title"],
        }
        for b in toc.get("books", [])
    ]

    entries_out = []
    zero_hits = []
    is_terms = kind == "terms"
    for entry in raw_data["entries"]:
        refs = []
        total_mentions = 0
        books_set = set()
        for pg in pages:
            if is_terms:
                cnt, first_line, note_id, note_title, source = match_term_on_page(entry, pg)
                if cnt > 0:
                    refs.append({
                        "book": pg["book"],
                        "page": pg["page"],
                        "path": pg["path"],
                        "title": pg["title"],
                        "line": first_line or "",
                        "note": note_id or "",
                        "noteTitle": note_title,
                        "source": source,
                        "count": cnt,
                    })
                    total_mentions += cnt
                    books_set.add(pg["book"])
            else:
                cnt, first_line = match_entry_on_page(entry, pg)
                if cnt > 0:
                    refs.append({
                        "book": pg["book"],
                        "page": pg["page"],
                        "path": pg["path"],
                        "title": pg["title"],
                        "line": first_line or "",
                        "count": cnt,
                    })
                    total_mentions += cnt
                    books_set.add(pg["book"])

        if not refs:
            zero_hits.append(entry["id"])

        sort_key = entry.get("sortKey") or strip_nikkud(entry["name"])
        letter = first_hebrew_letter(sort_key)

        match_cfg = entry.get("match", {})
        aliases = (
            list(match_cfg.get("forms", []))
            + list(match_cfg.get("noteForms", []))
            + [strip_nikkud(x) for x in match_cfg.get("pointedForms", [])]
            + list(match_cfg.get("greekForms", []))
        )

        entries_out.append({
            "id": entry["id"],
            "name": entry["name"],
            "sortKey": sort_key,
            "letter": letter,
            "greek": entry.get("greek", ""),
            "gloss": entry.get("gloss", ""),
            "category": entry["category"],
            "summary": entry["summary"],
            "searchQuery": entry.get("searchQuery") or strip_nikkud(entry["name"]),
            "aliases": aliases,
            "related": entry.get("related", []),
            "refs": refs,
            "books": sorted(books_set),
            "pageCount": len(refs),
            "mentionCount": total_mentions,
        })

    # מיון אלפביתי עברי מדויק
    entries_out.sort(key=lambda e: (hebrew_sort_tuple(e["sortKey"]), e["id"]))

    return {
        "meta": raw_data["meta"],
        "books": books_meta,
        "letters": HEBREW_LETTERS,
        "entries": entries_out,
        "stats": {
            "entries": len(entries_out),
            "totalRefs": sum(e["pageCount"] for e in entries_out),
            "booksCovered": len(books_meta),
            "zeroHits": zero_hits,
        },
    }


def render_html(dataset: dict, kind: str) -> str:
    """מרנדר את עמוד ה־HTML הסטטי המלא (names.html, places.html או terms.html)."""
    cfg_map = {
        "names": {
            "page_file": "names.html",
            "current_label": "מפתח השמות",
            "data_js": "assets/js/names-data.js",
            "item_noun": "דמויות",
            "item_noun_singular": "דמות",
            "refs_stat_label": "הפניות לשירה",
            "refs_hint": "ההפניות מובילות ישירות לשורות השירה ומדגישות את הערך בעמוד.",
            "count_tip": "מספר עמודי שירה בהם הערך מופיע",
            "other_links": [
                ("places.html", "מפתח המקומות והאתרים"),
                ("terms.html", "מפתח המונחים המיתולוגיים"),
            ],
        },
        "places": {
            "page_file": "places.html",
            "current_label": "מפתח המקומות",
            "data_js": "assets/js/places-data.js",
            "item_noun": "מקומות",
            "item_noun_singular": "מקום",
            "refs_stat_label": "הפניות לשירה",
            "refs_hint": "ההפניות מובילות ישירות לשורות השירה ומדגישות את הערך בעמוד.",
            "count_tip": "מספר עמודי שירה בהם הערך מופיע",
            "other_links": [
                ("names.html", "מפתח השמות והדמויות"),
                ("terms.html", "מפתח המונחים המיתולוגיים"),
            ],
        },
        "terms": {
            "page_file": "terms.html",
            "current_label": "מפתח המונחים",
            "data_js": "assets/js/terms-data.js",
            "item_noun": "מונחים",
            "item_noun_singular": "מונח",
            "refs_stat_label": "הפניות לביאורים ולשירה",
            "refs_hint": "ההפניות מובילות ישירות לביאורים ולשורות השירה ומדגישות את המונח בעמוד.",
            "count_tip": "מספר עמודי קריאה בהם המונח מופיע או מבואר",
            "other_links": [
                ("names.html", "מפתח השמות והדמויות"),
                ("places.html", "מפתח המקומות והאתרים"),
            ],
        },
    }
    cfg = cfg_map[kind]
    page_file = cfg["page_file"]
    current_label = cfg["current_label"]
    data_js = cfg["data_js"]
    item_noun = cfg["item_noun"]
    item_noun_singular = cfg["item_noun_singular"]

    meta = dataset["meta"]
    categories = {c["id"]: c["label"] for c in meta["categories"]}
    entries = dataset["entries"]
    entry_by_id = {e["id"]: e for e in entries}
    books_by_num = {b["num"]: b for b in dataset["books"]}

    by_letter: Dict[str, List[dict]] = defaultdict(list)
    for e in entries:
        by_letter[e["letter"]].append(e)

    max_book = dataset["books"][-1]["num"] if dataset["books"] else 1
    book_range = f"א׳–{HEB_ORDINALS[max_book]}" if max_book > 1 else "א׳"

    # סרגל אותיות א׳–ת׳
    alpha_buttons = []
    for ch in HEBREW_LETTERS:
        cnt = len(by_letter.get(ch, []))
        if cnt > 0:
            alpha_buttons.append(
                f'<a class="alpha-btn" href="#letter-{ch}" data-letter="{ch}" '
                f'title="אות {ch} ({cnt} ערכים)">{ch}</a>'
            )
        else:
            alpha_buttons.append(
                f'<span class="alpha-btn is-empty" aria-disabled="true" title="אין ערכים באות {ch}">{ch}</span>'
            )

    # צ׳יפים לקטגוריות
    cat_buttons = [
        f'<button type="button" class="cat-chip is-active" data-cat="all">הכול ({len(entries)})</button>'
    ]
    for cat in meta["categories"]:
        cnt = sum(1 for e in entries if e["category"] == cat["id"])
        cat_buttons.append(
            f'<button type="button" class="cat-chip" data-cat="{html.escape(cat["id"])}">'
            f'{html.escape(cat["label"])} ({cnt})</button>'
        )

    # אופציות מסנן שיר
    book_options = ['<option value="all">כל השירים (א׳–' + HEB_ORDINALS[max_book] + ')</option>']
    for b in dataset["books"]:
        book_options.append(
            f'<option value="{b["num"]}">שיר {b["ordinal"]} ({b["greek"]})</option>'
        )

    # רינדור סקציות א״ב וכרטיסים סטטיים
    sections_html = []
    for ch in HEBREW_LETTERS:
        items = by_letter.get(ch, [])
        if not items:
            continue
        cards_html = []
        for e in items:
            cat_label = categories.get(e["category"], "")
            greek_html = (
                f'<span class="entry-greek" dir="ltr">{html.escape(e["greek"])}</span>'
                if e["greek"]
                else ""
            )
            gloss_html = (
                f'  <p class="entry-gloss">{html.escape(e["gloss"])}</p>\n'
                if e.get("gloss")
                else ""
            )

            # קיבוץ הפניות לפי שיר
            refs_by_book: Dict[int, List[dict]] = defaultdict(list)
            for r in e["refs"]:
                refs_by_book[r["book"]].append(r)

            book_rows = []
            sorted_bnums = sorted(refs_by_book.keys())
            collapse_threshold = 5
            has_overflow = len(sorted_bnums) > collapse_threshold

            for idx_b, bnum in enumerate(sorted_bnums):
                bmeta = books_by_num.get(bnum, {"ordinal": str(bnum), "greek": ""})
                page_links = []
                for r in refs_by_book[bnum]:
                    q_enc = html.escape(e["searchQuery"])
                    if r.get("note"):
                        note_q = f"&amp;note={html.escape(r['note'])}"
                        href = f'{html.escape(r["path"])}?q={q_enc}{note_q}'
                        note_lbl = strip_nikkud(r.get("noteTitle") or r["title"])
                        tip = f'שיר {bmeta["ordinal"]}, עמוד {r["page"]} — ביאור: {note_lbl}'
                    else:
                        line_q = f"&amp;line={html.escape(r['line'])}" if r["line"] else ""
                        href = f'{html.escape(r["path"])}?q={q_enc}{line_q}'
                        tip = f'שיר {bmeta["ordinal"]}, עמוד {r["page"]}: {strip_nikkud(r["title"])}'
                    page_links.append(
                        f'<a class="ref-page" href="{href}" title="{html.escape(tip)}">עמ׳ {r["page"]}</a>'
                    )
                extra_cls = " is-overflow-row" if (has_overflow and idx_b >= 4) else ""
                book_rows.append(
                    f'<div class="ref-book-row{extra_cls}" data-book="{bnum}">'
                    f'<span class="ref-book-label">שיר {bmeta["ordinal"]}:</span>'
                    f'<span class="ref-pages">{"".join(page_links)}</span>'
                    f'</div>'
                )

            toggle_more_html = ""
            if has_overflow:
                hidden_count = len(sorted_bnums) - 4
                toggle_more_html = (
                    f'<button type="button" class="refs-toggle-btn" aria-expanded="false" '
                    f'data-more-label="הצג עוד {hidden_count} שירים ▾" data-less-label="הצג פחות ▴">'
                    f'הצג עוד {hidden_count} שירים ▾</button>'
                )

            # ראו גם
            rel_links = []
            for rid in e["related"]:
                target = entry_by_id.get(rid)
                if target:
                    rel_links.append(
                        f'<a class="rel-link" href="#entry-{html.escape(rid)}">{html.escape(target["name"])}</a>'
                    )
            rel_html = (
                f'<div class="entry-related"><span class="rel-label">ראו גם:</span> '
                f'{", ".join(rel_links)}</div>'
                if rel_links
                else ""
            )

            search_href = f'search.html?q={html.escape(e["searchQuery"])}'
            books_attr = ",".join(str(b) for b in e["books"])
            search_blob = " ".join(
                [
                    strip_nikkud(e["name"]),
                    e["sortKey"],
                    e["greek"],
                    normalize_greek(e["greek"]),
                    e.get("gloss", ""),
                    e["summary"],
                    " ".join(e["aliases"]),
                ]
            ).lower()

            pages_word = "עמוד" if e["pageCount"] == 1 else "עמודים"
            cards_html.append(
                f'<article class="entry-card" id="entry-{html.escape(e["id"])}" '
                f'data-id="{html.escape(e["id"])}" data-letter="{ch}" '
                f'data-cat="{html.escape(e["category"])}" data-books="{books_attr}" '
                f'data-search="{html.escape(search_blob)}">\n'
                f'  <div class="entry-head">\n'
                f'    <div class="entry-title-group">\n'
                f'      <h3 class="entry-name">{html.escape(e["name"])}</h3>\n'
                f'      {greek_html}\n'
                f'    </div>\n'
                f'    <div class="entry-badges">\n'
                f'      <span class="cat-badge cat-{html.escape(e["category"])}">{html.escape(cat_label)}</span>\n'
                f'      <span class="count-badge" title="{html.escape(cfg["count_tip"])}">{e["pageCount"]} {pages_word}</span>\n'
                f'    </div>\n'
                f'  </div>\n'
                f'{gloss_html}'
                f'  <p class="entry-summary">{html.escape(e["summary"])}</p>\n'
                f'  <div class="entry-refs" aria-label="הפניות לשירים ולעמודים">\n'
                f'    <div class="refs-list">{"".join(book_rows)}</div>\n'
                f'    {toggle_more_html}\n'
                f'  </div>\n'
                f'  <div class="entry-foot">\n'
                f'    {rel_html}\n'
                f'    <a class="entry-search-link" href="{search_href}">🔍 כל המופעים בחיפוש</a>\n'
                f'  </div>\n'
                f'</article>'
            )

        sections_html.append(
            f'<section class="letter-section" id="letter-{ch}" data-letter="{ch}">\n'
            f'  <div class="letter-heading">\n'
            f'    <span class="letter-glyph">{ch}</span>\n'
            f'    <span class="letter-count" data-letter-count="{ch}">{len(items)} ערכים</span>\n'
            f'  </div>\n'
            f'  <div class="entries-grid">\n'
            + "\n".join(cards_html)
            + "\n  </div>\n</section>"
        )

    other_footer_links_html = " · ".join(
        f'<a class="footer-nav-link" href="{href}">{html.escape(lbl)} ←</a>'
        for href, lbl in cfg["other_links"]
    )
    plain_title = strip_nikkud(meta["title"])
    full_title = f"{plain_title} — האודיסאה להומרוס (מהדורה מבוארת)"
    page_url = f"https://barelp.github.io/odyssey-heb/{page_file}"
    og_image = "https://barelp.github.io/odyssey-heb/assets/images/og-cover.jpg"
    seo_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": f"{page_url}#webpage",
                "url": page_url,
                "name": full_title,
                "description": meta["subtitle"],
                "inLanguage": "he",
                "isPartOf": {"@id": "https://barelp.github.io/odyssey-heb/#website"},
                "about": {"@id": "https://barelp.github.io/odyssey-heb/#book"},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": "האודיסאה להומרוס",
                        "item": "https://barelp.github.io/odyssey-heb/",
                    },
                    {
                        "@type": "ListItem",
                        "position": 2,
                        "name": plain_title,
                        "item": page_url,
                    },
                ],
            },
        ],
    }
    seo_ld_json = json.dumps(seo_ld, ensure_ascii=False, indent=2).replace("</", "<\\/")
    return f'''<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>{html.escape(full_title)}</title>
  <meta name="description" content="{html.escape(meta['subtitle'])}"/>
  <link rel="canonical" href="{page_url}"/>
  <meta property="og:type" content="website"/>
  <meta property="og:locale" content="he_IL"/>
  <meta property="og:site_name" content="האודיסאה להומרוס"/>
  <meta property="og:url" content="{page_url}"/>
  <meta property="og:title" content="{html.escape(full_title)}"/>
  <meta property="og:description" content="{html.escape(meta['subtitle'])}"/>
  <meta property="og:image" content="{og_image}"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="{html.escape(full_title)}"/>
  <meta name="twitter:description" content="{html.escape(meta['subtitle'])}"/>
  <meta name="twitter:image" content="{og_image}"/>
  <script type="application/ld+json">
{seo_ld_json}
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>
  <link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500;700;900&amp;family=Heebo:wght@300;400;500;700&amp;display=swap" rel="stylesheet"/>
  <style>
    :root {{
      --bg-parchment: #f7f2e7;
      --bg-card: #fcf9f2;
      --bg-sidebar: #efe7d6;
      --ink-primary: #231d18;
      --ink-secondary: #5a4d41;
      --accent-terracotta: #8b3a2b;
      --accent-gold: #b08338;
      --accent-gold-soft: #f4dfb6;
      --accent-olive: #4a5d4e;
      --border-subtle: #d8ccb8;
      --highlight-bg: #f3e2c2;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html {{ scroll-behavior: smooth; }}
    body {{
      font-family: 'Heebo', sans-serif;
      background-color: var(--bg-parchment);
      color: var(--ink-primary);
      line-height: 1.7;
      background-image: radial-gradient(rgba(176, 131, 56, 0.08) 1px, transparent 0);
      background-size: 24px 24px;
      min-height: 100vh;
    }}
    header.page-banner {{
      background: linear-gradient(155deg, #211913 0%, #3a2b20 55%, #2b211a 100%);
      color: var(--bg-parchment);
      padding: 1.9rem 1.5rem 1.65rem;
      border-bottom: 4px solid var(--accent-gold);
    }}
    .banner-inner {{
      max-width: 1120px;
      margin: 0 auto;
    }}
    .banner-top-row {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 0.7rem;
    }}
    .banner-eyebrow {{
      display: inline-block;
      background: rgba(176, 131, 56, 0.16);
      color: var(--accent-gold-soft);
      border: 1px solid var(--accent-gold);
      padding: 0.22rem 0.85rem;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 500;
    }}
    .index-switcher {{
      display: inline-flex;
      background: rgba(0, 0, 0, 0.25);
      border: 1px solid rgba(176, 131, 56, 0.5);
      border-radius: 999px;
      padding: 3px;
      gap: 3px;
    }}
    .index-switcher a {{
      text-decoration: none;
      color: #e6d7c1;
      font-size: 0.83rem;
      font-weight: 500;
      padding: 0.25rem 0.9rem;
      border-radius: 999px;
      transition: background 0.18s ease, color 0.18s ease;
    }}
    .index-switcher a:hover {{
      color: #fff;
      background: rgba(176, 131, 56, 0.25);
    }}
    .index-switcher a.is-current {{
      background: var(--accent-gold);
      color: #1f1712;
      font-weight: 700;
    }}
    header.page-banner h1 {{
      font-family: 'Frank Ruhl Libre', serif;
      font-size: clamp(2rem, 4.4vw, 2.9rem);
      font-weight: 900;
      color: var(--accent-gold-soft);
      line-height: 1.14;
      margin-bottom: 0.45rem;
    }}
    .banner-subtitle {{
      font-size: 0.96rem;
      color: #dfd0ba;
      max-width: 780px;
      margin-bottom: 0.7rem;
    }}
    .banner-stats {{
      display: flex;
      flex-wrap: wrap;
      gap: 0.55rem 1.2rem;
      font-size: 0.84rem;
      color: var(--accent-gold-soft);
      opacity: 0.92;
    }}
    .greek-meander {{
      height: 8px;
      background-color: var(--accent-terracotta);
      background-image: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 10px,
        rgba(247, 242, 231, 0.35) 10px,
        rgba(247, 242, 231, 0.35) 12px
      );
    }}

    /* סרגל אותיות א׳–ת׳ דביק */
    .alpha-bar-wrap {{
      position: sticky;
      top: 0;
      z-index: 90;
      background: rgba(239, 231, 214, 0.96);
      backdrop-filter: blur(6px);
      border-bottom: 1px solid var(--border-subtle);
      box-shadow: 0 3px 12px rgba(35, 29, 24, 0.07);
    }}
    .alpha-bar {{
      max-width: 1120px;
      margin: 0 auto;
      padding: 0.55rem 1rem;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.28rem;
    }}
    .alpha-btn {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 6px;
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.05rem;
      font-weight: 700;
      text-decoration: none;
      color: var(--ink-primary);
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      transition: all 0.15s ease;
    }}
    .alpha-btn:hover {{
      background: var(--accent-terracotta);
      color: #fff;
      border-color: var(--accent-terracotta);
      transform: translateY(-1px);
    }}
    .alpha-btn.is-empty {{
      opacity: 0.34;
      background: transparent;
      border-style: dashed;
      cursor: default;
      pointer-events: none;
    }}
    .alpha-btn.is-filtered-out {{
      opacity: 0.25;
      pointer-events: none;
    }}

    main.container {{
      max-width: 1120px;
      margin: 1.6rem auto 5rem;
      padding: 0 1.2rem;
    }}

    /* סרגל סינון וחיפוש */
    .controls-panel {{
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-top: 3px solid var(--accent-gold);
      border-radius: 12px;
      padding: 1.15rem 1.25rem;
      margin-bottom: 1.75rem;
      box-shadow: 0 4px 16px rgba(35, 29, 24, 0.05);
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }}
    .controls-row {{
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) minmax(190px, 0.65fr) auto;
      gap: 0.75rem;
      align-items: center;
    }}
    .filter-input-wrap {{
      position: relative;
    }}
    .filter-input {{
      width: 100%;
      font-family: 'Heebo', sans-serif;
      font-size: 0.96rem;
      padding: 0.62rem 0.95rem;
      border: 1.5px solid var(--border-subtle);
      border-radius: 8px;
      background: #fffdf9;
      color: var(--ink-primary);
      outline: none;
      transition: border-color 0.16s ease, box-shadow 0.16s ease;
    }}
    .filter-input:focus {{
      border-color: var(--accent-terracotta);
      box-shadow: 0 0 0 3px rgba(139, 58, 43, 0.12);
    }}
    .book-select {{
      width: 100%;
      font-family: 'Heebo', sans-serif;
      font-size: 0.92rem;
      padding: 0.62rem 0.75rem;
      border: 1.5px solid var(--border-subtle);
      border-radius: 8px;
      background: #fffdf9;
      color: var(--ink-primary);
      cursor: pointer;
    }}
    .reset-btn {{
      font-family: 'Heebo', sans-serif;
      font-size: 0.86rem;
      font-weight: 600;
      padding: 0.62rem 0.95rem;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-sidebar);
      color: var(--ink-secondary);
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }}
    .reset-btn:hover {{
      border-color: var(--accent-terracotta);
      color: var(--accent-terracotta);
    }}
    .cat-chips {{
      display: flex;
      flex-wrap: wrap;
      gap: 0.42rem;
    }}
    .cat-chip {{
      font-family: 'Heebo', sans-serif;
      font-size: 0.84rem;
      font-weight: 500;
      padding: 0.3rem 0.8rem;
      border-radius: 999px;
      border: 1px solid var(--border-subtle);
      background: #fffdf9;
      color: var(--ink-secondary);
      cursor: pointer;
      transition: all 0.15s ease;
    }}
    .cat-chip:hover {{
      border-color: var(--accent-gold);
      color: var(--ink-primary);
    }}
    .cat-chip.is-active {{
      background: var(--accent-terracotta);
      border-color: var(--accent-terracotta);
      color: #fff;
      font-weight: 700;
    }}
    .filter-status {{
      font-size: 0.85rem;
      color: var(--ink-secondary);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
    }}

    /* קבוצות אותיות */
    .letter-section {{
      margin-bottom: 2.2rem;
      scroll-margin-top: 4.5rem;
    }}
    .letter-section.is-hidden {{
      display: none;
    }}
    .letter-heading {{
      display: flex;
      align-items: center;
      gap: 0.85rem;
      margin-bottom: 1rem;
      padding-bottom: 0.4rem;
      border-bottom: 2px solid var(--accent-gold);
    }}
    .letter-glyph {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.45rem;
      height: 2.45rem;
      border-radius: 8px;
      background: var(--accent-terracotta);
      color: var(--accent-gold-soft);
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.55rem;
      font-weight: 900;
      line-height: 1;
      box-shadow: 0 3px 8px rgba(139, 58, 43, 0.22);
    }}
    .letter-count {{
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--ink-secondary);
    }}

    .entries-grid {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
      gap: 1.05rem;
    }}
    .entry-card {{
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-right: 4px solid var(--accent-gold);
      border-radius: 11px;
      padding: 1.05rem 1.2rem 0.95rem;
      box-shadow: 0 3px 12px rgba(35, 29, 24, 0.045);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      scroll-margin-top: 5.5rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }}
    .entry-card:target {{
      border-right-color: var(--accent-terracotta);
      background: #fff9ee;
      box-shadow: 0 0 0 3px rgba(139, 58, 43, 0.22);
    }}
    .entry-card.is-hidden {{
      display: none;
    }}
    .entry-head {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.6rem;
    }}
    .entry-title-group {{
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.15rem 0.55rem;
    }}
    .entry-name {{
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.42rem;
      font-weight: 700;
      color: var(--accent-terracotta);
      line-height: 1.25;
    }}
    .entry-greek {{
      font-size: 0.84rem;
      color: #827362;
      font-style: italic;
    }}
    .entry-badges {{
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-shrink: 0;
      flex-wrap: wrap;
      justify-content: flex-end;
    }}
    .cat-badge {{
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.14rem 0.58rem;
      border-radius: 999px;
      background: #edf2ed;
      color: var(--accent-olive);
      border: 1px solid rgba(74, 93, 78, 0.25);
      white-space: nowrap;
    }}
    .cat-badge.cat-gods,
    .cat-badge.cat-cosmos,
    .cat-badge.cat-divine {{
      background: #f9efd9;
      color: #7c5617;
      border-color: rgba(176, 131, 56, 0.35);
    }}
    .cat-badge.cat-mythic,
    .cat-badge.cat-mythic_journey,
    .cat-badge.cat-values {{
      background: #f5e6e2;
      color: var(--accent-terracotta);
      border-color: rgba(139, 58, 43, 0.25);
    }}
    .cat-badge.cat-underworld,
    .cat-badge.cat-ritual {{
      background: #ebe7e3;
      color: #4b3f37;
      border-color: rgba(75, 63, 55, 0.25);
    }}
    .cat-badge.cat-poetics {{
      background: #efeaf4;
      color: #523b6b;
      border-color: rgba(82, 59, 107, 0.24);
    }}
    .count-badge {{
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--ink-secondary);
      background: var(--bg-sidebar);
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      white-space: nowrap;
    }}
    .entry-gloss {{
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--accent-olive);
      margin-top: -0.35rem;
      line-height: 1.4;
    }}
    .entry-summary {{
      font-size: 0.93rem;
      color: var(--ink-primary);
      line-height: 1.65;
    }}

    /* הפניות לשיר ולעמוד */
    .entry-refs {{
      background: #f6efe1;
      border: 1px solid #e4d9c5;
      border-radius: 8px;
      padding: 0.58rem 0.75rem;
      margin-top: auto;
    }}
    .refs-list {{
      display: flex;
      flex-direction: column;
      gap: 0.38rem;
    }}
    .ref-book-row {{
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.32rem 0.4rem;
      font-size: 0.83rem;
    }}
    .ref-book-row.is-overflow-row {{
      display: none;
    }}
    .entry-refs.is-expanded .ref-book-row.is-overflow-row {{
      display: flex;
    }}
    .ref-book-row.is-book-dimmed {{
      opacity: 0.35;
    }}
    .ref-book-label {{
      font-weight: 700;
      color: var(--ink-primary);
      min-width: 3.7rem;
      flex-shrink: 0;
    }}
    .ref-pages {{
      display: inline-flex;
      flex-wrap: wrap;
      gap: 0.28rem;
    }}
    .ref-page {{
      display: inline-block;
      text-decoration: none;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--accent-terracotta);
      background: #fffdf9;
      border: 1px solid #d9c8ab;
      border-radius: 5px;
      padding: 0.06rem 0.45rem;
      transition: all 0.14s ease;
    }}
    .ref-page:hover {{
      background: var(--accent-terracotta);
      color: #fff;
      border-color: var(--accent-terracotta);
    }}
    .refs-toggle-btn {{
      margin-top: 0.45rem;
      background: none;
      border: none;
      padding: 0.15rem 0;
      font-family: 'Heebo', sans-serif;
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--accent-olive);
      cursor: pointer;
    }}
    .refs-toggle-btn:hover {{
      color: var(--accent-terracotta);
      text-decoration: underline;
    }}

    .entry-foot {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.45rem 0.8rem;
      padding-top: 0.45rem;
      border-top: 1px dashed #e1d5bf;
      font-size: 0.8rem;
    }}
    .entry-related {{
      color: var(--ink-secondary);
    }}
    .rel-label {{
      font-weight: 700;
      color: var(--ink-primary);
    }}
    .rel-link {{
      color: var(--accent-olive);
      text-decoration: none;
      border-bottom: 1px dotted var(--accent-olive);
    }}
    .rel-link:hover {{
      color: var(--accent-terracotta);
      border-bottom-color: var(--accent-terracotta);
    }}
    .entry-search-link {{
      color: var(--accent-terracotta);
      text-decoration: none;
      font-weight: 600;
      margin-right: auto;
      white-space: nowrap;
    }}
    .entry-search-link:hover {{
      text-decoration: underline;
    }}

    .empty-state {{
      display: none;
      text-align: center;
      background: var(--bg-card);
      border: 1px dashed var(--accent-gold);
      border-radius: 12px;
      padding: 2.4rem 1.5rem;
      color: var(--ink-secondary);
      margin-bottom: 2rem;
    }}
    .empty-state.is-visible {{
      display: block;
    }}
    .empty-state strong {{
      display: block;
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.35rem;
      color: var(--accent-terracotta);
      margin-bottom: 0.4rem;
    }}

    .page-footer-links {{
      margin-top: 2.5rem;
      padding-top: 1.2rem;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.9rem;
    }}
    .footer-other-indexes {{
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      color: var(--ink-secondary);
    }}
    .footer-nav-link {{
      color: var(--accent-terracotta);
      text-decoration: none;
      font-weight: 700;
      border-bottom: 1px dashed var(--accent-gold);
      padding-bottom: 1px;
    }}
    .footer-nav-link:hover {{
      border-bottom-style: solid;
    }}

    @media (max-width: 720px) {{
      .controls-row {{
        grid-template-columns: 1fr;
      }}
      .entries-grid {{
        grid-template-columns: 1fr;
      }}
      .alpha-btn {{
        width: 1.78rem;
        height: 1.78rem;
        font-size: 0.96rem;
      }}
    }}
  </style>
</head>
<body>
  <header class="page-banner">
    <div class="banner-inner">
      <div class="banner-top-row">
        <span class="banner-eyebrow">הָאוֹדִיסֵאָה לְהוֹמֵרוֹס • {html.escape(current_label)}</span>
        <nav class="index-switcher" aria-label="מעבר בין מפתחות">
          <a href="names.html" class="{'is-current' if kind == 'names' else ''}">מפתח השמות</a>
          <a href="places.html" class="{'is-current' if kind == 'places' else ''}">מפתח המקומות</a>
          <a href="terms.html" class="{'is-current' if kind == 'terms' else ''}">מפתח המונחים</a>
        </nav>
      </div>
      <h1>{html.escape(meta['title'])}</h1>
      <p class="banner-subtitle">{html.escape(meta['subtitle'])}</p>
      <div class="banner-stats">
        <span>מעודכן לשירים {book_range}</span>
        <span>•</span>
        <span>{dataset['stats']['entries']} {item_noun} במפתח</span>
        <span>•</span>
        <span>{dataset['stats']['totalRefs']} {html.escape(cfg['refs_stat_label'])}</span>
      </div>
    </div>
  </header>
  <div class="greek-meander" aria-hidden="true"></div>

  <nav class="alpha-bar-wrap" aria-label="ניווט אלפביתי">
    <div class="alpha-bar" id="alphaBar">
      {"".join(alpha_buttons)}
    </div>
  </nav>

  <main class="container">
    <section class="controls-panel" aria-label="סינון וחיפוש במפתח">
      <div class="controls-row">
        <div class="filter-input-wrap">
          <input type="search" id="indexFilterInput" class="filter-input" placeholder="סינון מהיר לפי שם {item_noun_singular}, כינוי או הסבר (גם בלי ניקוד)…" autocomplete="off"/>
        </div>
        <select id="bookFilterSelect" class="book-select" aria-label="סינון לפי שיר">
          {"".join(book_options)}
        </select>
        <button type="button" id="resetFiltersBtn" class="reset-btn">נקה סינון</button>
      </div>
      <div class="cat-chips" id="catChips" role="group" aria-label="סינון לפי קטגוריה">
        {"".join(cat_buttons)}
      </div>
      <div class="filter-status">
        <span id="filterStatusText">מציג את כל {len(entries)} הערכים לפי סדר הא״ב.</span>
        <span>{html.escape(cfg['refs_hint'])}</span>
      </div>
    </section>

    <div class="empty-state" id="emptyState" role="status">
      <strong>לא נמצאו ערכים התואמים לסינון</strong>
      נסו לנקות את הסינון או לחפש בכתיב חלופי.
    </div>

    <div id="indexEntriesRoot">
      {"".join(sections_html)}
    </div>

    <div class="page-footer-links">
      <a class="footer-nav-link" href="index.html">→ חזרה לשער הספר (דף הבית)</a>
      <div class="footer-other-indexes">{other_footer_links_html}</div>
    </div>
  </main>

  <script src="{data_js}?v=1"></script>
  <script>
    (function () {{
      const NIKKUD_RE = /[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/g;
      const clean = (s) => (s || '').replace(NIKKUD_RE, '').replace(/[״׳"']/g, '').trim().toLowerCase();

      const inputEl = document.getElementById('indexFilterInput');
      const bookEl = document.getElementById('bookFilterSelect');
      const resetEl = document.getElementById('resetFiltersBtn');
      const statusEl = document.getElementById('filterStatusText');
      const emptyEl = document.getElementById('emptyState');
      const catButtons = Array.from(document.querySelectorAll('#catChips .cat-chip'));
      const alphaLinks = Array.from(document.querySelectorAll('#alphaBar a.alpha-btn'));
      const sections = Array.from(document.querySelectorAll('.letter-section'));
      const cards = Array.from(document.querySelectorAll('.entry-card'));

      let activeCat = 'all';

      // כפתורי הרחבה/כיווץ לשירים נוספים בדמויות מרובות־הופעות
      document.addEventListener('click', (e) => {{
        const btn = e.target.closest('.refs-toggle-btn');
        if (!btn) return;
        const wrap = btn.closest('.entry-refs');
        const expanded = wrap.classList.toggle('is-expanded');
        btn.setAttribute('aria-expanded', String(expanded));
        btn.textContent = expanded ? btn.dataset.lessLabel : btn.dataset.moreLabel;
      }});

      function applyFilters() {{
        const q = clean(inputEl.value);
        const bookVal = bookEl.value;
        let visibleCards = 0;

        const visiblePerLetter = Object.create(null);

        cards.forEach((card) => {{
          const catOk = activeCat === 'all' || card.dataset.cat === activeCat;
          const books = (card.dataset.books || '').split(',').filter(Boolean);
          const bookOk = bookVal === 'all' || books.includes(bookVal);
          const qOk = !q || (card.dataset.search || '').includes(q);
          const show = catOk && bookOk && qOk;

          card.classList.toggle('is-hidden', !show);
          if (show) {{
            visibleCards += 1;
            const lt = card.dataset.letter;
            visiblePerLetter[lt] = (visiblePerLetter[lt] || 0) + 1;

            // הדגשת שורת השיר המסונן (ופתיחת שורה מוסתרת אם נבחר שיר מסוים)
            const rows = card.querySelectorAll('.ref-book-row');
            const refsWrap = card.querySelector('.entry-refs');
            if (bookVal !== 'all') {{
              let forcedExpand = false;
              rows.forEach((row) => {{
                const isMatch = row.dataset.book === bookVal;
                row.classList.toggle('is-book-dimmed', !isMatch);
                if (isMatch && row.classList.contains('is-overflow-row')) forcedExpand = true;
              }});
              if (forcedExpand && refsWrap) refsWrap.classList.add('is-expanded');
            }} else {{
              rows.forEach((row) => row.classList.remove('is-book-dimmed'));
            }}
          }}
        }});

        sections.forEach((sec) => {{
          const lt = sec.dataset.letter;
          const cnt = visiblePerLetter[lt] || 0;
          sec.classList.toggle('is-hidden', cnt === 0);
          const cntEl = sec.querySelector('[data-letter-count]');
          if (cntEl) cntEl.textContent = cnt === 1 ? 'ערך 1' : cnt + ' ערכים';
        }});

        alphaLinks.forEach((a) => {{
          const cnt = visiblePerLetter[a.dataset.letter] || 0;
          a.classList.toggle('is-filtered-out', cnt === 0);
        }});

        emptyEl.classList.toggle('is-visible', visibleCards === 0);
        if (visibleCards === cards.length) {{
          statusEl.textContent = 'מציג את כל ' + cards.length + ' הערכים לפי סדר הא״ב.';
        }} else {{
          statusEl.textContent = 'מציג ' + visibleCards + ' מתוך ' + cards.length + ' ערכים.';
        }}
      }}

      catButtons.forEach((btn) => {{
        btn.addEventListener('click', () => {{
          activeCat = btn.dataset.cat;
          catButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
          applyFilters();
        }});
      }});

      inputEl.addEventListener('input', applyFilters);
      bookEl.addEventListener('change', applyFilters);
      resetEl.addEventListener('click', () => {{
        inputEl.value = '';
        bookEl.value = 'all';
        activeCat = 'all';
        catButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.cat === 'all'));
        applyFilters();
      }});

      // תמיכה בפרמטר ?q= או ?book= בקישור ישיר
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('q')) inputEl.value = sp.get('q');
      if (sp.get('book') && Array.from(bookEl.options).some((o) => o.value === sp.get('book'))) {{
        bookEl.value = sp.get('book');
      }}
      if (sp.get('q') || sp.get('book')) applyFilters();
    }})();
  </script>
  <script src="assets/js/site-nav.js?v={SITE_NAV_VERSION}" data-root=""></script>
</body>
</html>
'''


def write_data_js(dataset: dict, out_path: Path, global_name: str, kind: str = "poetry") -> None:
    is_terms = kind == "terms"
    entries_payload = []
    for e in dataset["entries"]:
        item = {
            "id": e["id"],
            "name": e["name"],
            "sortKey": e["sortKey"],
            "letter": e["letter"],
            "greek": e["greek"],
            "category": e["category"],
            "summary": e["summary"],
            "searchQuery": e["searchQuery"],
            "books": e["books"],
            "refs": (
                [[r["book"], r["page"], r["line"], r.get("note", "")] for r in e["refs"]]
                if is_terms
                else [[r["book"], r["page"], r["line"]] for r in e["refs"]]
            ),
        }
        if is_terms and e.get("gloss"):
            item["gloss"] = e["gloss"]
        entries_payload.append(item)

    payload = {
        "meta": dataset["meta"],
        "books": dataset["books"],
        "stats": {
            "entries": dataset["stats"]["entries"],
            "totalRefs": dataset["stats"]["totalRefs"],
            "booksCovered": dataset["stats"]["booksCovered"],
        },
        "entries": entries_payload,
    }
    js = (
        f"// Auto-generated by scripts/build_indexes.py — do not edit manually.\n"
        f"window.{global_name} = {json.dumps(payload, ensure_ascii=False, separators=(',', ':'))};\n"
    )
    out_path.write_text(js, encoding="utf-8")


def run_discover(pages: List[dict], char_ds: dict, place_ds: dict, term_ds: Optional[dict] = None) -> None:
    """מזהה מועמדים בביאורים משירים חדשים שטרם נכנסו למפתחות השמות, המקומות או המונחים."""
    known_tokens: Set[str] = set()
    for ds in (char_ds, place_ds):
        for e in ds["entries"]:
            known_tokens.add(normalize_plain(e["name"]))
            known_tokens.add(normalize_plain(e["sortKey"]))
            for a in e["aliases"]:
                known_tokens.add(normalize_plain(a))

    matched_term_notes: Set[Tuple[int, int, str]] = set()
    if term_ds:
        for e in term_ds["entries"]:
            for r in e["refs"]:
                if r.get("note"):
                    matched_term_notes.add((r["book"], r["page"], r["note"]))

    char_tags = {"דמות", "דמויות", "אלים", "גיבור"}
    place_tags = {"גאוגרפיה", "גיאוגרפיה", "גאוגרפיה מיתית", "מקום", "מקומות"}
    term_tags = {"ערכים", "פולחן", "מושג", "ערך מרכזי", "טקס", "מנהג", "דת ופולחן"}

    unmatched_chars = []
    unmatched_places = []
    unmatched_terms = []

    for pg in pages:
        for ntag, ntitle in pg["notes"]:
            toks = [normalize_plain(t) for t in TOKEN_RE.findall(ntitle.replace("־", " "))]
            has_known = any(
                (t in known_tokens or any(s in known_tokens for s in plain_stems(t)))
                for t in toks
            )
            if not has_known:
                if ntag in char_tags:
                    unmatched_chars.append(f"  B{pg['book']:02d}P{pg['page']:02d} [{ntag}] {ntitle}")
                elif ntag in place_tags:
                    unmatched_places.append(f"  B{pg['book']:02d}P{pg['page']:02d} [{ntag}] {ntitle}")

        if term_ds:
            for nc in pg.get("note_cards", []):
                key = (pg["book"], pg["page"], nc["id"])
                if key in matched_term_notes:
                    continue
                if nc["tag"] in term_tags and nc["title_tok"]["greek"]:
                    g_str = ", ".join(nc["title_tok"]["greek"][:3])
                    unmatched_terms.append(
                        f"  B{pg['book']:02d}P{pg['page']:02d} [{nc['tag']}] {nc['title']} ({g_str})"
                    )

    print("\n=== דוח --discover: מועמדים אפשריים שטרם הוגדרו ===")
    print(f"מועמדי דמויות מביאורים ({len(unmatched_chars)}):")
    for row in unmatched_chars[:40]:
        print(row)
    print(f"\nמועמדי מקומות מביאורים ({len(unmatched_places)}):")
    for row in unmatched_places[:40]:
        print(row)
    if term_ds is not None:
        print(f"\nמועמדי מונחים מיתולוגיים מביאורים ({len(unmatched_terms)}):")
        for row in unmatched_terms[:40]:
            print(row)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build names.html, places.html, and terms.html indexes.")
    parser.add_argument("--discover", action="store_true", help="Report uncovered character/place/term note titles.")
    args = parser.parse_args()

    toc = json.loads(TOC_PATH.read_text(encoding="utf-8"))
    chars_raw = json.loads(CHARS_PATH.read_text(encoding="utf-8"))
    places_raw = json.loads(PLACES_PATH.read_text(encoding="utf-8"))
    terms_raw = json.loads(TERMS_PATH.read_text(encoding="utf-8"))

    pages = load_poetry_pages(toc)
    print(f"נסרקו {len(pages)} עמודי שירה מתוך {len(toc.get('books', []))} שירים.")

    char_ds = build_dataset(chars_raw, pages, toc, "names")
    place_ds = build_dataset(places_raw, pages, toc, "places")
    term_ds = build_dataset(terms_raw, pages, toc, "terms")

    (ROOT / "names.html").write_text(render_html(char_ds, "names"), encoding="utf-8")
    (ROOT / "places.html").write_text(render_html(place_ds, "places"), encoding="utf-8")
    (ROOT / "terms.html").write_text(render_html(term_ds, "terms"), encoding="utf-8")
    write_data_js(char_ds, ROOT / "assets" / "js" / "names-data.js", "__ODY_NAMES_DB__", "names")
    write_data_js(place_ds, ROOT / "assets" / "js" / "places-data.js", "__ODY_PLACES_DB__", "places")
    write_data_js(term_ds, ROOT / "assets" / "js" / "terms-data.js", "__ODY_TERMS_DB__", "terms")

    print(
        f"✓ מפתח השמות (names.html): {char_ds['stats']['entries']} דמויות, "
        f"{char_ds['stats']['totalRefs']} הפניות שירה."
    )
    if char_ds["stats"]["zeroHits"]:
        print("  ⚠ דמויות ללא הפניות בשירה:", ", ".join(char_ds["stats"]["zeroHits"]))

    print(
        f"✓ מפתח המקומות (places.html): {place_ds['stats']['entries']} מקומות, "
        f"{place_ds['stats']['totalRefs']} הפניות שירה."
    )
    if place_ds["stats"]["zeroHits"]:
        print("  ⚠ מקומות ללא הפניות בשירה:", ", ".join(place_ds["stats"]["zeroHits"]))

    print(
        f"✓ מפתח המונחים (terms.html): {term_ds['stats']['entries']} מונחים, "
        f"{term_ds['stats']['totalRefs']} הפניות לביאורים ולשירה."
    )
    if term_ds["stats"]["zeroHits"]:
        print("  ⚠ מונחים ללא הפניות:", ", ".join(term_ds["stats"]["zeroHits"]))

    if args.discover:
        run_discover(pages, char_ds, place_ds, term_ds)

    return 0


if __name__ == "__main__":
    sys.exit(main())
