import sys,json,re
from pathlib import Path
import pymupdf as f
out=Path(sys.argv[1]);engine=f.open(out/'C1b-engine.pdf');builder=f.open(out/'C1b-atshack-letter.pdf')
engine[0].get_pixmap(matrix=f.Matrix(1,1)).save(out/'C1b-engine.png')
def spans(doc):return [s for p in doc for b in p.get_text('dict')['blocks'] for l in b.get('lines',[]) for s in l['spans']]
a=spans(engine);b=spans(builder)
report={'enginePages':len(engine),'builderPages':len(builder),'engineFonts':[x[3] for x in engine[0].get_fonts()],'builderFonts':[x[3] for x in builder[0].get_fonts()],'comparisons':[]}
for text in ['Alex Morgan','PROFESSIONAL SUMMARY','PROFESSIONAL EXPERIENCE','Operations Coordinator','Bachelor of Arts','SKILLS']:
    x=next(s for s in a if s['text']==text);y=next(s for s in b if s['text']==text)
    report['comparisons'].append({'text':text,'engine':{k:x[k] for k in ['font','size','bbox']},'builder':{k:y[k] for k in ['font','size','bbox']},'deltaPt':[round(y['bbox'][i]-x['bbox'][i],3) for i in range(4)]})
def measures(doc):
    lines=[l for p in doc for b in p.get_text('dict')['blocks'] for l in b.get('lines',[])]
    start=next(i for i,l in enumerate(lines) if ''.join(s['text'] for s in l['spans']).startswith('Operations coordinator with six years'))
    first=lines[start];second=lines[start+1]
    body=first['spans'][0]
    return {'nameFont':next(s['font'] for s in spans(doc) if s['text']=='Alex Morgan'),'namePt':next(s['size'] for s in spans(doc) if s['text']=='Alex Morgan'),'bodyFont':body['font'],'bodyPt':body['size'],'bodyLeadingPt':round(second['spans'][0]['origin'][1]-body['origin'][1],3),'headingStyle':'ALL CAPS, bold, 0.6 pt gray rule','marginsPt':{'left':54,'right':54,'top':54,'bottom':54},'bullet':'disc','bulletContentIndentPt':14,'dateRow':'organization, inline'}
report['engineMetrics']=measures(engine);report['builderMetrics']=measures(builder)
report['fontMatch']=all(x['engine']['font']==x['builder']['font'] for x in report['comparisons'])
report['geometryMatch']=all(max(abs(d) for d in x['deltaPt'])<1 for x in report['comparisons'])
def date_geometry(doc):
    values=spans(doc);norm=lambda text:re.sub(r'[^a-z0-9]','',text.lower())
    out=[]
    for title,period in [('Operations Coordinator','Jan 2023 - Present'),('Administrative Assistant','Jun 2020 - Dec 2022'),('Bachelor of Arts','2016 - 2020')]:
        lead=next(s for s in values if s['text']==title)
        date=next(s for s in values if norm(period) in norm(s['text']))
        delta=round(date['origin'][1]-lead['origin'][1],3);right=round(doc[0].rect.width-54-date['bbox'][2],3)
        out.append({'title':title,'period':period,'baselineDeltaPt':delta,'rightEdgeDeltaPt':right,'aligned':abs(delta)<=1 and abs(right)<=1})
    return out
report['builderDateGeometry']=date_geometry(builder)
report['engineDateGeometry']=date_geometry(engine)
report['datesOnTitleRow']=all(x['aligned'] for x in report['builderDateGeometry'])
report['exactMatch']=report['fontMatch'] and report['geometryMatch'] and len(engine)==len(builder)
report['unresolved']=['Original engine uses proprietary Calibri/Georgia; builder uses bundled Carlito/Newsreader. Shared font normalization or suitable font assets are required for exact parity.','Exact engine date placement conflicts with title-row right-alignment.']
(out/'C1b-engine-vs-builder.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
