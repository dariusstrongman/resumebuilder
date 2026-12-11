"""Compare the original ResumeCore HTML PDF with the builder's house PDF.
The lead-approved Calibri/Carlito and Georgia/Gelasio aliases are equivalent.
Dates, organizations and bullet geometry follow the unmodified engine.
"""
import json
import re
import sys
import html
from pathlib import Path
import pymupdf as fitz

out = Path(sys.argv[1])
engine = fitz.open(out / 'C1b-engine.pdf')
builder = fitz.open(out / 'C1b-atshack-letter.pdf')
engine[0].get_pixmap(matrix=fitz.Matrix(1, 1)).save(out / 'C1b-engine.png')


def spans(doc):
    return [s for p in doc for b in p.get_text('dict')['blocks']
            for line in b.get('lines', []) for s in line['spans']]


def font_family(name):
    name = re.sub(r'^[A-Z]{6}\+', '', name)
    for family in ['Calibri', 'Carlito', 'Georgia', 'Gelasio']:
        if name.lower().startswith(family.lower()):
            return {'Calibri': 'Carlito', 'Georgia': 'Gelasio'}.get(family, family)
    return name


def weight(span):
    return 700 if span['flags'] & 16 else 400


def metrics(doc):
    lines = [line for p in doc for b in p.get_text('dict')['blocks']
             for line in b.get('lines', [])]
    i = next(i for i, line in enumerate(lines)
             if ''.join(s['text'] for s in line['spans']).startswith('Operations coordinator with six years'))
    body = lines[i]['spans'][0]
    name = next(s for s in spans(doc) if s['text'] == 'Alex Morgan')
    heading = next(s for s in spans(doc) if s['text'] == 'PROFESSIONAL SUMMARY')
    rules = [d for d in doc[0].get_drawings()
             if d['rect'].width > 450 and d['rect'].height < 1]
    raw = [line for b in doc[0].get_text('rawdict')['blocks'] for line in b.get('lines', [])]
    bullet_start = next(line for line in raw if any('Coordinate weekly' in ''.join(c['c'] for c in s['chars']) for s in line['spans']))
    chars = [c for s in bullet_start['spans'] for c in s['chars'] if c['c'].strip()]
    # Chromium paints its disc as a vector, whereas Forme preserves U+2022 in text.
    first = next(c for c in chars if c['c'] == 'C')
    return {
        'nameFont': name['font'], 'namePt': name['size'], 'nameWeight': weight(name),
        'headingFont': heading['font'], 'headingPt': heading['size'], 'headingWeight': weight(heading),
        'bodyFont': body['font'], 'bodyPt': body['size'], 'bodyWeight': weight(body),
        'bodyLeadingPt': round(lines[i + 1]['spans'][0]['origin'][1] - body['origin'][1], 3),
        'headingText': heading['text'],
        'headingRulePt': round(rules[0]['width'] or rules[0]['rect'].height, 3),
        'contentLeftPt': round(rules[0]['rect'].x0, 3),
        'contentRightPt': round(rules[0]['rect'].x1, 3),
        'pageMarginPt': 54,
        'bulletStyle': 'disc', 'bulletContentIndentPt': round(first['bbox'][0] - 54, 3),
    }


def dates(doc):
    values = spans(doc)
    norm = lambda text: re.sub(r'[^a-z0-9]', '', text.lower())
    result = []
    for title, organization, period in [
        ('Operations Coordinator', 'Lakeview Service Group', 'Jan 2023 - Present'),
        ('Administrative Assistant', 'Prairie Community Services', 'Jun 2020 - Dec 2022'),
        ('Bachelor of Arts', 'Great Lakes College', '2016 - 2020'),
    ]:
        lead = next(s for s in values if s['text'] == title)
        org = next(s for s in values if organization in s['text'])
        date = next(s for s in values if norm(period) in norm(s['text']))
        result.append({
            'title': title, 'period': period,
            'titleBaselineDeltaPt': round(date['origin'][1] - lead['origin'][1], 3),
            'organizationBaselineDeltaPt': round(date['origin'][1] - org['origin'][1], 3),
            'leftPt': round(date['bbox'][0], 3),
            'rightEdgeDeltaPt': round(doc[0].rect.width - 54 - date['bbox'][2], 3),
        })
    return result


def name_ink(doc):
    span = next(s for s in spans(doc) if s['text'] == 'Alex Morgan')
    clip = fitz.Rect(span['bbox']) + (-2, -2, 2, 2)
    scale = 4
    pix = doc[0].get_pixmap(matrix=fitz.Matrix(scale, scale), clip=clip, alpha=False)
    pixels = pix.samples
    left, top, right, bottom = pix.width, pix.height, 0, 0
    for y in range(pix.height):
        for x in range(pix.width):
            if pixels[y * pix.stride + x * pix.n] < 160:
                left, top = min(left, x), min(top, y)
                right, bottom = max(right, x + 1), max(bottom, y + 1)
    return [(pix.x + left) / scale, (pix.y + top) / scale,
            (pix.x + right) / scale, (pix.y + bottom) / scale]


