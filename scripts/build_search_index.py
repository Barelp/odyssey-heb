#!/usr/bin/env python3
"""
build_search_index.py — בונה את בסיס הנתונים והאינדקס המורפולוגי לאתר האודיסאה (odyssey-heb).

שימוש:
    python3 scripts/build_search_index.py

הסקריפט סורק אוטומטית את data/toc.json ואת כל קובצי השירים (book-XX/index.html, book-XX/page-YY.html),
וכן את intro.html ו-about.html, מפענח טקסט שירה, ביאורים ומבואות, ומייצר את קובץ בסיס הנתונים:
    assets/js/search-index.js

ללא תלויות חיצוניות (Python 3 סטנדרטי בלבד).
"""

from __future__ import annotations

import datetime
import gzip
import json
import os
import re
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

ROOT = Path(__file__).resolve().parent.parent
TOC_PATH = ROOT / "data" / "toc.json"
MORPH_DATA_PATH = ROOT / "scripts" / "hebrew_morph_data.json"
OUT_JS_PATH = ROOT / "assets" / "js" / "search-index.js"

# === כללי נרמול ומורפולוגיה (זהים 1:1 ל-assets/js/hebrew-morph.js) ===
NIKKUD_RE = re.compile(r"[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]")
VOWEL_RE = re.compile(r"[\u05B0-\u05BB\u05C7]")
A_VOWEL_RE = re.compile(r"[\u05B7\u05B8]")
FINAL_TRANS = str.maketrans({"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"})
HEBREW_WORD_RE = re.compile(r"^[\u05D0-\u05EA]+$")
TOKEN_RE = re.compile(
    r"(?:[\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05D0-\u05EA]*"
    r"(?:[״׳\"'][\u05D0-\u05EA][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05D0-\u05EA]*)?)"
    r"|(?:[A-Za-z\u0370-\u03FF\u1F00-\u1FFF0-9]+)"
)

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

SHORT_VALID_BASES = {
    "אב", "אח", "אי", "אל", "אמ", "אש", "בא", "בנ", "בת", "גג", "גל", "גנ",
    "דג", "דמ", "הר", "חג", "חד", "חי", "חמ", "יד", "ימ", "כח", "כב", "לב",
    "מת", "נס", "סל", "עד", "עז", "עמ", "עפ", "עצ", "פה", "צד", "קמ", "קל",
    "קר", "רב", "רמ", "רע", "שד", "שמ", "שנ", "שר", "תל", "תמ", "שב", "קם",
    "עף", "שח", "טס", "זז", "רץ", "דן", "גז", "נח",
}

SUFFIX_RULES = [
    ("ותיהמ", 2, True), ("ותיהנ", 2, True), ("ותינו", 2, True), ("ותיכמ", 2, True), ("ותיכנ", 2, True),
    ("ותיו", 2, True), ("ותיה", 2, True), ("ותיכ", 2, True), ("ותי", 2, True),
    ("יהמ", 2, False), ("יהנ", 2, False), ("יכמ", 2, False), ("יכנ", 2, False), ("ינו", 2, False),
    ("יות", 2, False), ("יימ", 2, False), ("תימ", 2, True), ("תיה", 2, True), ("תיו", 2, True), ("תיכ", 2, True),
    ("ימ", 2, False), ("ות", 2, True), ("ית", 2, False), ("יו", 2, False), ("יה", 2, False),
    ("יכ", 2, False), ("נו", 3, False), ("כמ", 3, False), ("כנ", 3, False), ("המ", 3, False),
    ("הנ", 3, False), ("הו", 3, False), ("מו", 3, False),
    ("תי", 3, True), ("תו", 2, True), ("תה", 2, True), ("תכ", 2, True), ("תמ", 2, True), ("תנ", 2, True),
    ("ה", 3, False), ("ת", 3, True), ("ו", 3, False), ("י", 3, False), ("כ", 3, False), ("מ", 3, False), ("נ", 3, False),
]

