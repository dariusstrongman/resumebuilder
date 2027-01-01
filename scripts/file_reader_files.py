"""Made-up resume files for file_reader_check.py: good, spaced name, broken, scanned, locked, wrong kind, too big.   py scripts/file_reader_files.py OUT"""
import io, os, sys
from docx import Document
from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
LINES = ['jordan@example.com | 555-010-0199 | Dayton, OH', 'EXPERIENCE', 'Shift Lead, Example Warehouse, Mar 2019 - Present'] + [f'Trained {n} new staff on scanners, forklifts and safety rules in the spring season.' for n in range(4, 16)] + ['EDUCATION', 'Example High School, 2012']
def put(name, data):
    with open(os.path.join(out, name), 'wb') as f: f.write(data)
def pdf(head, picture=False, lines=LINES):
    b = io.BytesIO(); c = canvas.Canvas(b)
    if picture:
        im = Image.new('RGB', (800, 1000), 'white'); ImageDraw.Draw(im).text((60, 60), '\n'.join(LINES), fill='black'); c.drawImage(ImageReader(im), 0, 0, 595, 744)
    else:
        for i, l in enumerate([head] + lines): c.drawString(60, 780 - i * 20, l)
    c.save(); return b.getvalue()
good = pdf('Jordan Example'); put('good.pdf', good); put('spaced.pdf', pdf('J O R D A N   E X A M P L E')); put('jumbled.pdf', pdf('J o r d a n', lines=[' '.join(l.replace(' ', '')) for l in LINES])); put('scan.pdf', pdf('', True))
w = PdfWriter(); w.append(PdfReader(io.BytesIO(good))); w.encrypt('made-up'); b = io.BytesIO(); w.write(b); put('locked.pdf', b.getvalue())
d = Document(); [d.add_paragraph(l) for l in ['Jordan Example'] + LINES]; b = io.BytesIO(); d.save(b); put('good.docx', b.getvalue())
put('broken.pdf', b'this is no pdf\n'); put('broken.docx', b'not a zip'); put('old.doc', b'\xd0\xcf\x11\xe0' + b'0' * 500); put('big.pdf', good + b'0' * (6 * 1024 * 1024)); put('empty.pdf', b'')
b = io.BytesIO(); Image.new('RGB', (40, 40), 'red').save(b, 'PNG'); put('picture.pdf', b.getvalue())
