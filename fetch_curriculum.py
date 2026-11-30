"""
Fetch the AdDU curriculum once and save it as public/data/curriculum.json for Unitly.

Usage:
    pip install requests
    python fetch_curriculum.py                 # download from AdDU and save
    python fetch_curriculum.py --input raw.json  # use a saved raw file instead (no request)

Output shape (matches src/types/curriculum.ts in the frontend):
    {
      "fetchedAt": "2026-11-29",
      "programs": [
        { "code", "description", "division",
          "years": [ { "year", "semesters": [ { "semester", "subjects": [ { "id", "code", "title", "units" } ] } ] } ] }
      ]
    }

If the download fails, the token in the URL may have changed:
open https://account-uan.addu.edu.ph/current-curriculum, press F12 -> Network -> Fetch/XHR,
reload, find "enrollment-curriculumn-display", and paste its URL into SOURCE_URL below.
"""

import argparse
import json
import sys
from datetime import date
from pathlib import Path

SOURCE_URL = (
    "https://account-uan.addu.edu.ph/api/academic/"
    "==UV0TmE9zsLnylRLdmv4XcgunMKYVTOII==/v1/enrollment-curriculumn-display"
)
OUTPUT_FILE = Path(__file__).resolve().parent / "public" / "data" / "curriculum.json"
MIN_EXPECTED_PROGRAMS = 50  # safety check so a bad response never overwrites good data


def download() -> list:
    """Make ONE request to the AdDU endpoint and return the raw list of programs."""
    import requests

    print("Downloading curriculum...")
    try:
        response = requests.get(
            SOURCE_URL,
            headers={"Accept": "application/json", "User-Agent": "Unitly curriculum snapshot (student project)"},
            timeout=30,
        )
    except requests.RequestException as error:
        sys.exit(f"Request failed: {error}")

    if response.status_code != 200:
        sys.exit(
            f"Got HTTP {response.status_code}. The URL token may have changed.\n"
            "Get the new URL from DevTools -> Network on the curriculum page."
        )

    try:
        return response.json()
    except ValueError:
        sys.exit("The response was not JSON. The URL may have changed.")


def to_number(value, cast=float, default=0):
    """Convert strings like "3.0" or "1" to numbers. Returns default if it can't."""
    try:
        return cast(float(str(value).strip()))
    except (TypeError, ValueError):
        return default


def clean_text(value) -> str:
    return " ".join(str(value or "").split())


def transform(raw: list) -> tuple[dict, list[str]]:
    """Reshape raw API data into program -> year -> semester -> subjects. Returns (data, warnings)."""
    warnings = []
    programs = []

    for raw_program in raw:
        code = clean_text(raw_program.get("code"))
        if raw_program.get("category") and raw_program["category"] != "COLLEGIATE":
            warnings.append(f"{code}: category is {raw_program['category']!r} (kept anyway)")

        years: dict[int, dict[int, list]] = {}
        seen_ids = set()

        for s in raw_program.get("subjects") or []:
            subject_id = clean_text(s.get("ID")) or clean_text(s.get("CODE"))
            if subject_id in seen_ids:
                warnings.append(f"{code}: duplicate subject {s.get('SUBJNO')} (skipped)")
                continue
            seen_ids.add(subject_id)

            year = to_number(s.get("yearlevel"), int)
            semester = to_number(s.get("semester"), int)
            units = to_number(s.get("transcriptLoad"), float)

            if year == 0 or semester == 0:
                warnings.append(f"{code}: {s.get('SUBJNO')} has year={s.get('yearlevel')!r} semester={s.get('semester')!r}")
            if units == 0:
                warnings.append(f"{code}: {s.get('SUBJNO')} has 0 units")

            years.setdefault(year, {}).setdefault(semester, []).append(
                {
                    "id": subject_id,
                    "code": clean_text(s.get("SUBJNO")),
                    "title": clean_text(s.get("DESCRIPTION")),
                    "units": units,
                }
            )

        programs.append(
            {
                "code": code,
                "description": clean_text(raw_program.get("description")),
                "division": clean_text(raw_program.get("division_code")),
                "years": [
                    {
                        "year": y,
                        "semesters": [
                            {"semester": sem, "subjects": subjects}
                            for sem, subjects in sorted(semesters.items())
                        ],
                    }
                    for y, semesters in sorted(years.items())
                ],
            }
        )

    programs.sort(key=lambda p: (p["division"], p["code"]))
    return {"fetchedAt": date.today().isoformat(), "programs": programs}, warnings


def report(raw: list, data: dict, warnings: list[str]) -> None:
    """Print the checks your team wanted to see."""
    all_subjects = [s for p in raw for s in (p.get("subjects") or [])]
    print(f"\nPrograms: {len(data['programs'])}")
    print(f"Subjects: {len(all_subjects)}")
    print(f"Categories: {sorted({str(p.get('category')) for p in raw})}")
    print(f"Divisions: {sorted({str(p.get('division_code')) for p in raw})}")
    print(f"Year levels: {sorted({str(s.get('yearlevel')) for s in all_subjects})}")
    print(f"Semesters: {sorted({str(s.get('semester')) for s in all_subjects})}")

    if warnings:
        print(f"\nWarnings ({len(warnings)}):")
        for w in warnings[:30]:
            print("  -", w)
        if len(warnings) > 30:
            print(f"  ...and {len(warnings) - 30} more")


def main() -> None:
    parser = argparse.ArgumentParser(description="Snapshot the AdDU curriculum for Unitly.")
    parser.add_argument("--input", type=Path, help="Use a saved raw JSON file instead of downloading")
    parser.add_argument("--output", type=Path, default=OUTPUT_FILE, help="Where to save (default: public/data/curriculum.json)")
    args = parser.parse_args()

    raw = json.loads(args.input.read_text(encoding="utf-8")) if args.input else download()

    if not isinstance(raw, list):
        sys.exit("Unexpected data: expected a list of programs.")
    if len(raw) < MIN_EXPECTED_PROGRAMS and not args.input:
        sys.exit(f"Only {len(raw)} programs found; refusing to overwrite {args.output}. Check the data.")

    data, warnings = transform(raw)
    report(raw, data, warnings)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved {args.output} ({args.output.stat().st_size / 1024:.0f} KB)")
    print("Spot-check: AB AIS, Year 1, Semester 1 should start with Educ 1130 (3.0 units).")


if __name__ == "__main__":
    main()
