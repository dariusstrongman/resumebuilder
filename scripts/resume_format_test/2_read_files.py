"""Step 2. Read every file with every reader, each on its ordinary settings, and keep exactly what came out.

  python 2_read_files.py OUT      writes OUT/raw/<reader>/<kind>/<file>.txt (OpenResume: .json) and OUT/versions.json

Where the outside tools are, as environment variables: TIKA_JAR, NODE_MODULES (pdfjs-dist, mammoth), OPENRESUME (clone),
OPENRESUME_MODULES (see read_openresume.mjs).
"""
import importlib.metadata as md
import json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
KINDS = {"docx": "docx", "word-pdf": "word.pdf", "browser-pdf": "browser.pdf", "scan": "scan"}
PDF, DOCX = ("word-pdf", "browser-pdf", "scan"), ("docx",)


def r_pdfminer(f):
    from pdfminer.high_level import extract_text
    return extract_text(f)


def r_pypdf(f):
    from pypdf import PdfReader
    return "\n".join(p.extract_text() for p in PdfReader(f).pages)


def r_pymupdf(f):
    import pymupdf
    with pymupdf.open(f) as d: return "\n".join(p.get_text() for p in d)


def r_pdfium(f):
    import pypdfium2
    return "\n".join(p.get_textpage().get_text_range() for p in pypdfium2.PdfDocument(f)).replace("\r\n", "\n")


def r_poppler(f):
    return subprocess.run(["pdftotext", "-enc", "UTF-8", f, "-"], capture_output=True, check=True, encoding="utf-8").stdout


def r_tesseract(f):
    import pypdfium2
    t = ""
    with tempfile.TemporaryDirectory() as d:
        for i, p in enumerate(pypdfium2.PdfDocument(f)):
            p.render(scale=300 / 72).to_pil().convert("L").save(f"{d}/{i}.png")
            t += subprocess.run(["tesseract", f"{d}/{i}.png", "-", "-l", "eng"], capture_output=True, check=True, encoding="utf-8", env={**os.environ, "OMP_THREAD_LIMIT": "1"}).stdout
    return t


def r_python_docx(f):
    """The loop most scripts use: the paragraphs of the document body, and nothing else."""
    from docx import Document
    return "\n".join(p.text for p in Document(f).paragraphs)


def r_docx2txt(f):
    import docx2txt
    return docx2txt.process(f)


def r_docx2python(f):
    from docx2python import docx2python
    with docx2python(f) as d: return d.text


def r_pandoc(f):
    return subprocess.run(["pandoc", f, "-t", "plain", "--wrap=none"], capture_output=True, check=True, encoding="utf-8").stdout


ONE = {  # reader: (function, folders it reads)
    "pdfminer.six": (r_pdfminer, PDF), "pypdf": (r_pypdf, PDF), "PyMuPDF": (r_pymupdf, PDF), "PDFium": (r_pdfium, PDF), "Poppler": (r_poppler, PDF),
    "Tesseract": (r_tesseract, ("scan",)),
    "python-docx": (r_python_docx, DOCX), "docx2txt": (r_docx2txt, DOCX), "docx2python": (r_docx2python, DOCX), "Pandoc": (r_pandoc, DOCX),
}


def one(a):
    name, f, out = a
    Path(out).write_text(ONE[name][0](f), encoding="utf-8")


def batch(cmd, pairs):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as t: json.dump(pairs, t)
    subprocess.run(cmd + [t.name], check=True, stdout=subprocess.DEVNULL)
    os.unlink(t.name)


def node(name, ext, script, args):
    def run(root):
        pairs = todo(root, name, DOCX if name == "Mammoth" else PDF, ext)
        batch(["node", str(HERE / script)] + args, pairs)
    return run