a, b = spans(engine), spans(builder)
report = {
    'fontAliases': {'Calibri': 'Carlito', 'Georgia': 'Gelasio'},
    'enginePages': len(engine), 'builderPages': len(builder),
    'engineFonts': [x[3] for x in engine[0].get_fonts()],
    'builderFonts': [x[3] for x in builder[0].get_fonts()],
    'comparisons': [],
}
for text in ['Alex Morgan', 'PROFESSIONAL SUMMARY', 'PROFESSIONAL EXPERIENCE',
             'Operations Coordinator', 'Bachelor of Arts', 'SKILLS']:
    x = next(s for s in a if s['text'] == text)
    y = next(s for s in b if s['text'] == text)
    report['comparisons'].append({
        'text': text,
        'engine': {**{k: x[k] for k in ['font', 'size', 'bbox']}, 'weight': weight(x)},
        'builder': {**{k: y[k] for k in ['font', 'size', 'bbox']}, 'weight': weight(y)},
        'deltaPt': [round(y['bbox'][i] - x['bbox'][i], 3) for i in range(4)],
        'baselineDeltaPt': round(y['origin'][1] - x['origin'][1], 3),
    })
report['engineMetrics'], report['builderMetrics'] = metrics(engine), metrics(builder)
font_keys = ['nameFont', 'headingFont', 'bodyFont']
size_keys = ['namePt', 'headingPt', 'bodyPt']
weight_keys = ['nameWeight', 'headingWeight', 'bodyWeight']
report['fontMatch'] = all(font_family(x['engine']['font']) == font_family(x['builder']['font']) for x in report['comparisons']) and all(font_family(report['engineMetrics'][key]) == font_family(report['builderMetrics'][key]) for key in font_keys)
report['weightMatch'] = all(x['engine']['weight'] == x['builder']['weight'] for x in report['comparisons']) and all(report['engineMetrics'][key] == report['builderMetrics'][key] for key in weight_keys)
report['sizeMatch'] = all(abs(x['engine']['size'] - x['builder']['size']) <= 0.02 for x in report['comparisons']) and all(abs(report['engineMetrics'][key] - report['builderMetrics'][key]) <= 0.02 for key in size_keys)
report['nameInkEnginePt'], report['nameInkBuilderPt'] = name_ink(engine), name_ink(builder)
report['nameInkDeltaPt'] = [round(b - a, 3) for a, b in zip(report['nameInkEnginePt'], report['nameInkBuilderPt'])]
report['geometryMatch'] = all(abs(x['baselineDeltaPt']) <= 1 and
    (max(abs(d) for d in report['nameInkDeltaPt']) <= 1 if x['text'] == 'Alex Morgan' else max(abs(d) for d in x['deltaPt']) <= 1)
    for x in report['comparisons'])
metric_keys = ['bodyLeadingPt', 'headingRulePt', 'contentLeftPt', 'contentRightPt', 'bulletContentIndentPt']
report['spacingMatch'] = all(abs(report['engineMetrics'][key] - report['builderMetrics'][key]) <= 1 for key in metric_keys)
report['builderDateGeometry'], report['engineDateGeometry'] = dates(builder), dates(engine)
report['datesInlineMatch'] = all(abs(x['leftPt']-y['leftPt']) <= 1 and abs(x['rightEdgeDeltaPt']-y['rightEdgeDeltaPt']) <= 1 for x,y in zip(report['builderDateGeometry'],report['engineDateGeometry']))
report['datesOnOrganizationRow'] = all(abs(x['organizationBaselineDeltaPt']) <= 1 and x['titleBaselineDeltaPt'] > 1 for x in report['builderDateGeometry'])

def bullet_wraps(doc):
    clean = lambda value: re.sub(r'\s+', ' ', value.replace('\ufffd', '').replace('•', '')).strip()
    lines = [clean(''.join(s['text'] for s in line['spans']))
             for p in doc for b in p.get_text('dict')['blocks'] for line in b.get('lines', [])]
    authored = [clean(html.unescape(re.sub('<[^>]+>', '', item)))
                for item in re.findall(r'<li[^>]*>(.*?)</li>', (out / 'C1b-engine.html').read_text(encoding='utf-8'), re.S)]
    result = []
    for bullet in authored:
        start = next(i for i, line in enumerate(lines) if line.startswith(bullet[:25]))
        wrapped, words = [], 0
        while words < len(bullet.split()):
            line = lines[start + len(wrapped)]
            wrapped.append(line)
            words += len(line.split())
        assert ' '.join(wrapped) == bullet, f'Bullet text changed: {wrapped}'
        result.append(wrapped)
    assert len(result) == 6 and any(len(lines) > 1 for lines in result), 'Wrapped sample bullets must be exercised'
    return result

report['engineBulletLines'], report['builderBulletLines'] = bullet_wraps(engine), bullet_wraps(builder)
report['bulletWrapMatch'] = report['engineBulletLines'] == report['builderBulletLines']
headline = lambda doc: next(s for s in spans(doc) if s['text'] == 'OPERATIONS COORDINATOR')['color']
report['headlineColorMatch'] = headline(engine) == headline(builder) == 0x444444
report['exactMatch'] = all(report[key] for key in ['fontMatch', 'weightMatch', 'sizeMatch', 'geometryMatch', 'spacingMatch', 'datesInlineMatch', 'datesOnOrganizationRow', 'bulletWrapMatch', 'headlineColorMatch']) and len(engine) == len(builder)
report['exceptions'] = [
    'OVERRIDE 1: Calibri=Carlito and Georgia=Gelasio are approved equivalent families. Name geometry uses the actual rendered glyph bounds and baseline; different font ascender/descender boxes are retained as diagnostics.',
]
report['unresolved'] = [key for key in ['fontMatch', 'weightMatch', 'sizeMatch', 'geometryMatch', 'spacingMatch', 'datesInlineMatch', 'datesOnOrganizationRow', 'bulletWrapMatch', 'headlineColorMatch'] if not report[key]]
if len(engine) != len(builder):
    report['unresolved'].append('pageCount')
(out / 'C1b-engine-vs-builder.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
