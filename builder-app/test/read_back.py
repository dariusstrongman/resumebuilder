"""Reads finished resumes back as plain text: read_back.py FILE... prints {file: {reader: text}}.
Each kind of file is read by two readers that share no code with the builder (nor with each other)."""
import json, sys
import docx, pymupdf, pypdf

def word_text(path):
    out = []
    for block in docx.Document(path).iter_inner_content():
        out += [block.text] if hasattr(block, "runs") else [cell.text for row in block.rows for cell in row.cells]
    return "\n".join(out)

def pages(path):
    with pymupdf.open(path) as doc:
        return "\n".join(page.get_text() for page in doc)

readers = {"pdf": {"mupdf": pages, "pypdf": lambda p: "\n".join(page.extract_text() for page in pypdf.PdfReader(p).pages)},
           "docx": {"mupdf": pages, "python-docx": word_text}}
def details(path):
    if path.endswith(".pdf"):
        with pymupdf.open(path) as doc: return {"title": doc.metadata["title"], "author": doc.metadata["author"], "all": json.dumps(doc.metadata)}
    p = docx.Document(path).core_properties
    return {"title": p.title, "author": p.author, "year": p.created.year, "all": " ".join(map(str, (p.last_modified_by, p.comments, p.subject, p.keywords)))}

sys.stdout.reconfigure(encoding="utf-8")
if sys.argv[1] == "--details":
    print(json.dumps({p: details(p) for p in sys.argv[2:]})); sys.exit()
print(json.dumps({p: {name: read(p) for name, read in readers[p.rsplit(".", 1)[1]].items()} for p in sys.argv[1:]}))
