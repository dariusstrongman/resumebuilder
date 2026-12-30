import json,re,sys,concurrent.futures as cf
sys.stdout.reconfigure(encoding='utf-8')
import urllib.request,html
def J(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'resume-word-count/1.0'}),timeout=40))
def cl(t): return re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',html.unescape(html.unescape(t or '')))).strip()
A=json.load(open('hits.json'))
US=re.compile(r"\bUS\b|\bus\b|USA|United States|, ?(A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b|New York|San Francisco|Seattle|Austin|Chicago|Boston|Los Angeles|Denver|Atlanta|SF\b|NYC|Mountain View|Remote$|California|Texas|Florida")
NOT=re.compile(r'India|Canada|Toronto|London|Berlin|Dublin|Singapore|Mexico|Bangalore|Bengaluru|Paris|Poland|Israel|Tel Aviv|Tokyo|Amsterdam|Sydney|Brazil|Vancouver| UK|Germany')
EXC={'NP':{'benchmarkpt'},'DS':set(),'MHS':{'benchmarkpt','drayerpt','peak','fyzicalhq','inhometherapy','AbbVie','veeva'},
'SUD':{'benchmarkpt','drayerpt','fyzicalhq','inhometherapy','peak','Equinox','KIPP','betterhelp','bayada','ophelia','springfertility','jobgether','everlywell','crestwoodcareers','CityOfNewYork','swordhealth'},
'HHA':{'Eurofins'},'WIND':{'spacex'},'PTA':{'Eurofins'},'IMM':{'convenientmd','Equinox','SGS'},'RS':{'Dominos','andurilindustries','aledade','AbbVie','CityOfNewYork','Eurofins','databricks'},
'GOM':{'justworks','andurilindustries','jobgether','lyft','rebuildmanufacturing'}}
HC=set('onemedical charliehealth convenientmd kolmacintegratedbehavioralhealth ivxhealth tdg modenaallergyasthma springfertility parsleyhealth the858emily123program erc8585757pathlight53t353 crestwoodcareers guidelighthealth adamsclinical sandstonecare bayada CityOfNewYork ppgreatplains curai amaehealth folxhealth NATIVEHEALTH arundellodge peregrinehealth welbehealth ophelia octave galileo includedhealth lyrahealth pelago ThePrimaryCareCenter1 LifeSpanMedicine'.split())
K=sys.argv[1].split(','); o={}
for k in K:
    best={}
    for a in A:
        if k not in a['k'] or a['emp'] in EXC.get(k,()): continue
        L=a['loc'] or ''
        if k=='MHS' and a['emp'] not in HC: continue
        if re.search(r'\bintern\b|project manager|product manager|procurement|sourcing|systems security|controls|PhD',a['t'],re.I) : continue
        if NOT.search(L) or not (US.search(L) or a['emp'] in('bayada','CityOfNewYork')): continue
        if a['upd']<'2026-01-01': continue
        # prefer plain title (shortest), then newest
        key=(-len(a['t'])//12 if 1 else 0,a['upd'])
        if a['emp'] not in best or key>best[a['emp']][0]: best[a['emp']]=(key,a)
    o[k]=[b[1] for b in best.values()]
def det(a):
    try:
        if a['src']=='gh': a['d']=cl(J(f"https://boards-api.greenhouse.io/v1/boards/{a['emp']}/jobs/{a['id']}")['content'])
        elif a['src']=='sr':
            r=J(f"https://api.smartrecruiters.com/v1/companies/{a['emp']}/postings/{a['id']}"); a['d']=cl(' '.join(v.get('text','') for v in r['jobAd']['sections'].values())); a['url']=r.get('postingUrl',a['url'])
        if len(a.get('d') or '')<400 and a['src']=='lv':
            a['d']=cl(re.sub(r'(?s)<(script|style).*?</\1>',' ',urllib.request.urlopen(a['url']).read().decode()))
    except Exception as e: a['d']='';print('ERR',a['emp'],e)
    return a
with cf.ThreadPoolExecutor(16) as e: list(e.map(det,[a for v in o.values() for a in v]))
json.dump(o,open('picked.json','w'))
for k,v in o.items():
    print('##',k,len(v)); [print('  ',a['emp'],'|',a['t'][:60],'|',a['loc'][:30],'|',a['upd'],len(a['d'])) for a in v]
