#!/usr/bin/env python3
"""Turn scrollmapper/bible_databases JSON files into the small per-book files the app loads.

Usage:
  python3 scripts/build_bible_data.py <folder with KJV.json, BSB.json, ...> [ID ...]

With IDs, only those translations are converted; without, every one in TRANSLATIONS.
Source: https://github.com/scrollmapper/bible_databases (formats/json/<ID>.json), whose texts come from
CrossWire SWORD modules. Each translation's licence is in that repo's sources/<ID>/README.md.
Output: public/bibles/<ID>/<BOOK>.json  ->  [[verse1, verse2, ...], [chapter 2 verses], ...]
        public/bibles/<ID>/books.json   ->  {"GEN": 50, "EXO": 40, ...}  (chapter counts; books with no text are left out)
Only translations listed in TRANSLATIONS below are converted. Each must be public domain or under an open licence
that allows publishing (CC0, CC BY, CC BY-SA), checked before it is added, with a line in src/data/translations.ts.
Only the 66 books of the Protestant canon are kept for now; deuterocanonical books are skipped.
"""
import json
import os
import re
import sys

TRANSLATIONS = [
    # English
    "BSB", "KJV", "NHEB", "ASV", "YLT", "BBE", "Webster", "Geneva1599",
    "ACV", "CPDV", "DRC", "Darby", "Rotherham", "UKJV", "Wycliffe", "OEB",
    # Original languages
    "WLC", "StatResGNT",
    # Other languages
    "Alb", "BurJudson", "CebPinadayag", "ChiUn", "ChiUnL", "CroSaric", "CSlElizabeth", "CzeBKR",
    "DaOT1871NT1907", "DutSVV", "Esperanto", "FinPR", "FinBiblia", "FreBDM1744", "FreCrampon", "FreJND",
    "FrePGR", "GerElb1905", "GerMenge", "GerTextbibel", "GreVamvas", "Haitian", "HunKar", "JapBungo",
    "KorRV", "LvGluck8", "Mal1910", "Mg1865", "Norsk", "NorSMB", "PolGdanska", "PorBLivre", "PorNVA",
    "RusSynodal", "SpaRV", "SpaRV1865", "SrKDEkavski", "Swe1917", "SweKarlXII1873", "TagAngBiblia",
    "UkrOgienko", "Viet", "VulgClementine",
]

# Source book name -> our code (USFM-style ids, which most Bible APIs also use).
BOOKS = {
    "Genesis": "GEN", "Exodus": "EXO", "Leviticus": "LEV", "Numbers": "NUM", "Deuteronomy": "DEU",
    "Joshua": "JOS", "Judges": "JDG", "Ruth": "RUT", "I Samuel": "1SA", "II Samuel": "2SA",
    "I Kings": "1KI", "II Kings": "2KI", "I Chronicles": "1CH", "II Chronicles": "2CH", "Ezra": "EZR",
    "Nehemiah": "NEH", "Esther": "EST", "Job": "JOB", "Psalms": "PSA", "Proverbs": "PRO",
    "Ecclesiastes": "ECC", "Song of Solomon": "SNG", "Isaiah": "ISA", "Jeremiah": "JER",
    "Lamentations": "LAM", "Ezekiel": "EZK", "Daniel": "DAN", "Hosea": "HOS", "Joel": "JOL",
    "Amos": "AMO", "Obadiah": "OBA", "Jonah": "JON", "Micah": "MIC", "Nahum": "NAM", "Habakkuk": "HAB",
    "Zephaniah": "ZEP", "Haggai": "HAG", "Zechariah": "ZEC", "Malachi": "MAL",
    "Matthew": "MAT", "Mark": "MRK", "Luke": "LUK", "John": "JHN", "Acts": "ACT", "Romans": "ROM",
    "I Corinthians": "1CO", "II Corinthians": "2CO", "Galatians": "GAL", "Ephesians": "EPH",
    "Philippians": "PHP", "Colossians": "COL", "I Thessalonians": "1TH", "II Thessalonians": "2TH",
    "I Timothy": "1TI", "II Timothy": "2TI", "Titus": "TIT", "Philemon": "PHM", "Hebrews": "HEB",
    "James": "JAS", "I Peter": "1PE", "II Peter": "2PE", "I John": "1JN", "II John": "2JN",
    "III John": "3JN", "Jude": "JUD", "Revelation of John": "REV",
}

