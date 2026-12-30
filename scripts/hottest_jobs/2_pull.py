import json,urllib.request,concurrent.futures as cf,sys,re,html
sys.stdout.reconfigure(encoding='utf-8')
old=list(json.load(open('boards.json')))
gh=old+"""abricareinc sageeldercare welbehealth caregiver centriahealthcare pathwaysforlife amaehealth folxhealth simplysolar bayada palmettocleantech gulfwindtechnology clearwayjobs pearceservices peak inhometherapy benchmarkpt the858emily123program erc8585757pathlight53t353 crestwoodcareers guidelighthealth adamsclinical convenientmd kolmacintegratedbehavioralhealth ivxhealth tdg modenaallergyasthma springfertility nordicnaturals rebuildmanufacturing mezzettacareers andurilindustries arcinstitute efficientcomputer olipop echo opensesame later wpp emslinqinc odeko cancostileandstone fender joinaffect sandstonecare peregrinehealth upstreamrehabilitation drayerpt sunstreet axiumsolar invenergy aesclean apexcleanenergy orsted pattern avangrid terragen deutschewindtechnik skyspecs bladerunner wellnow betterhealthgroup villagemd chenmed oakstreethealth caremore iorahealth centerwell matclinics brightview newseason behavioralhealthgroup avamere rula grow sondermind lifestance thriveworks rogersbh uhsinc newportacademy newporthealthcare discoverybehavioralhealth embarkbehavioralhealth pathlightbh monte-nido montenido alsana meridianbh crossroadstreatmentcenters cleanslate homeinstead rightathome visitingangels comforcare alwaysbestcare amada birdiecare cariloop carelinx caring trualta a-placeforhome lifebridge seasonsadultdaycare tesla redwoodmaterials sila hadrian ursamajor stokespacetechnologies fireflyaerospace rocketlab blueorigin zoox solugen impossiblefoods beyondmeat oatly appleby perfectday hims ro capsule altopharmacy pillpack quince everlane allbirds glossier parachutehome warbyparker mejuri faherty vuoriclothing bombas gorjana aloyoga skims figs stitchfix therealreal poshmark thredup rebag fanatics weee imperfectfoods goodeggs freshdirect wendys chickfila mod tropicalsmoothiecafe portillos nothingbundtcakes insomniacookies raisingcanes blankstreet blankstreetcoffee bluestonelane starbird mendocino thehalalguys sweetfrog dutchbros bluebottlecoffee philzcoffee joecoffee dig dighospitality justsalad byChloe tenderGreens mendocinofarms sweetgreen cava chopt levain milkbar krispykreme andpizza pizzahut fivebelow crunchyroll celonis nextdoor chime sofi betterment wealthfront plaid ramp mercury gusto rippling justworks lattice peloton whoop strava calm headspace noom grubhub getaround turo vroom carvana opendoor compass zillow redfin houzz wayfair chewy etsy squarespace vimeo buzzfeed nytimes axios vox warnerbros epicgames riotgames unity playstation bungie""".split()
lv="ppgreatplains curai givinghhc freedomsolarpower bonedry fyzicalhq hsag print-recruiting arundellodge jobgether rbanw silhouette sunsrce ro palantir spotify plaid veeva zoox shieldai attentive binance match gopuff aledade everlywell carbonhealth nielsen mistral wealthfront lyrahealth houston-behavioral crossriver kinsahealth welocalize weride hive ion lumahealth trueaccord nationalwesternlife includedhealth ouihelp honorcare caringhands brightstar medmen toyota-research hopelab regrello rover ethoslife outreach relias sonder latch metabase caremessage egnyte kepro matchgroup swordhealth finch saronic redcross jamcity cirkul belle levelai anchorage-digital solarlandscape sunlight blueravensolar momentumsolar trinitysolar elevationsolar ionsolar solgen tritech wellpath aspenview geneticahealth thrive goodleap enphase qualifiedhealth clearhealth peakhealth theoria eldercare".split()
sr="ResCareEmployerSolutions EldercareServices1 LuminaSolar VESTASWINDSYSTEMSAS1 LifeSpanMedicine ThePrimaryCareCenter1 SpecializedRecruiters StaffRightInc BoschGroup SkillSource Mindlance2 Ready4Change SmithStaffingServices NATIVEHEALTH Visa ServiceNow WesternDigital AbbVie Dominos Sodexo CityOfNewYork Ubisoft2 LinkedIn3 PublicisGroupe Eurofins Experian Equinox NBCUniversal3 Primark KIPP Alten McDonaldsCorporation Continental Freeman AveryDennison Minimed SGS Wabtec Ansys Nexans Biogen HomeInstead1 SeniorHelpers ComfortKeepers".split()
P={'NP':r'nurse practitioner','DS':r'^(senior |staff |lead |sr\.? |principal )*data scientist','MHS':r'^((senior|assistant) )?(practice|practice operations|clinic|clinical|health center|medical office|clinical operations|business office|site) (manager|director|administrator)|^office manager','SUD':r'(counselor|therapist)','HHA':r'(home health aide|caregiver|personal care|\bHHA\b|home care aide)','IMM':r'(maintenance|industrial maintenance|equipment maintenance).*(mechanic|technician)|millwright','CIS':r'^((senior|sr\.?|corporate|regional) )*(\bIT\b|information technology|information systems)[ ,/A-Za-z&]{0,30}(manager|director)\b|(director|head|manager)( of|,) (\bIT\b|information technology)\b','SOL':r'solar.*(install|technician|electrician)|install.*solar|pv install','WIND':r'\bwind\b.*tech|turbine tech','PTA':r'physical therap(ist|y) assistant|\bPTA\b','PSY':r'(psychiatric|behavioral health|mental health) tech','RS':r'(?<!user )(?<!ux )research scientist','STK':r'stocker|order (filler|picker)|(warehouse|fulfillment)( &[\w ]+| and [\w ]+)? associate|picker','FF':r'^(team member|crew member|barista|cashier|juice barista|(customer service|restaurant|line) (rep\w*|crew|cook))','RN':r'(registered nurse|\bRN\b)','GOM':r'^(senior |sr\.? |assistant )*(operations manager|general manager)','SWE':r'^(senior |staff |sr\.? )*software (engineer|developer)'}
BAD=re.compile(r'physical therapist(?! assistant)|occupational|massage|respiratory|intern\b|supervisor|speech|camp',re.I)
def J(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'resume-word-count/1.0'}),timeout=40))
def cl(t): return re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',html.unescape(html.unescape(t or '')))).strip()
def keys(t): return [k for k,p in P.items() if re.search(p,t,re.I) and not(k in('SUD','PTA','RN','SOL')and BAD.search(t)) and not(k=='CIS' and not re.search(r'\bIT\b|nformation',t))]
def G(x):
    try: L=J(f"https://boards-api.greenhouse.io/v1/boards/{x}/jobs")['jobs']
    except Exception: return []
    out=[]
    for j in L:
        k=keys(j['title'])
        if k: out.append(dict(src='gh',emp=x,id=j['id'],t=j['title'],loc=j['location']['name'],upd=j.get('updated_at','')[:10],url=j['absolute_url'],k=k))
    return out