def tika(root):
    """Tika with its picture reading switched off, so the scan shows what plain text reading finds."""
    cfg = root / "tika.xml"
    cfg.write_text('<properties><parsers><parser class="org.apache.tika.parser.DefaultParser"><parser-exclude class="org.apache.tika.parser.ocr.TesseractOCRParser"/>'
                   '<parser-exclude class="org.apache.tika.parser.pdf.PDFParser"/></parser><parser class="org.apache.tika.parser.pdf.PDFParser"><params><param name="ocrStrategy" type="string">no_ocr</param></params></parser></parsers></properties>')
    for kind in PDF + DOCX:
        o = root / "raw" / "Apache Tika" / kind; o.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as t:
            subprocess.run(["java", "-jar", os.environ["TIKA_JAR"], f"--config={cfg}", "-t", "-i", str(root / kind), "-o", t], check=True, capture_output=True)
            for f in Path(t).rglob("*.txt"): shutil.copy(f, o / (re.sub(r"\.(pdf|docx)$", "", f.stem) + ".txt"))


def libreoffice(root):
    o = root / "raw" / "LibreOffice" / "docx"; o.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as prof:
        subprocess.run(["soffice", f"-env:UserInstallation=file://{prof}", "--headless", "--convert-to", "txt:Text (encoded):UTF8", "--outdir", str(o)] + [str(f) for f in sorted((root / "docx").glob("*.docx"))], check=True, capture_output=True)


def todo(root, name, kinds, ext="txt"):
    out = []
    for k in kinds:
        d = root / "raw" / name / k; d.mkdir(parents=True, exist_ok=True)
        out += [(str(f), str(d / f"{f.stem}.{ext}")) for f in sorted((root / k).iterdir())]
    return out


def versions():
    sh = lambda c: re.search(r"\d+(\.\d+)+", (lambda r: r.stdout + r.stderr)(subprocess.run(c, capture_output=True, text=True)))[0]
    pkg = lambda d, n: json.loads((Path(d) / n / "package.json").read_text())["version"]
    nm = os.environ["NODE_MODULES"]
    return {"pdfminer.six": md.version("pdfminer.six"), "pypdf": md.version("pypdf"), "PyMuPDF": md.version("pymupdf"),
            "PDFium": "pypdfium2 " + md.version("pypdfium2"), "Poppler": sh(["pdftotext", "-v"]), "pdf.js": pkg(nm, "pdfjs-dist"),
            "Apache Tika": re.search(r"\d+\.\d+\.\d+", Path(os.environ["TIKA_JAR"]).name)[0], "Tesseract": sh(["tesseract", "--version"]),
            "python-docx": md.version("python-docx"), "docx2txt": md.version("docx2txt"), "docx2python": md.version("docx2python"), "Mammoth": pkg(nm, "mammoth"),
            "Pandoc": sh(["pandoc", "--version"]), "LibreOffice": sh(["soffice", "--version"]),
            "OpenResume": "commit " + subprocess.run(["git", "-C", os.environ["OPENRESUME"], "rev-parse", "HEAD"], capture_output=True, text=True).stdout[:12]}


def main(root):
    root = Path(root).resolve()
    shutil.rmtree(root / "raw", ignore_errors=True)
    nm = os.environ["NODE_MODULES"]
    big = [tika, libreoffice, node("pdf.js", "txt", "read_pdfjs.mjs", [f"{nm}/pdfjs-dist"]), node("Mammoth", "txt", "read_mammoth.mjs", [f"{nm}/mammoth"]),
           node("OpenResume", "json", "read_openresume.mjs", [os.environ["OPENRESUME"], os.environ["OPENRESUME_MODULES"]])]
    from concurrent.futures import ThreadPoolExecutor
    with ProcessPoolExecutor(3) as ex, ThreadPoolExecutor(2) as th:
        slow = [th.submit(b, root) for b in big]
        list(ex.map(one, [(n, f, o) for n, (_, kinds) in ONE.items() for f, o in todo(root, n, kinds)], chunksize=4))
        [s.result() for s in slow]
    (root / "versions.json").write_text(json.dumps(versions(), indent=1))
    for d in sorted((root / "raw").glob("*/*")): print(d.parent.name, d.name, len(list(d.iterdir())))


if __name__ == "__main__":
    main(sys.argv[1])
