import json, re, subprocess, sys, unicodedata
pdf, manifest, out = sys.argv[1:4]
m = json.load(open(manifest, encoding='utf-8'))
n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', '-enc', 'UTF-8', pdf], capture_output=True, encoding='utf-8', errors='replace').stdout).group(1))
pages = [subprocess.run(['pdftotext', '-enc', 'UTF-8', '-layout', '-f', str(i), '-l', str(i), pdf, '-'], capture_output=True, encoding='utf-8', errors='replace').stdout for i in range(1, n + 1)]
norm = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFC', s)).strip()
lines = [[norm(l) for l in p.splitlines() if l.strip()] for p in pages]
# A Windows LibreOffice/Poppler combination has been seen to drop the odd accented
# character from extracted text as U+FFFD (e.g. "Introducci�n" for
# "Introducción"); treat it as a wildcard so headings with accents still match.
def fuzzy_eq(a, b):
    return len(a) == len(b) and all(x == y or x == '�' or y == '�' for x, y in zip(a, b))
def fuzzy_in(target, ls):
    return any(fuzzy_eq(l, target) for l in ls)
def fuzzy_startswith(ls, prefix):
    return any(fuzzy_eq(l[:len(prefix)], prefix) for l in ls)
# body starts at the first page whose line is exactly the first heading (TOC lines carry leaders and numbers)
first = norm(m['heads'][0]['text'])
body0 = min(i for i, ls in enumerate(lines) if fuzzy_in(first, ls))
res, missing = {}, []
for hd in m['heads']:
    t = norm(hd['text'])
    found = [i + 1 for i, ls in enumerate(lines) if i >= body0 and fuzzy_in(t, ls)]
    if not found: found = [i + 1 for i, ls in enumerate(lines) if i >= body0 and fuzzy_startswith(ls, t[:45])]
    if found: res[hd['key']] = min(found)
    else: missing.append(hd['text'])
for kind, lab in (('figs', 'Figura'), ('tabs', 'Tabla')):
    for x in m[kind]:
        pat = re.compile(rf'^{lab} {x["n"]}\. \S')
        found = [i + 1 for i, ls in enumerate(lines) if i >= body0 and any(pat.match(l) for l in ls)]
        if found: res[x['key']] = min(found)
        else: missing.append(x['key'])
json.dump(res, open(out, 'w'), indent=1)
print('pages', n, 'found', len(res), 'missing', missing)
