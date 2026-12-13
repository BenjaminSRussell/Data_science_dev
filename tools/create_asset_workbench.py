"""Build _ASSET_WORKBENCH/<Category>/ from the asset manifest.

Run from the repo root. Each `## N. Category (` header becomes a folder; each
table row `| Preview | Name | Path | Status | ...` copies its source file there
(EXISTS/PENDING) or the TODO placeholder (MISSING, or a source that is not on
disk). Paths in the manifest are repo-root relative.
"""
import os
import re
import shutil
from collections import Counter

# Config
MANIFEST_PATH = '_ASSET_WORKBENCH/ASSET_MANIFEST.md'
WORKBENCH_DIR = '_ASSET_WORKBENCH'
TODO_PLACEHOLDER_SOURCE = 'downloaded_assets/ui/elements/generated_low_poly_star_0279.png'  # the star stands for "TODO"

HEADER_RE = re.compile(r'^## \d+\. (.+) \(')
PATH_RE = re.compile(r'`([^`]+)`')


def sanitize_filename(filename):
    """Sanitize a name into a safe, predictable file-name stem.

    Lowercased; anything other than letters, digits, '.' and '_' becomes '_';
    runs of separators collapse to one '_'; leading/trailing '_' and '.' are
    stripped so the result can't be a hidden dotfile or a '..' component.
    Empty or all-punctuation input falls back to 'unnamed'. (#544)
    """
    text = "".join(ch if (ch.isalnum() and ch.isascii()) or ch in ('.', '_') else '_' for ch in str(filename or '').lower())
    text = re.sub(r'_+', '_', text)
    text = re.sub(r'\.{2,}', '.', text)
    text = text.strip('._')
    return text or 'unnamed'


def _parse_rows(lines):
    """Yield (category, name, source_path or None, status) for each table row."""
    category = "Uncategorized"
    for line in lines:
        line = line.strip()
        header = HEADER_RE.match(line)
        if header:
            category = header.group(1).replace(' ', '_')
            yield category, None, None, None
            continue
        if not line.startswith('|') or '---' in line or 'Preview' in line:
            continue
        # | Preview | Name | Path | Status | ...  -> parts[0] is the empty cell before the first '|'
        parts = [p.strip() for p in line.split('|')]
        if len(parts) < 5:
            continue
        name = parts[2].replace('**', '')
        path_match = PATH_RE.search(parts[3])
        yield category, name, (path_match.group(1) if path_match else None), parts[4]


def parse_manifest_and_create_workbench():
    os.makedirs(WORKBENCH_DIR, exist_ok=True)

    print(f"Parsing {MANIFEST_PATH}...")
    with open(MANIFEST_PATH, 'r', encoding='utf-8') as f:
        rows = list(_parse_rows(f.readlines()))

    if not os.path.exists(TODO_PLACEHOLDER_SOURCE):
        print(f"Warning: TODO source {TODO_PLACEHOLDER_SOURCE} not found. Creating a blank one.")
        os.makedirs(os.path.dirname(TODO_PLACEHOLDER_SOURCE) or '.', exist_ok=True)
        with open(TODO_PLACEHOLDER_SOURCE, 'wb') as f:
            f.write(b'')

    # #541: several rows may reuse one source (a stand-in portrait). Naming the
    # copy after the source alone made those rows overwrite each other, so a
    # shared source is prefixed with the row's own name; unique sources keep
    # their file name.
    shared = Counter((c, s) for c, n, s, _ in rows if n is not None and s)

    for category, name, source_path, status in rows:
        category_dir = os.path.join(WORKBENCH_DIR, category)
        if name is None:
            print(f"Processing Category: {category}")
            os.makedirs(category_dir, exist_ok=True)
            continue
        os.makedirs(category_dir, exist_ok=True)

        if source_path:
            filename = os.path.basename(source_path)
            if shared[(category, source_path)] > 1:
                filename = f"{sanitize_filename(name)}_{filename}"
        else:
            filename = f"{sanitize_filename(name)}.png"
        dest_path = os.path.join(category_dir, filename)

        if "EXISTS" in status or "PENDING" in status:
            real_source = source_path.lstrip('/') if source_path else None
            if real_source and os.path.exists(real_source):
                shutil.copy2(real_source, dest_path)
            else:
                print(f"MISSING FILE FOR EXISTING ENTRY: {source_path}")
                shutil.copy2(TODO_PLACEHOLDER_SOURCE, dest_path)
        elif "MISSING" in status:
            shutil.copy2(TODO_PLACEHOLDER_SOURCE, dest_path)

    print(f"\nSuccess! Asset Workbench created at {WORKBENCH_DIR}")


if __name__ == "__main__":
    parse_manifest_and_create_workbench()