GREEK_LETTERS = [
    "", "α", "β", "γ", "δ", "ε", "ζ", "η", "θ", "ι", "κ", "λ", "μ",
    "ν", "ξ", "ο", "π", "ρ", "σ", "τ", "υ", "φ", "χ", "ψ", "ω",
]
HEB_ORDINALS = [
    "", "א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ז׳", "ח׳", "ט׳", "י׳", "י״א", "י״ב",
    "י״ג", "י״ד", "ט״ו", "ט״ז", "י״ז", "י״ח", "י״ט", "כ׳", "כ״א", "כ״ב", "כ״ג", "כ״ד",
]


def strip_nikkud(s: str) -> str:
    return NIKKUD_RE.sub("", s)


def normalize_finals(s: str) -> str:
    return s.translate(FINAL_TRANS)


def collapse_matres(s: str) -> str:
    s = re.sub(r"וו+", "ו", s)
    s = re.sub(r"יי+", "י", s)
    return s


def normalize_token(raw: str) -> str:
    if not raw:
        return ""
    stripped = strip_nikkud(raw).replace("״", "").replace("׳", "").replace('"', "").replace("'", "").strip()
    if not stripped:
        return ""
    if HEBREW_WORD_RE.match(stripped):
        return normalize_finals(stripped)
    return stripped.lower()


def parse_pointed_units(raw: str) -> List[List[str]]:
    units: List[List[str]] = []
    for ch in raw:
        code = ord(ch)
        if 0x05D0 <= code <= 0x05EA:
            units.append([ch.translate(FINAL_TRANS), ""])
        elif units and (
            0x0591 <= code <= 0x05BD
            or code in (0x05BF, 0x05C1, 0x05C2, 0x05C4, 0x05C5, 0x05C7)
        ):
            units[-1][1] += ch
    return units


def is_silent_aleph_unit(units: List[List[str]], i: int) -> bool:
    if i <= 0 or i >= len(units) - 1 or units[i][0] != "א":
        return False
    marks = units[i][1]
    if not VOWEL_RE.search(marks):
        nch, nmarks = units[i + 1]
        if nch == "ו" and ("\u05B9" in nmarks or "\u05BC" in nmarks):
            return False
        return bool(A_VOWEL_RE.search(units[i - 1][1]))
    if (
        i >= 2
        and units[i - 1][0] == "י"
        and not VOWEL_RE.search(units[i - 1][1])
        and "\u05B5" in units[i - 2][1]
        and "\u05B8" in marks
    ):
        return True
    return False


def strip_unpointed_aleph(word: str) -> str:
    if not word or len(word) < 4 or "א" not in word[1:-1]:
        return ""
    out: List[str] = [word[0]]
    changed = False
    for i in range(1, len(word)):
        ch = word[i]
        if ch == "א" and i < len(word) - 1:
            if word[:i] in PROCLITIC_SET:
                out.append(ch)
                continue
            if i == len(word) - 2 and word[i + 1] == "ה" and word[i - 1] != "י":
                out.append(ch)
                continue
            changed = True
            continue
        out.append(ch)
    res = "".join(out)
    return res if changed and len(res) >= 4 else ""


def get_skeleton(norm_word: str) -> str:
    if not norm_word or not HEBREW_WORD_RE.match(norm_word):
        return ""
    col = collapse_matres(norm_word)
    if len(col) < 3:
        return ""
    skel = col[0] + col[1:].replace("ו", "").replace("י", "")
    return skel if len(skel) >= 3 else ""


