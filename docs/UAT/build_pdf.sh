#!/usr/bin/env bash
# Render AIDriver_UAT.html and AIDriver_Code_UAT.html to PDF with headless Chrome/Chromium.
# Usage: ./docs/UAT/build_pdf.sh   (set CHROME=/path/to/chrome to choose a browser)
set -euo pipefail
cd "$(dirname "$0")"

chrome="${CHROME:-}"
if [ -z "$chrome" ]; then
    for candidate in google-chrome chromium chromium-browser \
        ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome; do
        if command -v "$candidate" >/dev/null 2>&1 || [ -x "$candidate" ]; then
            chrome="$candidate"
            break
        fi
    done
fi
if [ -z "$chrome" ]; then
    echo "Chrome/Chromium not found. Set CHROME=/path/to/chrome" >&2
    exit 1
fi

for html in AIDriver_UAT.html AIDriver_Code_UAT.html; do
    [ -f "$html" ] || continue
    pdf="${html%.html}.pdf"
    "$chrome" --headless --no-sandbox --disable-gpu --no-pdf-header-footer \
        --print-to-pdf="$PWD/$pdf" "file://$PWD/$html" 2>/dev/null
    echo "Wrote $PWD/$pdf"
done
