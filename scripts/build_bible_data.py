#!/usr/bin/env python3
"""Turn scrollmapper/bible_databases JSON files into the small per-book files the app loads.

Usage:
  python3 scripts/build_bible_data.py <folder with KJV.json, BSB.json, ...>

Source: https://github.com/scrollmapper/bible_databases (formats/json/<ID>.json).
Output: public/bibles/<ID>/<BOOK>.json  ->  [[verse1, verse2, ...], [chapter 2 verses], ...]
        public/bibles/<ID>/books.json   ->  {"GEN": 50, "EXO": 40, ...}  (chapter counts)
Only translations listed in TRANSLATIONS below are converted; each one must be public domain
(see README "Translations and licences") before it is added.
"""
import json
import os
import sys

TRANSLATIONS = ["BSB", "KJV", "NHEB", "ASV", "YLT", "BBE", "Webster", "Geneva1599", "SpaRV", "FreBBB", "GerElb1905"]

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


def main(src: str) -> None:
    out_root = os.path.join(os.path.dirname(__file__), "..", "public", "bibles")
    for tid in TRANSLATIONS:
        with open(os.path.join(src, f"{tid}.json"), encoding="utf-8") as fh:
            data = json.load(fh)
        out = os.path.join(out_root, tid)
        os.makedirs(out, exist_ok=True)
        counts = {}
        for book in data["books"]:
            code = BOOKS.get(book["name"])
            if not code:
                print(f"{tid}: skipping {book['name']}")
                continue
            chapters = []
            for ch in sorted(book["chapters"], key=lambda c: c["chapter"]):
                # Keep verse numbers dense: index i is verse i+1; a missing verse becomes "".
                verses = {v["verse"]: v["text"].strip() for v in ch["verses"]}
                last = max(verses) if verses else 0
                chapters.append([verses.get(n, "") for n in range(1, last + 1)])
            counts[code] = len(chapters)
            with open(os.path.join(out, f"{code}.json"), "w", encoding="utf-8") as fh:
                json.dump(chapters, fh, ensure_ascii=False, separators=(",", ":"))
        with open(os.path.join(out, "books.json"), "w", encoding="utf-8") as fh:
            json.dump(counts, fh, separators=(",", ":"))
        print(f"{tid}: {len(counts)} books")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
