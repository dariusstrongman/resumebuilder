# wages_table.py (1-1): the small table of federal wages that pay_guess.mjs uses, made from the yearly files of the Bureau of Labor Statistics (OEWS). The raw files stay out of the repo.
#   1. https://www.bls.gov/oes/tables.htm: download the newest "Metropolitan and nonmetropolitan area", "State" and "National" XLS zip files, unpack them into one folder
#   2. py -I scripts/job_feed/wages_table.py FOLDER YEAR server/job-feed/wages.json        (needs openpyxl)
# Kept: one number for each place, what the same work pays there against the whole US, in percent. Nothing else.
import csv, glob, json, math, os, re, sys
import openpyxl
folder, year, out = sys.argv[1:4]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def num(v):
    try: return float(v)
    except (TypeError, ValueError): return None
def read(name):
    areas = {}
    for f in glob.glob(os.path.join(folder, '**', name + '*.xlsx'), recursive=True):
        rows = openpyxl.load_workbook(f, read_only=True).worksheets[0].iter_rows(values_only=True); h = {str(n).upper(): i for i, n in enumerate(next(rows))}
        for r in rows:
            if r[h['I_GROUP']] != 'cross-industry' or r[h['O_GROUP']] not in ('total', 'detailed', 'broad'): continue
            pay = [num(r[h['A_' + p]]) or ((num(r[h['H_' + p]]) or 0) * 2080) for p in ('PCT10', 'PCT25', 'MEDIAN', 'PCT75', 'PCT90')]
            a = areas.setdefault(str(r[h['AREA']]), {'name': r[h['AREA_TITLE']], 'state': r[h['PRIM_STATE']], 'jobs': 0, 'pay': {}})
            if r[h['O_GROUP']] == 'total': a['jobs'] = num(r[h['TOT_EMP']]) or 0
            elif pay[2] and r[h['OCC_CODE']] not in a['pay']: a['pay'][r[h['OCC_CODE']]] = pay + [num(r[h['TOT_EMP']]) or 0]
    return areas
us = read('national')['99']['pay']; weight = {c: v[5] for c, v in us.items()}
def ratio(a, c): return a['pay'][c][2] / us[c][2] if c in a['pay'] and c in us else None
def whole(a):       # everything together, every occupation as heavy as it is in the US
    l = [(math.log(ratio(a, c)), weight[c] ** .5 * min(1, a['pay'][c][5] / 200)) for c in a['pay'] if ratio(a, c)]; return math.exp(sum(x * w for x, w in l) / max(1e-9, sum(w for _, w in l)))
places = {}
for p in csv.DictReader(open(os.path.join(root, 'supabase/seed/us_places.csv'), encoding='utf-8')): places.setdefault((p['name'].lower(), p['state']), (float(p['lat']), float(p['lon'])))
places[('san francisco', 'CA')] = (37.76, -122.44)
metros, lost = [], []
for a in read('MSA').values():
    if a['state'] in ('PR', 'VI', 'GU'): continue
    town, st = a['name'].rsplit(', ', 1); at = [places[(t, s)] for t in re.split(r'-+|/', town.lower()) for s in st.split('-') if (t, s) in places]
    whole_name = [places[(town.lower(), s)] for s in st.split('-') if (town.lower(), s) in places]; at = whole_name or at
    if not at: lost.append(a['name']); continue
    metros.append([re.split(r'-+|/', town)[0] if not whole_name else town, st.split('-')[0], round(a['jobs'] / 1000), [[round(x, 2), round(y, 2)] for x, y in at], round(whole(a) * 100)])
rural = {}
for a in read('BOS').values(): rural.setdefault(a['state'], []).append(a)
def together(l):    # the country parts of a state as one
    n = sum(a['jobs'] for a in l); pay = {}
    for c in {c for a in l for c in a['pay']}:
        v = [a['pay'][c] for a in l if c in a['pay']]; e = sum(x[5] for x in v) or 1; pay[c] = [sum(x[i] * (x[5] or 1) for x in v) / sum((x[5] or 1) for x in v) for i in range(5)] + [e]
    return {'pay': pay, 'jobs': n}
states = {a['state']: a for a in read('state').values()}
t = {'about': f'Made from the Occupational Employment and Wage Statistics survey, May {year}, Bureau of Labor Statistics, U.S. Department of Labor (public domain). Medians against the US in percent.', 'year': year, 'metros': metros, 'rural': {s: round(whole(together(l)) * 100) for s, l in sorted(rural.items())}, 'states': {s: round(whole(a) * 100) for s, a in sorted(states.items()) if s not in ('PR', 'VI', 'GU')}}
json.dump(t, open(out, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False); print(len(metros), 'metros,', len(rural), 'rural,', os.path.getsize(out), 'bytes; no coordinates for:', lost)