def expand_nikkud_variants(raw: str) -> List[str]:
    if not raw or not NIKKUD_RE.search(raw):
        return []
    units = parse_pointed_units(raw)
    if len(units) < 2:
        return []

    vav_parts: List[str] = []
    vav_yod_parts: List[str] = []
    no_aleph_parts: List[str] = []
    vav_no_aleph_parts: List[str] = []
    vav_yod_no_aleph_parts: List[str] = []
    has_silent_aleph = False

    for i, (ch, marks) in enumerate(units):
        next_ch = units[i + 1][0] if i + 1 < len(units) else ""
        next_marks = units[i + 1][1] if i + 1 < len(units) else ""
        silent_a = is_silent_aleph_unit(units, i)
        if silent_a:
            has_silent_aleph = True

        vav_parts.append(ch)
        vav_yod_parts.append(ch)
        if not silent_a:
            no_aleph_parts.append(ch)
            vav_no_aleph_parts.append(ch)
            vav_yod_no_aleph_parts.append(ch)

        has_kubbutz = "\u05BB" in marks
        has_hataf_qamatz = "\u05B3" in marks
        has_holam = "\u05B9" in marks
        has_hiriq = "\u05B4" in marks

        is_lo = ch == "ל" and next_ch == "א"
        add_vav = (has_kubbutz or has_hataf_qamatz or (has_holam and ch != "ו" and not is_lo)) and next_ch != "ו"
        if add_vav:
            vav_parts.append("ו")
            vav_yod_parts.append("ו")
            vav_no_aleph_parts.append("ו")
            vav_yod_no_aleph_parts.append("ו")

        next_has_shva = "\u05B0" in next_marks
        add_yod = has_hiriq and i < len(units) - 1 and next_ch != "י" and not next_has_shva
        if add_yod:
            vav_yod_parts.append("י")
            vav_yod_no_aleph_parts.append("י")

    base_norm = normalize_finals(strip_nikkud(raw).replace("״", "").replace("׳", "").replace('"', "").replace("'", ""))
    out: List[str] = []

    def push_unique(cand: str, min_len: int) -> None:
        if cand and len(cand) >= min_len and cand != base_norm and cand not in out:
            out.append(cand)

    push_unique("".join(vav_parts), 2)
    push_unique("".join(vav_yod_parts), 2)
    if has_silent_aleph:
        push_unique("".join(no_aleph_parts), 4)
        push_unique("".join(vav_no_aleph_parts), 4)
        push_unique("".join(vav_yod_no_aleph_parts), 4)
    return out


class MorphAnalyzer:
    def __init__(self, morph_data: dict):
        self.word_to_groups: Dict[str, List[str]] = defaultdict(list)
        self.compact_groups: List[List[str]] = []
        self.stopwords: List[str] = morph_data.get("stopwords", [])

        all_groups = list(morph_data.get("transliterations", [])) + list(morph_data.get("lemmaGroups", []))
        for idx, grp in enumerate(all_groups):
            cleaned_grp: List[str] = []
            gid = f"~G{idx}"
            for w in grp:
                nw = normalize_token(w)
                if not nw:
                    continue
                if nw not in cleaned_grp:
                    cleaned_grp.append(nw)
                for form in (nw, collapse_matres(nw)):
                    if gid not in self.word_to_groups[form]:
                        self.word_to_groups[form].append(gid)
            self.compact_groups.append(cleaned_grp)

    def _add_group_keys(self, word: str, target: Set[str]) -> None:
        for form in (word, collapse_matres(word)):
            for gid in self.word_to_groups.get(form, ()):
                target.add(gid)

    @staticmethod
    def _generate_stems(word: str) -> Tuple[Set[str], Set[str]]:
        """
        מחזיר (morph_stems, core_for_skeleton):
        מפריד בין פירוק תחיליות מש״ה וכל״ב לבין פירוק סיומות נטייה ושייכות,
        כדי למנוע ריבוי מפתחות סינתטיים (תחילית+גזע חתוך) ולשפר דיוק וגודל אינדקס.
        """
        stems: Set[str] = {word}
        core: Set[str] = {word}
        col = collapse_matres(word)
        if col != word:
            stems.add(col)
            core.add(col)

        # 1. תחיליות מש״ה וכל״ב — מאתרים את המועמדים הנקיים ביותר (ללא תחיליות)
        prefix_bases: List[str] = []
        for pref in PROCLITIC_PREFIXES:
            if len(word) > len(pref) and word.startswith(pref):
                rest = word[len(pref):]
                if len(rest) >= 3 or (len(rest) == 2 and rest in SHORT_VALID_BASES):
                    stems.add(rest)
                    cr = collapse_matres(rest)
                    if cr != rest:
                        stems.add(cr)
                    prefix_bases.append(rest)
                    # שמירת עד 2 הפירוקים העמוקים ביותר (למשל ובהיכל -> היכל, יכל)
                    if len(prefix_bases) >= 2:
                        break

        # בסיסים לפירוק סיומות: המילה עצמה + הפירוק העמוק ביותר של תחיליות
        suffix_targets = [word] + prefix_bases
        for cand in prefix_bases:
            core.add(cand)

        for cand in suffix_targets:
            matched_suf = 0
            for suf, min_len, try_fem in SUFFIX_RULES:
                if len(cand) - len(suf) >= min_len and cand.endswith(suf):
                    base = cand[:-len(suf)]
                    if len(base) >= 3 or (len(base) == 2 and base in SHORT_VALID_BASES):
                        stems.add(base)
                        core.add(base)
                        cb = collapse_matres(base)
                        if cb != base:
                            stems.add(cb)
                    if try_fem and len(base) >= 2 and not base.endswith("ה"):
                        fem = base + "ה"
                        stems.add(fem)
                        core.add(fem)
                        cf = collapse_matres(fem)
                        if cf != fem:
                            stems.add(cf)
                    matched_suf += 1
                    # אחרי שתי התאמות הסיומת הארוכות ביותר (למשל -ותיו ואז -יו) עוצרים
                    if matched_suf >= 2:
                        break

        return stems, core

    def analyze_token(self, raw: str) -> Tuple[str, Set[str], Set[str]]:
        exact = normalize_token(raw)
        morphs: Set[str] = set()
        skeletons: Set[str] = set()
        if not exact:
            return "", morphs, skeletons

        if not HEBREW_WORD_RE.match(exact):
            morphs.add(exact)
            return exact, morphs, skeletons

        base_forms = [exact] + expand_nikkud_variants(raw)
        if not NIKKUD_RE.search(raw):
            no_a = strip_unpointed_aleph(exact)
            if no_a and no_a not in base_forms:
                base_forms.append(no_a)
        for bf in base_forms:
            stems, core = self._generate_stems(bf)
            for st in stems:
                morphs.add(st)
                self._add_group_keys(st, morphs)
            for c in core:
                sk = get_skeleton(c)
                if sk:
                    skeletons.add(sk)

        morphs.discard(exact)
        return exact, morphs, skeletons


def clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


# === מפענח עמודי קריאה (שירים 1–2 ו-3–24) ===
class ReadingPageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.skip = 0
        self.title = ""
        self._in_title = False
        self._h2_title = ""
        self._in_h2 = False
        self._in_poem_area = 0

        self.speakers_seen: List[str] = []
        self.current_speaker: str = ""
        self._in_speaker = False
        self._speaker_buf: List[str] = []

        self.lines: List[Tuple[str, str, str]] = []  # (line_num, speaker, text)
        self._in_verse_line = False
        self._verse_depth = 0
        self._in_line_num = False
        self._in_line_text = False
        self._line_text_depth = 0
        self._line_num_buf: List[str] = []
        self._line_text_buf: List[str] = []

        self.notes: List[Tuple[str, str, str, str]] = []  # (note_id, tag, title, body)
        self._in_note_card = False
        self._note_depth = 0
        self._note_id = ""
        self._in_note_tag = False
        self._in_note_title = False
        self._in_note_body = False
        self._note_tag_buf: List[str] = []
        self._note_title_buf: List[str] = []
        self._note_body_parts: List[str] = []
        self._note_p_buf: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag in ("script", "style"):
            self.skip += 1
            return
        if self.skip:
            return

        d = dict(attrs)
        cls = set((d.get("class") or "").split())

        if tag == "title":
            self._in_title = True
        if tag == "h2" and not self._h2_title and not self._in_note_card:
            self._in_h2 = True

        if "poem-page" in cls or "poem-card" in cls:
            self._in_poem_area += 1

        if "speaker-label" in cls:
            self._in_speaker = True
            self._speaker_buf = []

        if "verse-line" in cls:
            self._in_verse_line = True
            self._verse_depth = 1
            self._line_num_buf = []
            self._line_text_buf = []
            return
        elif self._in_verse_line:
            self._verse_depth += 1
            if "line-num" in cls:
                self._in_line_num = True
            elif "line-text" in cls:
                self._in_line_text = True
                self._line_text_depth = 1
            elif self._in_line_text:
                self._line_text_depth += 1
            return

        if "note-card" in cls:
            self._in_note_card = True
            self._note_depth = 1
            self._note_id = d.get("id") or ""
            self._note_tag_buf = []
            self._note_title_buf = []
            self._note_body_parts = []
            return
        elif self._in_note_card:
            self._note_depth += 1
            if "note-tag" in cls:
                self._in_note_tag = True
            elif tag in ("h3", "h4") or "note-title" in cls:
                self._in_note_title = True
            elif tag == "p" or "note-body" in cls:
                self._in_note_body = True
                self._note_p_buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style") and self.skip:
            self.skip -= 1
            return
        if self.skip:
            return

        if tag == "title":
            self._in_title = False
        if tag == "h2" and self._in_h2:
            self._in_h2 = False

        if self._in_speaker and tag in ("span", "div", "p", "h3", "h4"):
            self._in_speaker = False
            sp = clean_ws("".join(self._speaker_buf)).rstrip(":")
            if sp:
                self.current_speaker = sp

        if self._in_verse_line:
            if self._in_line_num and tag == "span":
                self._in_line_num = False
            if self._in_line_text:
                self._line_text_depth -= 1
                if self._line_text_depth <= 0:
                    self._in_line_text = False
            self._verse_depth -= 1
            if self._verse_depth <= 0:
                self._in_verse_line = False
                lnum = clean_ws("".join(self._line_num_buf))
                ltxt = clean_ws("".join(self._line_text_buf))
                if ltxt:
                    self.lines.append((lnum, self.current_speaker, ltxt))
            return

        if self._in_note_card:
            if self._in_note_tag and tag in ("span", "div"):
                self._in_note_tag = False
            elif self._in_note_title and tag in ("h3", "h4", "div", "span"):
                self._in_note_title = False
            elif self._in_note_body and tag == "p":
                self._in_note_body = False
                ptxt = clean_ws("".join(self._note_p_buf))
                if ptxt:
                    self._note_body_parts.append(ptxt)
            self._note_depth -= 1
            if self._note_depth <= 0:
                self._in_note_card = False
                ntag = clean_ws("".join(self._note_tag_buf))
                ntitle = clean_ws("".join(self._note_title_buf))
                nbody = clean_ws(" ".join(self._note_body_parts))
                if ntitle or nbody:
                    self.notes.append((self._note_id, ntag, ntitle, nbody))

    def handle_data(self, data: str) -> None:
        if self.skip:
            return
        if self._in_title:
            self.title += data
        if self._in_h2:
            self._h2_title += data
        if self._in_speaker:
            self._speaker_buf.append(data)
        if self._in_line_num:
            self._line_num_buf.append(data)
        elif self._in_line_text:
            self._line_text_buf.append(data)
        if self._in_note_card:
            if self._in_note_tag:
                self._note_tag_buf.append(data)
            elif self._in_note_title:
                self._note_title_buf.append(data)
            elif self._in_note_body:
                self._note_p_buf.append(data)


