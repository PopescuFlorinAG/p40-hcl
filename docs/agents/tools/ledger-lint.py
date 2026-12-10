#!/usr/bin/env python3
"""
Ledger linter for docs/agents/ markdown files.
Validates entry IDs, required metadata fields, statuses, and formatting.
Supports --fix to normalize trailing whitespace and ensure final newlines.
"""

import argparse
import os
import re
import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parent.parent

VALID_STATUSES = {
    "DECISIONS.md": {"proposed", "PROPOSAL", "approved", "superseded", "rejected"},
    "PATTERNS.md": {"active", "proposed", "deprecated"},
    "CONTRACTS.md": {"active", "proposed", "deprecated"},
    "OPEN-QUESTIONS.md": {"open", "resolved", "deferred"},
}

PREFIX_MAP = {
    "DECISIONS.md": "D-",
    "PATTERNS.md": "P-",
    "CONTRACTS.md": "C-",
    "OPEN-QUESTIONS.md": "Q-",
}

REQUIRED_FILES = [
    "DECISIONS.md",
    "PATTERNS.md",
    "CONTRACTS.md",
    "OPEN-QUESTIONS.md",
    "ARCHITECTURE.md",
]


def fix_file(path: Path) -> bool:
    text = path.read_text(encoding="utf-8")
    lines = [line.rstrip() for line in text.splitlines()]
    normalized = "\n".join(lines) + "\n"
    if normalized != text:
        path.write_text(normalized, encoding="utf-8")
        return True
    return False


def lint_ledger_file(filename: str, path: Path) -> list[str]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8")
    prefix = PREFIX_MAP[filename]
    valid_statuses = VALID_STATUSES[filename]

    heading_pattern = re.compile(rf"^##\s+({re.escape(prefix)}\d+)\s+·\s+.+$")
    status_pattern = re.compile(r"^-\s+\*\*Status:\*\*\s+(\S+)")

    seen_ids: set[str] = set()
    current_id: str | None = None
    has_status = False

    for lineno, line in enumerate(text.splitlines(), start=1):
        m_head = heading_pattern.match(line)
        if m_head:
            if current_id is not None and not has_status:
                errors.append(f"{filename}: entry {current_id} is missing '- **Status:**'")
            entry_id = m_head.group(1)
            if entry_id in seen_ids:
                errors.append(f"{filename}:{lineno}: duplicate entry ID {entry_id}")
            seen_ids.add(entry_id)
            current_id = entry_id
            has_status = False
            continue

        if line.startswith(f"## {prefix}") and not m_head:
            errors.append(
                f"{filename}:{lineno}: malformed heading '{line}' (expected '## {prefix}NNN · Title')"
            )

        m_status = status_pattern.match(line)
        if m_status and current_id is not None:
            has_status = True
            status_val = m_status.group(1)
            if status_val not in valid_statuses:
                errors.append(
                    f"{filename}:{lineno}: invalid status '{status_val}' for {current_id} "
                    f"(allowed: {sorted(valid_statuses)})"
                )

    if current_id is not None and not has_status:
        errors.append(f"{filename}: entry {current_id} is missing '- **Status:**'")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate docs/agents ledger files.")
    parser.add_argument("--fix", action="store_true", help="Normalize whitespace and newlines.")
    args = parser.parse_args()

    if not AGENTS_DIR.is_dir():
        print(f"ERROR: {AGENTS_DIR} does not exist.", file=sys.stderr)
        return 1

    all_errors: list[str] = []

    for filename in REQUIRED_FILES:
        path = AGENTS_DIR / filename
        if not path.is_file():
            all_errors.append(f"Missing required ledger file: docs/agents/{filename}")
            continue

        if args.fix:
            fix_file(path)

        if filename in PREFIX_MAP:
            all_errors.extend(lint_ledger_file(filename, path))

    if all_errors:
        for err in all_errors:
            print(f"LINT ERROR: {err}", file=sys.stderr)
        return 1

    print("ledger-lint: OK (all docs/agents/ files valid)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
