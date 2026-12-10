#!/bin/bash
set -e
cd "$(dirname "$0")"
SOFF_CMD="soffice --headless --convert-to pdf"
mkdir -p out3
node build_doc3.js - out3/pass1.docx >/dev/null
(cd out3 && $SOFF_CMD pass1.docx >/dev/null 2>&1)
python3 pages2.py out3/pass1.pdf out3/pass1.manifest.json out3/pages.json
node build_doc3.js out3/pages.json out3/pass2.docx
(cd out3 && $SOFF_CMD pass2.docx >/dev/null 2>&1)
python3 pages2.py out3/pass2.pdf out3/pass2.manifest.json out3/pages2.json
python3 -c "
import json; a=json.load(open('out3/pages.json')); b=json.load(open('out3/pages2.json')); print('diffs', {k:(a[k],b.get(k)) for k in a if a[k]!=b.get(k)})"
