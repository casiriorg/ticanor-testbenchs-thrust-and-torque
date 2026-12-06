import json, re, subprocess, sys, unicodedata
pdf, manifest, out = sys.argv[1:4]
m = json.load(open(manifest))
n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout).group(1))
pages = [subprocess.run(['pdftotext', '-layout', '-f', str(i), '-l', str(i), pdf, '-'], capture_output=True, text=True).stdout for i in range(1, n + 1)]
norm = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFC', s)).strip()
lines = [[norm(l) for l in p.splitlines() if l.strip()] for p in pages]
# body starts at the first page whose line is exactly the first heading (TOC lines carry leaders and numbers)
first = norm(m['heads'][0]['text'])
body0 = min(i for i, ls in enumerate(lines) if first in ls)
res, missing = {}, []
for hd in m['heads']:
    t = norm(hd['text'])
    found = [i + 1 for i, ls in enumerate(lines) if i >= body0 and t in ls]
    if not found: found = [i + 1 for i, ls in enumerate(lines) if i >= body0 and any(l.startswith(t[:45]) for l in ls)]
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