# === מפענח דפי מבוא ואודות (intro.html, about.html, book-XX/index.html) ===
class ProsePageParser(HTMLParser):
    SKIP_CLASSES = {"chapter-nav", "nav-btn", "diagram-stage", "page-grid", "pages-grid", "page-cards", "hero-cta-row", "footer-note"}

    def __init__(self) -> None:
        super().__init__()
        self.skip_tag_depth = 0
        self.skip_block_depth = 0
        self.in_main = False
        self.has_main = False
        self.page_title = ""
        self._in_title = False
        self._in_h1 = False
        self._h1_buf: List[str] = []

        self.current_heading = ""
        self._in_heading = False
        self._heading_buf: List[str] = []

        self._in_para = False
        self._para_tag = ""
        self._para_buf: List[str] = []
        self.sections: List[Tuple[str, str]] = []  # (heading, text)

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag in ("script", "style", "nav", "footer", "svg"):
            self.skip_tag_depth += 1
            return
        if self.skip_tag_depth:
            return

        d = dict(attrs)
        cls = set((d.get("class") or "").split())

        if tag == "title":
            self._in_title = True
        if tag == "h1":
            self._in_h1 = True
            self._h1_buf = []

        if self.skip_block_depth:
            self.skip_block_depth += 1
            return

        if cls & self.SKIP_CLASSES:
            self.skip_block_depth = 1
            return

        if tag == "main":
            self.in_main = True
            self.has_main = True
            return

        if tag in ("h2", "h3", "h4"):
            self._in_heading = True
            self._heading_buf = []
        elif tag in ("p", "li") and not self._in_para:
            # מדלגים על שורות ניווט/מטה קצרות מאוד בבאנר
            if "banner-pill" in cls or "reading-banner-meta" in cls:
                return
            self._in_para = True
            self._para_tag = tag
            self._para_buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "nav", "footer", "svg") and self.skip_tag_depth:
            self.skip_tag_depth -= 1
            return
        if self.skip_tag_depth:
            return

        if tag == "title":
            self._in_title = False
        if tag == "h1" and self._in_h1:
            self._in_h1 = False
            h1 = clean_ws("".join(self._h1_buf))
            if h1 and not self.current_heading:
                self.current_heading = h1

        if self.skip_block_depth:
            self.skip_block_depth -= 1
            return

        if tag == "main":
            self.in_main = False
            return

        if tag in ("h2", "h3", "h4") and self._in_heading:
            self._in_heading = False
            h = clean_ws("".join(self._heading_buf))
            if h:
                self.current_heading = h
        elif self._in_para and tag == self._para_tag:
            self._in_para = False
            txt = clean_ws("".join(self._para_buf))
            # מאנדקסים פסקאות תוכן ממשיות בלבד (לפחות 20 תווים / 4 מילים)
            if len(txt) >= 24 and len(txt.split()) >= 4:
                self.sections.append((self.current_heading, txt))

    def handle_data(self, data: str) -> None:
        if self.skip_tag_depth or self.skip_block_depth:
            return
        if self._in_title:
            self.page_title += data
        if self._in_h1:
            self._h1_buf.append(data)
        if self._in_heading:
            self._heading_buf.append(data)
        if self._in_para:
            self._para_buf.append(data)


