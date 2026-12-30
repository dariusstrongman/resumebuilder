import json,re,sys
sys.stdout.reconfigure(encoding='utf-8')
exec(open('5_terms.py',encoding='utf-8').read().split("CS={")[0].replace("json.load(open('final.json'))","json.load(open('final.json'))"))
DROP={'PTA':{'benchmarkpt','drayerpt'},'MHS':{'charliehealth'}}
ALL={'jobgether','print-recruiting','Mindlance2','SkillSource','SpecializedRecruiters','StaffRightInc'}
for k in o: o[k]=[a for a in o[k] if a['emp'] not in DROP.get(k,()) and a['emp'] not in ALL]
T['CIS']['identity and access (Okta, SSO, MFA)']=r'\bokta\b|\bSSO\b|\bMFA\b|(?<!gender )(?<!sexual )identity (and|&|services)|(?<!gender )(?<!sexual )identity,'
T['DS']['R']=r'(?<!Terran )\bR\b(?!&)'
T['MHS']['policies and procedures']=r'policies (and|&) procedures|program policies'
T['GOM']['standard operating procedures (SOPs)']=r'\bSOPs?\b|standard operating|(policies|company) (and|&) procedures'
T['GOM']['scheduling']=r'scheduling|staff schedul|labor schedul'
CASE={'R','DEA registration','Go','BLS'}
PICK={
'NP':['prescribe','electronic health records (EHR)','evidence-based','treatment plans','telehealth','DEA registration','board certified'],
'DS':['Python','SQL','A/B testing','statistics','machine learning','causal inference','dashboards','R'],
'MHS':['supervise','compliance','performance reviews or coaching','policies and procedures','budget'],
'SUD':['LCSW','group therapy','treatment plans','CBT','LPC','LMFT','substance use','crisis','DBT'],
'HHA':['personal care','meal preparation','companionship','toileting','bathing','light housekeeping','CPR or first aid'],
'IMM':['troubleshooting','preventive maintenance','schematics or blueprints','PLC','CMMS','pneumatics','hydraulics','lockout/tagout','welding'],
'CIS':['vendors','budget','incident response','identity and access (Okta, SSO, MFA)','cloud (AWS or Azure)','device management (Intune, Jamf)','disaster recovery'],
'SOL':['troubleshooting','electrical','battery storage','inverters','lockout/tagout','work orders'],
'WIND':['climbing','schematics','lockout/tagout','hydraulics','troubleshooting'],
'PTA':['PTA license','supervision of a physical therapist','accredited PTA program (CAPTE)','treatment plans'],
'PSY':['documentation','confidentiality','de-escalation','CPR or first aid','safety checks or observation'],
'RS':['PhD','publications (NeurIPS, ICML, ICLR)','deep learning','large language models','Python'],
'STK':['picking and packing','inventory','forklift or pallet jack','lifting (pounds stated)','accuracy','loading and unloading','cycle counts'],
'FF':['customer service','cash or card payments','food safety'],
'RN':['medication administration','assessments','care coordination','BLS','BSN','electronic health records (EHR)','care plans','triage'],
'GOM':['KPIs or metrics','inventory','process improvement','budget or P&L','coaching'],
'SWE':['testing','Python','APIs','distributed systems','CI/CD','AWS','SQL','code reviews','Kubernetes','TypeScript']}
R={}
for k,p in PICK.items():
    v=o[k]; c=[(n,sum(bool(re.search(T[k][n],a['d'],0 if n in CASE else re.I)) for a in v)) for n in p]; c.sort(key=lambda x:-x[1])
    R[k]={'n':len(v),'c':c}; print(k,len(v),c)
json.dump(R,open('counts.json','w'))
N=json.load(open('names.json'))
N.update({'curai':'Curai','aledade':'Aledade','sunsrce':'SunSource','ion':'ION','givinghhc':'Giving Home Health Care','lyrahealth':'Lyra Health','palantir':'Palantir','veeva':'Veeva','ro':'Ro','arundellodge':'Arundel Lodge','zoox':'Zoox','rbanw':'Renewal by Andersen','fyzicalhq':'FYZICAL','hive':'Hive','ppgreatplains':'Planned Parenthood Great Plains','includedhealth':'Included Health','caregiver':'24 Hour Home Care','matchgroup':'Match Group','folxhealth':'FOLX Health','aloyoga':'Alo Yoga','VESTASWINDSYSTEMSAS1':'Vestas','rebuildmanufacturing':'Re:Build Manufacturing','peak':'Peak Physical Therapy (Upstream)'})
P=[(k,N.get(a['emp'],a['emp']),re.sub(r'\s+',' ',a['t']).strip(),a['upd'],a['url'].split('?')[0] if a['src']!='gh' or '?' not in a['url'] or 'gh_jid' not in a['url'] else a['url']) for k,v in o.items() for a in v]
json.dump(P,open('postings.json','w')); print(len(P),len({p[1] for p in P}),min(p[3] for p in P),sorted(p[3] for p in P)[len(P)//10])
print([p for p in P if p[1].islower()][:9])
for a in o['MHS']: print(a['emp'],a['t'])
for a in o['MHS']:
    if a['emp']=='CityOfNewYork': print(a['d'][:500])
for a in o['FF']:
    m=re.search(T['FF']['cash or card payments'],a['d'],re.I); print(a['emp'],m and a['d'][max(0,m.start()-40):m.end()+40])
for a in o['CIS']:
    m=re.search(T['CIS']['identity and access (Okta, SSO, MFA)'],a['d'],re.I); print(a['emp'],m and a['d'][max(0,m.start()-25):m.end()+25])
