"""Independent checks of final PDF text, embedded fonts, and vector shape geometry."""
import json, re, sys
from pathlib import Path
import pymupdf as fitz

file=Path(sys.argv[1]); doc=fitz.open(file)
house='-atshack-' in file.name
long='-long' in file.name
report={'file':file.name,'pages':len(doc),'fonts':[],'geometry':[],'exceptions':[]}
assert len(doc)==(2 if long else 1), f'{file.name}: expected {2 if long else 1} pages, got {len(doc)}'
all_fonts=set()
date_count=0
bullet_count=0
wrap_count=0
heading_count=0
for n,page in enumerate(doc):
    lines=[]
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines',[]):
            if any(s['text'].strip() for s in line['spans']):
                lines.append({'text':''.join(s['text'] for s in line['spans']), 'rect':fitz.Rect(line['bbox']), 'spans':line['spans']})
    assert lines, 'Empty page'
    for font in page.get_fonts(full=True):
        name=re.sub(r'^[A-Z]{6}\+', '',font[3]); family=re.sub(r'[-,]?(Regular|Bold|Italic|Roman|BoldItalic)$','',name,flags=re.I)
        all_fonts.add(family)
        assert font[1] not in ('n/a',''), f'Font is not embedded: {font}'
    assert len(all_fonts)<=2, f'Too many font families: {all_fonts}'
    text_rects=[l['rect'] for l in lines]
    if not house and n == 0:
        # Every contact separator is independently laid out with 8 pt either
        # side. Bold's icon plus its 5 pt gap precedes the next contact's text.
        contact_chars = [c for b in page.get_text('rawdict')['blocks'] for l in b.get('lines', [])
                         for s in l['spans'] for c in s['chars'] if c['bbox'][1] < 145 and c['c'].strip()]
        separators = [i for i,c in enumerate(contact_chars) if c['c'] in ('·','\ufffd')]
        assert len(separators) == 3, f'Expected three independent contact separators: {separators}'
        for i in separators:
            separator, before, after = contact_chars[i], contact_chars[i-1], contact_chars[i+1]
            assert abs(separator['bbox'][0]-before['bbox'][2]-8) < .1, 'Contact separator has unequal leading space'
            assert abs(after['bbox'][0]-separator['bbox'][2]-(23 if '-bold-' in file.name else 8)) < .1, 'Contact separator has unequal trailing space'
    shapes=[d['rect'] for d in page.get_drawings() if d['rect'].width < page.rect.width-1 or d['rect'].height < 1]
    ink=text_rects+shapes
    bounds=fitz.Rect(min(r.x0 for r in ink),min(r.y0 for r in ink),max(r.x1 for r in ink),max(r.y1 for r in ink))
    assert bounds.x0>=43.2-1 and bounds.y0>=43.2-1 and bounds.x1<=page.rect.width-43.2+1 and bounds.y1<=page.rect.height-43.2+1, f'Ink enters margin: {bounds}, page {page.rect}'
    assert bounds.x0<=54+1, f'Left content anchor exceeds 0.75 in: {bounds.x0}'
    if n==0: assert bounds.y0<=55, f'Top content anchor exceeds 0.75 in: {bounds.y0}'
    assert page.rect.width-bounds.x1<=54+1, f'Right content anchor exceeds 0.75 in: {bounds.x1}'
    for line in lines:
        for span in line['spans']:
            assert span['color'] in ([0x444444] if house and span['text'] == 'OPERATIONS COORDINATOR' else [0] if house else [0x111111,0x0B1F3A,0xFFFFFF]), f'Unexpected text color: {span}'
    sizes=[s['size'] for l in lines for s in l['spans'] if s['text'].strip()]
    assert min(sizes)>=9.5-0.05, f'Body below 9.5pt: {min(sizes)}'
    for i,a in enumerate(lines):
        for b in lines[i+1:]:
            intersection=a['rect'] & b['rect']
            assert intersection.is_empty or intersection.width<0.3 or intersection.height<0.3, f'Overlapping text: {a["text"]!r} / {b["text"]!r}: {intersection}'
    headings=[]
    for i,line in enumerate(lines):
        text=line['text'].strip()
        if re.fullmatch(r'(?:PROFESSIONAL )?(?:SUMMARY|EXPERIENCE)|EDUCATION|SKILLS|Summary|Experience|Education|Skills',text):
            assert i+1<len(lines), f'Orphan heading on page {n+1}: {text}'
            headings.append(text)
    heading_count+=len(headings)
    raw_lines=[l for block in page.get_text('rawdict')['blocks'] for l in block.get('lines',[]) if l['spans']]
    markers=[]
    for i,line in enumerate(raw_lines):
        chars=[c for s in line['spans'] for c in s['chars'] if c['c'].strip()]
        if len(chars)>1 and chars[0]['c'] in ('\u2022','\u25aa','\ufffd') and -0.1<chars[0]['bbox'][0]-(54 if house else 50.4)<12:
            markers.append((chars[0]['c'],chars[0]['bbox'][0],chars[1]['bbox'][0]));bullet_count+=1
            assert chars[1]['bbox'][0]>chars[0]['bbox'][2], 'Bullet has no hanging indent'
            if i+1<len(raw_lines):
                nextline=raw_lines[i+1]
                if nextline['bbox'][1]-line['bbox'][1]<20:
                    nextchars=[c for s in nextline['spans'] for c in s['chars'] if c['c'].strip()]
                    if nextchars and nextchars[0]['c'] not in ('\u2022','\u25aa','\ufffd'):
                        assert abs(nextchars[0]['bbox'][0]-chars[1]['bbox'][0])<0.75, 'Wrapped bullet does not hang at content indent'
                        wrap_count+=1
    if markers:
        assert len(set(m[0] for m in markers))==1,'Mixed bullet glyphs'
        assert max(m[1] for m in markers)-min(m[1] for m in markers)<.75,'Inconsistent marker indent'
        assert max(m[2] for m in markers)-min(m[2] for m in markers)<.75,'Inconsistent content indent'
    if n==0 and not long:
        fill=bounds.y1/page.rect.height
        assert (0.80 if house else 0.85)<=fill<=(0.96 if house else 0.95), f'One-page sample ends at {fill:.1%}, expected 85-95% (engine house 80-96%)'
    # Only period strings are dates; PDF line spans preserve location/period distinction.
    for line in lines:
        for span in line['spans']:
            if re.search(r'(?:Jan 2023 . Present|Jun 2020 . Dec 2022|2016 . 2020)',span['text'].strip(), re.I):
                date_count+=1
                if house:
                    assert span['flags'] & 2, 'Engine organization/date row must be italic'
                    assert ' | ' in span['text'], 'Engine date must be inline with organization'
                    continue
                if '-bold-' in file.name and not re.fullmatch(r'2016 . 2020',span['text'].strip()):
                    assert span['color'] == 0x0B1F3A and abs(span['size']-9.5) < .05, 'Bold dates must use the accent and small capitals'
                    assert any('Lakeview' in l['text'] or 'Prairie' in l['text'] for l in lines if abs(l['spans'][0]['origin'][1]-span['origin'][1])<1), 'Bold date must share the company row'
                    continue
                assert abs(span['bbox'][2]-(page.rect.width-(54 if house else 50.4)))<=1, f'Date right edge is not aligned: {span}'
                other=[l for l in lines if l is not line and abs(l['spans'][0]['origin'][1]-span['origin'][1])<1 and l['rect'].x0<span['bbox'][0]]
                # Some PDF extractors combine title/date into a single line.
                title_on_line=any(s['text'].strip() not in ('',span['text'].strip()) for s in line['spans']) or bool(other)
                assert title_on_line, f'Date is alone: {span["text"]}'
    report['geometry'].append({'page':n+1,'ink':list(bounds),'minSize':min(sizes),'bulletCount':len(markers),'headings':headings})
assert heading_count==4, f'Expected four section headings, measured {heading_count}'
assert bullet_count==(18 if long else 6), f'Expected {18 if long else 6} list markers, measured {bullet_count}'
assert wrap_count>0, 'Fixture must include hanging wraps'
assert date_count==3, f'Expected every job/education date, measured {date_count}'
report['fonts']=sorted(all_fonts)
file.with_suffix('.professional.json').write_text(json.dumps(report,indent=2)+'\n')
print(f'PASS geometry {file.name}: {len(doc)} page(s); fonts {", ".join(report["fonts"])}')