def delta_encode(sorted_ids: List[int]) -> List[int]:
    if not sorted_ids:
        return []
    out = [sorted_ids[0]]
    for i in range(1, len(sorted_ids)):
        out.append(sorted_ids[i] - sorted_ids[i - 1])
    return out


def discover_sources() -> Tuple[List[dict], List[Tuple[str, int, int, str, str]]]:
    """
    מגלה את כל השירים והעמודים מתוך data/toc.json + סריקה אוטומטית של תיקיות book-XX
    כך שהוספת שירים או עמודים חדשים בעתיד תתעדכן מיד בהרצה אחת של הסקריפט.

    מחזיר:
      books_meta: רשימת שירים מסודרת
      source_files: רשימת (rel_path, book_num, page_num, title_hint, kind['reading'|'prose'])
    """
    toc_books: Dict[int, dict] = {}
    if TOC_PATH.exists():
        toc = json.loads(TOC_PATH.read_text(encoding="utf-8"))
        for b in toc.get("books", []):
            toc_books[int(b["num"])] = b

    # גילוי אוטומטי של תיקיות book-XX נוספות אם נוספו מעבר ל-toc.json
    for d in sorted(ROOT.glob("book-[0-9][0-9]")):
        if not d.is_dir():
            continue
        m = re.match(r"book-(\d+)$", d.name)
        if not m:
            continue
        bnum = int(m.group(1))
        if bnum not in toc_books:
            greek = GREEK_LETTERS[bnum] if bnum < len(GREEK_LETTERS) else str(bnum)
            toc_books[bnum] = {
                "num": bnum,
                "slug": d.name,
                "title": f"שיר {bnum} ({greek})",
                "intro": f"{d.name}/index.html",
                "pages": [],
            }
        # גילוי עמודי page-YY.html שקיימים בתיקייה אך טרם נוספו ל-toc.json
        existing_paths = {p["path"] for p in toc_books[bnum].get("pages", [])}
        for pf in sorted(d.glob("page-*.html")):
            rel = f"{d.name}/{pf.name}"
            if rel not in existing_paths:
                pm = re.match(r"page-(\d+)\.html$", pf.name)
                pnum = int(pm.group(1)) if pm else 0
                toc_books[bnum].setdefault("pages", []).append(
                    {"num": pnum, "title": f"עמוד {pnum}", "path": rel}
                )

    books_meta: List[dict] = []
    source_files: List[Tuple[str, int, int, str, str]] = []

    # מבוא כללי, אודות ונספחים (book_num = 0)
    if (ROOT / "intro.html").exists():
        source_files.append(("intro.html", 0, 0, "מבוא כללי לאודיסאה", "prose"))
    if (ROOT / "about.html").exists():
        source_files.append(("about.html", 0, 0, "אודות המהדורה והתרגום", "prose"))
    if (ROOT / "iliad.html").exists():
        source_files.append(("iliad.html", 0, 0, "נספח: האיליאדה — האפוס המקביל", "prose"))

    for bnum in sorted(toc_books.keys()):
        b = toc_books[bnum]
        greek = GREEK_LETTERS[bnum] if bnum < len(GREEK_LETTERS) else str(bnum)
        heb = HEB_ORDINALS[bnum] if bnum < len(HEB_ORDINALS) else str(bnum)
        books_meta.append(
            {
                "num": bnum,
                "slug": b["slug"],
                "title": b["title"],
                "short": f"שיר {heb} ({greek})",
            }
        )

        intro_rel = b.get("intro") or f"{b['slug']}/index.html"
        if (ROOT / intro_rel).exists():
            source_files.append((intro_rel, bnum, 0, f"{b['title']} — מבוא", "prose"))

        pages_sorted = sorted(b.get("pages", []), key=lambda x: int(x.get("num", 0)))
        for pg in pages_sorted:
            rel = pg["path"]
            if (ROOT / rel).exists():
                source_files.append((rel, bnum, int(pg.get("num", 0)), pg.get("title", ""), "reading"))

    return books_meta, source_files