def LV(x):
    try: L=J(f"https://api.lever.co/v0/postings/{x}?mode=json")
    except Exception: return []
    import datetime
    return [dict(src='lv',emp=x,id=j['id'],t=j['text'],loc=(j['categories'].get('location')or'')+' '+(j.get('country')or''),upd=str(datetime.date.fromtimestamp(j['createdAt']/1000)),url=j['hostedUrl'],k=keys(j['text']),d=cl(j.get('descriptionPlain','')+' '+' '.join(l['text']+' '+l['content'] for l in j.get('lists',[]))+' '+(j.get('additionalPlain')or''))) for j in L if keys(j['text'])]
def SR(x):
    out=[];o=0
    try:
        while o<1500:
            r=J(f"https://api.smartrecruiters.com/v1/companies/{x}/postings?limit=100&offset={o}")
            for j in r['content']:
                k=keys(j['name'])
                if k: out.append(dict(src='sr',emp=x,id=j['id'],t=j['name'],loc=(j['location'].get('city')or'')+' '+(j['location'].get('region')or'')+' '+(j['location'].get('country')or''),upd=j['releasedDate'][:10],url=f"https://jobs.smartrecruiters.com/{x}/{j['id']}",k=k))
            o+=100
            if o>=r['totalFound']: break
    except Exception: pass
    return out
A=[]
with cf.ThreadPoolExecutor(20) as e:
    for f,l in((G,gh),(LV,lv),(SR,sr)):
        for r in e.map(f,dict.fromkeys(l)): A+=r
json.dump(A,open('hits.json','w'))
for k in P:
    m=[a for a in A if k in a['k']]; print(k,len(m),len({a['emp'] for a in m}),sorted({a['emp'] for a in m})[:25])
