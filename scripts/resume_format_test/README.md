# Resume format test

The scripts behind https://www.atshack.com/resume-format-test.html. Every person, employer and license number is invented.

Run in order, with `OUT` as an empty work folder:

    python 1_make_files.py OUT
    python 2_read_files.py OUT
    python 3_score.py OUT
    python people_json.py OUT/people.json
    node 4_check.mjs OUT
    python 5_package.py OUT ../../data/resume-format-test

You need Python 3 with python-docx, Pillow, pypdfium2, playwright (Chromium), pdfminer.six, pypdf, pymupdf, docx2txt and docx2python;
Node with pdfjs-dist, mammoth and esbuild; and the programs LibreOffice, Poppler, Tesseract (English data), Pandoc and Java. The exact
versions we used are in `data/resume-format-test/versions.json`. The fonts are Carlito and Liberation Sans, both under the SIL Open Font License.

Apache Tika (tika-app jar) and OpenResume (https://github.com/xitanggg/open-resume, AGPL-3.0) are run as they come. None of their code is in
this repository. Point `TIKA_JAR`, `NODE_MODULES`, `OPENRESUME` and `OPENRESUME_MODULES` at your copies.

`3_score.py` explains each measure at the top. `4_check.mjs` counts everything again with different rules and prints each row where the two differ.