def build() -> None:
    morph_data = json.loads(MORPH_DATA_PATH.read_text(encoding="utf-8"))
    analyzer = MorphAnalyzer(morph_data)
    books_meta, source_files = discover_sources()

    pages: List[list] = []
    units: List[list] = []
    unit_lens: List[int] = []
    speakers: List[str] = []
    speaker_to_idx: Dict[str, int] = {}

    inv_exact: Dict[str, List[int]] = defaultdict(list)
    inv_morph: Dict[str, List[int]] = defaultdict(list)
    inv_skel: Dict[str, List[int]] = defaultdict(list)

    type_counts = {0: 0, 1: 0, 2: 0}
    type_len_sums = {0: 0, 1: 0, 2: 0}

    def get_speaker_idx(sp: str) -> int:
        if not sp:
            return -1
        if sp not in speaker_to_idx:
            speaker_to_idx[sp] = len(speakers)
            speakers.append(sp)
        return speaker_to_idx[sp]

    def index_unit_text(unit_id: int, unit_type: int, texts: List[str]) -> None:
        seen_e: Set[str] = set()
        seen_m: Set[str] = set()
        seen_s: Set[str] = set()
        tok_count = 0

        for txt in texts:
            if not txt:
                continue
            for m in TOKEN_RE.finditer(txt):
                raw = m.group(0)
                exact, morphs, skels = analyzer.analyze_token(raw)
                if not exact:
                    continue
                tok_count += 1
                seen_e.add(exact)
                seen_m.update(morphs)
                seen_s.update(skels)

        # מפתחות מורפולוגיים שלא זהים למפתח exact שכבר הוסף ליחידה
        for k in seen_e:
            inv_exact[k].append(unit_id)
        for k in seen_m:
            if k not in seen_e:
                inv_morph[k].append(unit_id)
        for k in seen_s:
            if k not in seen_e and k not in seen_m:
                inv_skel[k].append(unit_id)

        unit_lens.append(tok_count)
        type_counts[unit_type] += 1
        type_len_sums[unit_type] += tok_count

    for rel_path, book_num, page_num, title_hint, kind in source_files:
        html = (ROOT / rel_path).read_text(encoding="utf-8")
        page_id = len(pages)

        if kind == "reading":
            parser = ReadingPageParser()
            parser.feed(html)
            page_title = title_hint or clean_ws(parser._h2_title) or clean_ws(parser.title)
            pages.append([rel_path, book_num, page_num, page_title])

            # 1. אינדוקס שורות שירה (type = 0)
            for lnum, speaker, ltext in parser.lines:
                sp_idx = get_speaker_idx(speaker)
                uid = len(units)
                units.append([page_id, 0, lnum, sp_idx, ltext])
                # מאנדקסים גם את השורה וגם את כותרת הדובר כדי שחיפוש על דובר/נושא יצליח
                index_unit_text(uid, 0, [ltext])

            # 2. אינדוקס כרטיסיות ביאור (type = 1)
            for note_id, ntag, ntitle, nbody in parser.notes:
                uid = len(units)
                units.append([page_id, 1, note_id, ntag, ntitle, nbody])
                index_unit_text(uid, 1, [ntitle, nbody, ntag])

        else:
            parser = ProsePageParser()
            parser.feed(html)
            page_title = title_hint or clean_ws(parser.page_title)
            pages.append([rel_path, book_num, page_num, page_title])

            # איחוד פסקאות קצרות סמוכות תחת אותה כותרת כדי לצמצם פיצול יתר
            merged: List[Tuple[str, str]] = []
            for heading, para in parser.sections:
                if merged and merged[-1][0] == heading and len(merged[-1][1]) < 240:
                    merged[-1] = (heading, merged[-1][1] + " " + para)
                else:
                    merged.append((heading, para))

            for sec_idx, (heading, text) in enumerate(merged):
                uid = len(units)
                units.append([page_id, 2, sec_idx, heading, text])
                index_unit_text(uid, 2, [heading, text])

    # דחיסת רשימות מזהים (delta encoding)
    inv_e_enc = {k: delta_encode(v) for k, v in inv_exact.items()}
    inv_m_enc = {k: delta_encode(v) for k, v in inv_morph.items()}
    inv_s_enc = {k: delta_encode(v) for k, v in inv_skel.items()}

    avg_len = {
        str(t): round(type_len_sums[t] / max(1, type_counts[t]), 2)
        for t in (0, 1, 2)
    }

    db = {
        "v": 1,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "stats": {
            "books": len(books_meta),
            "pages": len(pages),
            "units": len(units),
            "poemLines": type_counts[0],
            "notes": type_counts[1],
            "intros": type_counts[2],
            "exactKeys": len(inv_e_enc),
            "morphKeys": len(inv_m_enc),
            "skelKeys": len(inv_s_enc),
        },
        "books": books_meta,
        "pages": pages,
        "speakers": speakers,
        "units": units,
        "avgLen": avg_len,
        "unitLens": unit_lens,
        "morph": {
            "sw": analyzer.stopwords,
            "g": analyzer.compact_groups,
        },
        "inv": {
            "e": inv_e_enc,
            "m": inv_m_enc,
            "s": inv_s_enc,
        },
    }

    payload = (
        "/* קובץ שנוצר אוטומטית ע״י scripts/build_search_index.py — אין לערוך ידנית */\n"
        "window.__ODY_SEARCH_DB__="
        + json.dumps(db, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    OUT_JS_PATH.write_text(payload, encoding="utf-8")

    raw_bytes = len(payload.encode("utf-8"))
    gz_bytes = len(gzip.compress(payload.encode("utf-8"), compresslevel=9))
    print(f"Search DB built successfully -> {OUT_JS_PATH.relative_to(ROOT)}")
    print(
        f"  Books: {db['stats']['books']} | Pages: {db['stats']['pages']} | "
        f"Units: {db['stats']['units']} (Poem lines: {db['stats']['poemLines']}, "
        f"Notes: {db['stats']['notes']}, Intros: {db['stats']['intros']})"
    )
    print(
        f"  Index keys: exact={db['stats']['exactKeys']:,}, "
        f"morph={db['stats']['morphKeys']:,}, skel={db['stats']['skelKeys']:,}"
    )
    print(f"  File size: {raw_bytes / 1024:.1f} KB raw | {gz_bytes / 1024:.1f} KB gzipped")


if __name__ == "__main__":
    build()
