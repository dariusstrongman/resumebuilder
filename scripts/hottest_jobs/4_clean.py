import json,re,collections,sys
sys.stdout.reconfigure(encoding='utf-8')
o=json.load(open('picked.json'))
DROP={'SUD':{'welbehealth'},'SOL':{'freedomsolarpower'},'FF':{'doordashusa','print-recruiting','sunsrce','veeva','AbbVie','Eurofins','Wabtec'}}
for k in o: o[k]=[a for a in o[k] if a['emp'] not in DROP.get(k,()) and len(a['d'])>800]
json.dump(o,open('final.json','w'))
bg=collections.Counter(); D={}
for k,v in o.items():
    D[k]=[]
    for a in v:
        w=re.findall(r"[a-z][a-z0-9+#/.&'-]*[a-z0-9+#]|[a-z]",a['d'].lower()); s=set()
        for n in(1,2,3):
            for i in range(len(w)-n+1): s.add(' '.join(w[i:i+n]))
        D[k].append(s)
allv=[s for v in D.values() for s in v]
for s in allv: bg.update(s)
N=len(allv)
SW=set("the a an and or of to in for with on at by as is are be you your our we will that this from it all not any their can may have has more who if us other about them they but".split())
for k,v in D.items():
    c=collections.Counter()
    for s in v: c.update(s)
    r=[]
    for t,n in c.items():
        tk=t.split()
        if tk[0] in SW or tk[-1] in SW or n<max(2,.25*len(v)): continue
        lift=(n/len(v))/((bg[t]-n+1)/(N-len(v)+1))
        if lift>3: r.append((n*min(lift,12)*(1+.3*len(tk)),t,n))
    r.sort(reverse=True); out=[];
    for _,t,n in r:
        if len(out)>=48: break
        if any(t in q or q in t for q,_ in out if abs(_-n)<=1): continue
        out.append((t,n))
    print(f"## {k} N={len(v)}:",'; '.join(f"{t} {n}" for t,n in out))