# French elision followed by a stray space: "l’ Éternel" -> "l’Éternel".
FRENCH = [(r"\b((?:[lLdDjJnNsScCmMtT]|[Qq]u|[Jj]usqu|[Ll]orsqu|[Pp]uisqu|[Qq]uoiqu)[’'])\s+(?=\w)", r"\1")]

CJK = "\\u2e80-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef"  # CJK characters and full-width punctuation

# Fixes for leftovers of the SWORD markup in some texts.
CLEAN = {
    # Divine names lost their space when tags were removed: "the Spirit ofGod".
    "Darby": [(r"(?<=[A-Za-z,;:.!?\]])(God)", r" \1")],
    # Alternative verse numbers at the start of a verse: "{12:50} Ja ..." / "(30:1) Môi-se ...".
    "FinPR": [(r"\s*\{\d+:\d+\}\s*", " ")],
    "Viet": [(r"^\(\d+:\d+\)\s*", "")],
    # Paragraph and note markers.
    "FreJND": [(r"\*", ""), *FRENCH],
    "FreBDM1744": FRENCH,
    "FreCrampon": FRENCH,
    "FrePGR": FRENCH,
    "SpaRV1865": [(r"¶\s*", "")],
    "StatResGNT": [(r"[¶˚]", "")],
    # Greek words in brackets after "Holy Spirit" etc.: "(o. pneuma)".
    "UKJV": [(r"\s*\(o\.\s[^)]*\)", "")],
    # Footnotes: markers in the text and the notes themselves at the end of the verse.
    "Swe1917": [(r"\s\[\d+\]\s.*$", ""), (r"\[\d+\]", "")],
    # Masoretic counts after the last verse of a book: "... 1533 50 4 4".
    "WLC": [(r"(?<=׃)[\s\d]+$", "")],
    # Spaces between Chinese words (from word-by-word tagging); "a" marks a verse merged into the one before.
    "ChiUn": [(rf"(?<=[{CJK}])\s+(?=[{CJK}])", ""), (r"^a$", "")],
    "ChiUnL": [(rf"(?<=[{CJK}])\s+(?=[{CJK}])", "")],
}


def clean(tid: str, text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    for pattern, repl in CLEAN.get(tid, []):
        text = re.sub(pattern, repl, text)
    return text.strip()


def convert(src: str, tid: str, out_root: str) -> None:
    with open(os.path.join(src, f"{tid}.json"), encoding="utf-8") as fh:
        data = json.load(fh)
    out = os.path.join(out_root, tid)
    os.makedirs(out, exist_ok=True)
    for name in os.listdir(out):  # start clean, so a book that is no longer built does not linger
        os.remove(os.path.join(out, name))
    counts = {}
    skipped = []
    for book in data["books"]:
        code = BOOKS.get(book["name"])
        if not code:
            skipped.append(book["name"])
            continue
        by_number = {}
        for ch in book["chapters"]:
            verses = {v["verse"]: clean(tid, v["text"]) for v in ch["verses"]}
            filled = [n for n, t in verses.items() if t]
            # Index i is verse i+1; a verse missing in the middle becomes "". Empty slots at the end are dropped.
            last = max(filled) if filled else 0
            by_number[ch["chapter"]] = [verses.get(n, "") for n in range(1, last + 1)]
        # A chapter with no text in the middle of a book stays as [] so the numbers after it stay right.
        chapters = [by_number.get(n, []) for n in range(1, max(by_number, default=0) + 1)]
        while chapters and not chapters[-1]:
            chapters.pop()
        if not chapters:
            continue  # this translation does not have the book (for example a New Testament only)
        counts[code] = len(chapters)
        with open(os.path.join(out, f"{code}.json"), "w", encoding="utf-8") as fh:
            json.dump(chapters, fh, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out, "books.json"), "w", encoding="utf-8") as fh:
        json.dump(counts, fh, separators=(",", ":"))
    note = f" (skipped {len(skipped)} books outside the 66)" if skipped else ""
    print(f"{tid}: {len(counts)} books{note}")


def main(src: str, ids: list[str]) -> None:
    out_root = os.path.join(os.path.dirname(__file__), "..", "public", "bibles")
    for tid in ids or TRANSLATIONS:
        if tid not in TRANSLATIONS:
            sys.exit(f"{tid} is not in TRANSLATIONS; check its licence and add it first")
        convert(src, tid, out_root)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2:])
