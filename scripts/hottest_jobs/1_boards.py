import json,urllib.request,concurrent.futures as cf,sys
sys.stdout.reconfigure(encoding='utf-8')
b="""stripe airbnb databricks onemedical cityblockhealth oscar sunrun-inc sunrun palmetto freedomforever sunnova aurorasolar vestas nextracker honor papa omadahealth headway lyrahealth springhealth66 talkiatry brightline equip charliehealth thirtymadison tempus flatironhealth komodohealth doordashusa instacart gopuff flexport sweetgreen cava shakeshack anduril spacex relativity rivian lucidmotors formenergy commonwealthfusionsystems samsara verkada reddit pinterest lyft coinbase robinhood affirm brex figma datadog cloudflare mongodb elastic twilio dropbox gitlab asana discord roblox duolingo anthropic scaleai cerebras vailhealth carbonhealth forwardhealth parsleyhealth galileo aledade devotedhealth cloverhealth brighthealth alignmenthealthcare includedhealth hingehealth swordhealth lunaphysicaltherapy eleanorhealth boulder groups bicyclehealth monogramhealth wellbehealth innovage seniorlink careacademy guardianpharmacy hellofresh thrivemarket misfitsmarket bobbie chobani zipline nuro wayve elementcritical crusoe coreweave lambda appliedintuition wellthy harmonycares strivehealth somatus pairteam vivianhealth nomadhealth clipboardhealth trustedhealth betterhelp octave growtherapy riahealth pelago workithealth ophelia""".split()
def g(x):
    try:
        r=json.load(urllib.request.urlopen(f"https://boards-api.greenhouse.io/v1/boards/{x}/jobs",timeout=25)); return x,[(j['id'],j['title'],j['location']['name']) for j in r['jobs']]
    except Exception as e: return x,None
o={}
with cf.ThreadPoolExecutor(16) as e:
    for x,j in e.map(g,b):
        if j: o[x]=j
json.dump(o,open('boards.json','w'))
print(sum(map(len,o.values())),{k:len(v) for k,v in o.items()})
import re
P={'NP':r'nurse practitioner','DS':r'^(senior |staff |lead |sr\.? )*data scien','MHS':r'(practice|clinic|health services|clinical operations) (manager|director)','SUD':r'(counselor|therapist)','HHA':r'(home health aide|caregiver|personal care|\bHHA\b)','IMM':r'(maintenance|industrial|millwright).*(mechanic|technician)','CIS':r'(IT|information technology|information systems|engineering) (manager|director)','SOL':r'solar.*install|install.*solar|installer','WIND':r'wind','PTA':r'physical therapist assistant|\bPTA\b','PSY':r'psychiatric tech|behavioral health tech|mental health tech','RS':r'research scientist','STK':r'stocker|order (filler|picker)|warehouse associate|fulfillment associate|shopper','FF':r'(team member|crew|barista|cook|food)','RN':r'(registered nurse|\bRN\b)','GOM':r'(operations manager|general manager)','SWE':r'software engineer|software developer'}
for k,p in P.items():
    m=[(x,j) for x,v in o.items() for j in v if re.search(p,j[1],re.I)]
    print(k,len(m),len({x for x,_ in m}),[a[1][1][:45] for a in m[:4]])
