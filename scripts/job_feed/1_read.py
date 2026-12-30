"""1_read.py (12-30): the one daily read of the open job list (Stapply dataset, github.com/kalil0321/ats-scrapers).

Rights: Stapply's own rights are CC0 (https://www.stapply.ai/terms#dataset). The posting text belongs to the employers: it is read here only to find
what a job asks for (2_trim.mjs) and is never shown on our pages.

    py scripts/job_feed/1_read.py [--dir .job-feed] [--days 60] [--only lever,workday]

Reads only the columns below and only US rows that are not stale, one source file at a time. The manifest's checksum of each file is its version:
a source whose checksum we already have is not read again. A source that fails or shrinks by more than half keeps yesterday's rows, and is named in
state.json under "kept_old", which makes the run end with exit code 3 so somebody is told. Never deletes yesterday's data before today's is complete.
"""
import argparse, json, os, sys, time, urllib.request

import duckdb

BASE = 'https://storage.stapply.ai/jobs/v1/'
# Company hiring systems and companies' own sites. Left out on purpose: job boards (ycombinator, wellfound, weworkremotely, getonbrd, mercor, ...),
# icims and jibe (stopped in the source since 12-17: add them back when they run again), sources that need a credit line or are not in the U.S. (eures, taiwanjobs, teaching_vacancies, bundesagentur, jobbankca, ...).
SOURCES = ('workday oracle phenom careerplug paycom greenhouse paylocity successfactors ukg apploi adp talentbrew smartrecruiters jazzhr applitrack dayforce paycor hireology '
           'workable lever ashby manatal bamboohr eightfold neogov clearcompany breezy isolved_hire applicantpro paradox betterteam avature zoho_recruit taleo_enterprise '
           'hiringthing paradox_olivia jobvite catsone career_site recruiterflow rippling cornerstone teamtailor edjoin pageup amazon peopleadmin brassring crelate pinpoint '
           'applicantstack taleo tesla recruiterbox gem recruitee apple hiretrue comeet gr8people gusto jobscore google meta').split()

ap = argparse.ArgumentParser()
ap.add_argument('--dir', default='.job-feed')
ap.add_argument('--days', type=int, default=60)
ap.add_argument('--only', default='')
a = ap.parse_args()
os.makedirs(a.dir + '/raw', exist_ok=True)
state_file = a.dir + '/state.json'
state = json.load(open(state_file)) if os.path.exists(state_file) else {'sources': {}}
state['kept_old'] = []

try:
    m = json.load(urllib.request.urlopen(BASE + 'manifest.json', timeout=60))
except Exception as e:
    sys.exit(f'STOP: the list could not be reached ({e}). Yesterday\'s jobs stay.')
state['generated_at'] = m['generated_at']

c = duckdb.connect()
c.execute(f"INSTALL httpfs; LOAD httpfs; SET memory_limit='3GB'; SET threads=4; SET temp_directory='{a.dir}/tmp'; SET http_timeout=120000; SET preserve_insertion_order=false")
names = [s for s in SOURCES if not a.only or s in a.only.split(',')]
start = time.time()
for name in names:
    f, old = m['by_ats'].get(name), state['sources'].get(name)
    if not f:
        state['kept_old'].append(name + ': not in the list today')
        continue
    if old and old['sha'] == f['parquet_sha256'] and old['days'] == a.days:
        continue
    out, new = f'{a.dir}/raw/{name}.parquet', f'{a.dir}/raw/{name}.part'
    if old and f['rows'] < old['all'] * .5:
        state['kept_old'].append(f"{name}: {f['rows']} rows, was {old['all']}")
        continue
    try:
        c.execute(f"""COPY (SELECT global_id, title, company, ats_type, location, is_remote, salary_min, salary_max, salary_currency, salary_period,
              try_cast(posted_at AS timestamptz) AS posted, try_cast(application_deadline AS timestamptz) AS deadline, coalesce(apply_url, url) AS apply_url, url, employment_type, left(description, 15000) AS body
            FROM read_parquet('{f['parquet']}')
            WHERE country_iso = 'US' AND NOT coalesce(try_cast(is_stale AS boolean), false) AND title IS NOT NULL AND company IS NOT NULL
              AND (try_cast(posted_at AS timestamptz) IS NULL OR try_cast(posted_at AS timestamptz) > now() - INTERVAL {a.days} DAY)
          ) TO '{new}' (FORMAT parquet, COMPRESSION zstd)""")
        rows = c.execute(f"SELECT count(*) FROM read_parquet('{new}')").fetchone()[0]
        os.replace(new, out)
        state['sources'][name] = {'sha': f['parquet_sha256'], 'days': a.days, 'all': f['rows'], 'us': rows}
        print(f"{name:18} {rows:9,} US rows of {f['rows']:,}  {time.time() - start:6.0f} s", flush=True)
    except Exception as e:
        state['kept_old'].append(f'{name}: {str(e)[:120]}')
        if os.path.exists(new):
            os.remove(new)
    json.dump(state, open(state_file, 'w'), indent=1)
json.dump(state, open(state_file, 'w'), indent=1)
print('US rows', f"{sum(s['us'] for s in state['sources'].values()):,}", '| kept from an earlier day:', state['kept_old'] or 'none')
sys.exit(3 if state['kept_old'] else 0)
