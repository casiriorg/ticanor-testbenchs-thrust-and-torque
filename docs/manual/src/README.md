# Manual generator

Builds `Manual_Tecnico_Ticanor_Testbench_v1.3.1.docx` and its PDF from the Spanish text in `c2_1.js` to `c2_4.js`
(chapters), `refs2.js` (references) and the figures in `docs/images/`.

Requirements: Node.js with the `docx` package (`npm install -g docx` or a local install), LibreOffice (`soffice`
on the PATH) and Python 3 with Poppler (`pdfinfo`, `pdftotext`) for `pages2.py`.

```
cd docs/manual/src
./run3.sh                      # two passes: the second one fills in page numbers
cp out3/pass2.docx ../Manual_Tecnico_Ticanor_Testbench_v1.3.1.docx
cp out3/pass2.pdf  ../Manual_Tecnico_Ticanor_Testbench_v1.3.1.pdf
```

Markup in the texts: `**bold**`, `*italic*`, `` `file` ``, `_{sub}`, `^{sup}`, `[@citation]`, `Figura {fig:key}`,
`Tabla {tab:key}`, `{eq:key}`, `{sec:key}` (section number, linked), `{ver:key}` ("(ver N Título)", for actions)
and `[[text|key]]` (concept linked to where it is defined).

Writing conventions for the manual: Spanish; decimal comma; no em dash or double dash as punctuation; concepts link
to their definition and actions to their procedure; no details of a particular build or conversation (generic
masses, gravity by formula, no personal motor or drone names); tables in Arial 10, body in Arial 11.

When the code changes something the manual describes (a label, a parameter id, a default), edit the matching
`c2_*.js`, rebuild and commit the new docx and PDF; if you cannot rebuild, note the difference in `../ERRATA.md`.
