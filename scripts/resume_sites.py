#!/usr/bin/env python3
"""Build ats-resume-sites.html: 30 ATS resume sites, compared (12-31). A DRAFT: noindex, in no sitemap, linked from no page.

  python3 scripts/resume_sites.py --write    write the page from SITES below
  python3 scripts/resume_sites.py --check    exit 1 if the page differs from SITES or breaks a rule

One list feeds the table, the entries and the ItemList, so the three always say the same. To confirm a price: open the page in `url`,
fill in the row, set `read` to that day. None means nobody opened the maker's page, and it prints "Not checked". Never fill it from a search result.
Bar, foot and side card are copied from best-jobscan-alternatives.html.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "ats-resume-sites.html"
URL = "https://www.atshack.com/ats-resume-sites.html"
TITLE = "30 ATS Resume Sites, Compared (US, 2027) | ATSHack"
H1 = "30 ATS resume sites, compared (US, 2027)."
DESC = "30 ATS resume sites grouped by need: the free part, the first charge, what renews and whether you sign up. Each price shows the day we read it."
DAY, ISO = "December 31, 2026", "2026-12-31"
D30, D25 = "December 30, 2026", "December 25, 2026"
NC = "Not checked"

GROUPS = [
    ("once", "Pay once", "Which sites sell one resume for a single payment?",
     "These seven take one payment that does not renew. The first charge runs from $1 to $25.99. Five sell finished resumes, by the piece or in packs. CVflow and Novoresume sell a pass to a builder, so you do the writing."),
    ("free", "Free builder", "Which resume builders have a useful free plan?",
     "Start here if you are writing a resume yourself. We read the free plan of four of these five, and each lets you make at least one resume without paying."),
    ("suite", "Subscription", "Which sites are subscription suites?",
     "These bundle templates, a builder and other tools behind a plan that renews. Read the “Then” column before you type in a card number: a trial of a few dollars can turn into $29.95."),
    ("apply", "Auto apply", "Which sites fill in or send applications?",
     "These fill in job forms or send applications for you. We could not open any of the five, so this group shows what each one is for and nothing else. Check the price, the daily limit and who presses “submit” on the maker’s own page."),
    ("check", "Checker", "Which sites only check a resume?",
     "These give a score or a list of missing words. You make the edits. A score is the site’s own: no employer sees it."),
]

# id, name, group, what it is for, free part, (short, sort value) first charge, then, all prices, url read, day read, sign-up, strength, weakness, our own page about it
SITES = [
 dict(id="applymate", name="ApplyMate", g="once", what="A resume and a cover letter written for each job, sold in packs.",
  free=NC, first="$9.99 + tax", n=9.99, then="Nothing renews", price="$9.99 for 10 resumes, $19.99 for 30, or $29.99 for a 3-month pass. Tax is extra.",
  url="https://apply-mate.com/", read=D30, sign="Yes", plus="A cover letter comes with every resume, and pack credits never expire.",
  minus="You get a PDF only, with no Word file. The smallest purchase is 10 resumes."),
 dict(id="atshack", name="ATSHack", g="once", ours=1, what="Rewrites the resume you have for one job posting and emails you the files.",
  free="Resume grade, job check, builder PDF", freelong="A 0 to 100 resume grade (5 a day), a check against one posting, and a PDF from the builder. No free tailored resume.",
  first="$1", n=1, then="Nothing renews", price="$1 for 1 resume or $5 for 10. A cover letter is $0.50 more on a single resume and included in the 10-pack. Pro is optional: $15 a month or $99 a year, and it renews.",
  url="/pricing.html", src="our pricing page", read=DAY, sign="No, except for Pro", plus="You can buy one resume without an account and get a PDF and a Word file.",
  minus="Upplai and Suited Resume give you a tailored resume free, and we do not. The paid rewrite needs a resume to start from, there is one plain look, and we do not send applications for you."),
 dict(id="cvflow", name="CVflow", g="once", what="A resume builder with cover letters and ATS checks, sold as a 7-day pass.",
  free="Builder, with a marked PDF", freelong="A free plan. Its PDF carries a watermark or the site’s branding.",
  first="$4.99 or $1.99", n=4.99, then="Nothing renews on the pass", price="$4.99 or $1.99 for 7 days, set by country. It also sells a monthly plan that renews.",
  url="https://cvflow.app/terms", read=D30, sign="Yes", plus="The pass covers both PDF and Word files and does not renew.", minus="Access ends after 7 days, so save your files before then."),
 dict(id="novoresume", name="Novoresume", g="once", what="A resume and cover letter builder with templates, sold as a 1-month pass.",
  free="Builder, with a marked PDF", freelong="A free plan. Its PDF carries the site’s branding or a watermark.",
  first="$25.99 + tax", n=25.99, then="Nothing renews on the pass", price="$25.99 plus tax for the 1 Month Pass.",
  url="https://novoresume.com/pricing", read=D30, sign="Yes", plus="The pass opens every template and ends without a second charge.", minus="It has the highest first charge in this group, and PDF is the only download it names."),
 dict(id="resumerewrite", name="resumerewrite.io", g="once", what="Rewrites a resume for one job.",
  free=NC, first="$3", n=3, then="Nothing renews", price="$3 for 1 resume, then $1 for each further job. Bundles are $7 for 3 and $19 for 10.",
  url="https://resumerewrite.io/", read=D30, sign="No for one, yes for bundles", plus="You can buy a single rewrite with no account and get a Word file.", minus="The first resume costs three times as much as at ATSHack or Suited Resume."),
 dict(id="suited-resume", name="Suited Resume", g="once", what="Tailors a resume to one job posting.",
  free="First tailored resume", freelong="The first tailored resume, after you verify your email.",
  first="$1", n=1, then="Nothing renews", price="$1 for 1 resume, $4 for 5, $12 for 20 or $25 for 50.",
  url="https://suitedresume.com/", read=D30, sign="Yes", plus="The first resume is free, and 5 for $4 is a small pack at a low price.", minus="PDF is the only download it names, and it does not say whether credits expire."),
 dict(id="upplai", name="Upplai", g="once", what="Scans a resume against a posting, then tailors it change by change.", ours_page="/vs-upplai.html",
  free="3 tailored resumes, 200 scans a month", freelong="3 tailored resumes with cover letters, and 200 scans a month. No card needed.",
  first="$5", n=5, then="Nothing renews", price="Packs from $5, $29 for 40 resumes, or $149 for lifetime use.",
  url="https://www.uppl.ai/pricing", read=D30, sign="Yes", plus="It explains each change and lets you keep or reject it, and its free part is large.", minus="Pack credits run out after one to two years."),

 dict(id="flowcv", name="FlowCV", g="free", what="A resume and cover letter builder.",
  free="1 resume, unlimited PDFs", freelong="One resume and one cover letter, with unlimited PDF downloads and no watermark.",
  first=NC, n=None, then=NC, price="We read the free plan only. Paid price: not checked.",
  url="https://flowcv.com/pricing", read=D30, sign=NC, plus="A clean PDF costs nothing and carries no watermark.", minus="It has no Word export."),
 dict(id="huntr", name="Huntr", g="free", what="A job tracker with a resume builder.", url="https://huntr.co/pricing"),
 dict(id="kickresume", name="Kickresume", g="free", what="A template builder with a large library of example resumes.", ours_page="/vs-kickresume.html",
  free="4 basic templates, unlimited downloads", freelong="4 basic resume templates with unlimited downloads. Students who prove their status get the paid plan free.",
  first="$24", n=24, then="$24 a month", price="$24 a month, $54 every 3 months or $96 a year.",
  url="https://www.kickresume.com/en/pricing/", read=D30, sign="Yes", plus="Free downloads are not limited, and students pay nothing.", minus="Only 4 of its 40 or more templates are free, and the ATS checker is on the paid plan."),
 dict(id="rezi", name="Rezi", g="free", what="A guided builder that puts a resume together section by section.", ours_page="/vs-rezi.html",
  free="1 resume, 3 PDF downloads", freelong="1 active resume and 3 PDF downloads. No card needed.",
  first="$29", n=29, then="$29 a month, or $149 once", price="$29 a month, $57 every 3 months, or $149 once for lifetime use.",
  url="https://www.rezi.ai/pricing", read=D30, sign="Yes", plus="The lifetime plan ends the monthly bill for people who will use it for years.", minus="Three free downloads go quickly if you change your resume for each job."),
 dict(id="teal", name="Teal", g="free", what="A resume builder and job tracker with a Chrome extension.", ours_page="/vs-teal.html",
  free="Unlimited resumes and job tracking", freelong="Unlimited resumes and job tracking, with a small number of writing credits.",
  first="$13", n=13, then="$13 every 7 days", price="$13 every 7 days, $29 every 30 days or $79 every 90 days. The yearly price, $179, was shown inside a free account on December 29, 2026.",
  url="https://www.tealhq.com/pricing", read=D30, sign="Yes", plus="You can run a whole search on the free plan if you write your own bullets.", minus="The free plan shows only the top 5 keywords for a job."),

 dict(id="enhancv", name="Enhancv", g="suite", what="A builder known for designed templates, with a resume checker.", ours_page="/vs-enhancv.html",
  free="7-day plan and a checker", freelong="A free checker, and a free plan that lasts 7 days with 12 section items and Enhancv branding.",
  first="$39", n=39, then="$39 a month", price="$39 a month, $69 every 3 months or $99 every 6 months.",
  url="https://enhancv.com/pricing/", read=D30, sign="Yes", plus="Its designed templates stand out when a person opens the file.", minus="Some templates use columns, which hiring software can misread."),
 dict(id="myperfectresume", name="MyPerfectResume", g="suite", what="A resume builder on a plan that renews.",
  free=NC, first=NC, n=None, then="A charge every 4 weeks", price="Price not checked. Company replies posted on BBB.org describe a 14-day trial, then a charge every 4 weeks.",
  url="https://www.bbb.org/us/pr/guaynabo/profile/resume-services/bold-llc-0633-90405674/complaints", src="company replies on BBB.org", read=D30, sign="Yes, for a paid plan", plus=NC, minus="A charge every 4 weeks means 13 a year, not 12."),
 dict(id="resume-genius", name="Resume Genius", g="suite", what="A resume builder on a trial that turns into a plan.",
  free="Text file only", freelong="A plain text download.", first="$2.95", n=2.95, then="$23.95 every 4 weeks after 14 days", price="$2.95 for 14 days, then $23.95 every 4 weeks. The yearly plan is $95.40.",
  url="https://resumegenius.com/pricing", read=D30, sign="Yes, for a paid plan", plus="It offers a full refund if you ask within 14 days.", minus="The free plan gives you plain text only, and the yearly plan renews too."),
 dict(id="resume-now", name="Resume Now", g="suite", what="A resume builder on a plan that renews.",
  free=NC, first=NC, n=None, then="A charge every 4 weeks", price="Price not checked. Company replies posted on BBB.org describe a 14-day trial, then a charge every 4 weeks.",
  url="https://www.bbb.org/us/pr/guaynabo/profile/resume-services/bold-llc-0633-90405674/complaints", src="company replies on BBB.org", read=D30, sign="Yes, for a paid plan", plus=NC, minus="A charge every 4 weeks means 13 a year, not 12."),
 dict(id="resume-co", name="Resume.co", g="suite", what="A resume builder. It is not the same company site as Resume.io.",
  free=NC, first="$1.95", n=1.95, then="$29.95 a month after 7 days", price="$1.95 for 7 days, then $29.95 a month.",
  url="https://resume.co/pricing", read=D30, sign="Yes, for a paid plan", plus="It offers a full refund within 14 days of purchase.", minus="The trial is short: the full price starts after 7 days."),
 dict(id="resume-io", name="Resume.io", g="suite", what="A resume builder on a trial that turns into a plan.",
  free="Text file only", freelong="A plain text download.", first="$2.95", n=2.95, then="$29.95 every 4 weeks after 7 days", price="$2.95 for 7 days, then $29.95 every 4 weeks.",
  url="https://resume.io/pricing", read=D30, sign="Yes, for a paid plan", plus="You can cancel from its contact page without logging in.", minus="The free plan gives you plain text only."),
 dict(id="resumenerd", name="ResumeNerd", g="suite", what="A resume builder on a subscription.",
  free=NC, first=NC, n=None, then=NC, price="Price not checked. We read its cancel page only.",
  url="https://www.resumenerd.com/how-to-cancel", read=D30, sign="Yes, for a paid plan", plus="You can cancel online, by phone or by email.", minus="We could not confirm what it costs."),
 dict(id="visualcv", name="VisualCV", g="suite", what="A resume builder with templates and an online resume page.", url="https://www.visualcv.com/"),
 dict(id="zety", name="Zety", g="suite", what="A guided builder with templates and examples.", ours_page="/vs-zety.html",
  free="Text file only", freelong="Build a resume and download it as plain text.", first="$1.95", n=1.95, then="$25.95 every 4 weeks after 14 days", price="$1.95 for 14 days, then $25.95 every 4 weeks. The yearly plan is $71.40.",
  url="https://web.archive.org/web/20261222135527/https://zety.com/pricing", src="a copy of its pricing page saved December 22, 2026", read=D25, sign="Yes", plus="The yearly plan works out to $5.95 a month.", minus="PDF and Word files need a paid plan, and both paid plans renew."),

 dict(id="aiapply", name="AIApply", g="apply", what="Sends job applications for you and has a resume builder.", url="https://aiapply.co/"),
 dict(id="jobcopilot", name="JobCopilot", g="apply", what="Finds matching jobs each day and applies to them.", url="https://jobcopilot.com/pricing/"),
 dict(id="lazyapply", name="LazyApply", g="apply", what="Fills in and sends applications on job boards.", url="https://lazyapply.com/"),
 dict(id="loopcv", name="LoopCV", g="apply", what="Searches job boards and applies to matching jobs.", url="https://www.loopcv.pro/pricing/"),
 dict(id="simplify", name="Simplify", g="apply", what="A browser tool that fills in job forms from your profile.", url="https://simplify.jobs/copilot"),

 dict(id="freesumes", name="Freesumes", g="check", what="A resume checker, next to free templates and a builder.", url="https://www.freesumes.com/ats-resume-checker/"),
 dict(id="jobscan", name="Jobscan", g="check", what="Compares a resume with a posting and reports what is missing.", ours_page="/vs-jobscan.html",
  free="5 scans a month", freelong="5 resume scans a month, a resume builder and a job tracker.", first="$49.95", n=49.95, then="$49.95 a month", price="$49.95 a month, or $89.95 every 3 months after a 7-day free trial.",
  url="https://app.jobscan.co/plan", read=D25, sign="Yes", plus="Its report explains why a resume falls short, not just the number.", minus="It has the highest monthly price we read for this page."),
 dict(id="resume-worded", name="Resume Worded", g="check", what="Scores a resume and points to weak bullets.", ours_page="/vs-resume-worded.html",
  free="Score out of 100", freelong="A resume score out of 100.", first="$49", n=49, then="$49 a month", price="$49 a month, $99 every 3 months or $229 a year.",
  url="https://www.resumeworded.com/get-pro.php", read=D30, sign="Yes", plus="It also reviews LinkedIn profiles.", minus="You need an account with a confirmed email before you see a score."),
 dict(id="skillsyncer", name="SkillSyncer", g="check", what="Lists the keywords a resume is missing for a posting.", ours_page="/vs-skillsyncer.html",
  free="2 job scans a week", freelong="1 resume and 2 job match scans a week. Students with a .edu email get the paid plan free for a year.", first="$14.95", n=14.95, then="$14.95 a month", price="$14.95 a month or $34.86 every 3 months.",
  url="https://skillsyncer.com/pricing", read=D30, sign="Yes", plus="Unlimited scans cost less than a third of Jobscan’s monthly price.", minus="Two free scans a week run out fast in an active search."),
]
for s in SITES:
    s["open"] = "read" in s
    if not s["open"]:
        s.update(free=NC, first=NC, n=None, then=NC, price=NC + ".", sign=NC, plus=NC, minus=NC)

FAQ = [
 ("What is an ATS resume site?", "A site that helps you write, tailor or check a resume so that hiring software can read it. An ATS, or applicant tracking system, is the software an employer uses to collect applications. This page is for job seekers and does not list the systems employers buy."),
 ("Which site is cheapest for one resume?", "Upplai gives you 3 tailored resumes free and Suited Resume gives you the first one free, both with an account. After that, ATSHack and Suited Resume charge $1 for one. To build a plain resume yourself, FlowCV has a free plan with unlimited PDF downloads (checked December 30, 2026)."),
 ("Which sites need no sign-up?", "Of the sites we could read, ATSHack and resumerewrite.io sell a single resume without an account. You give ATSHack an email so we can send the files. ATSHack’s resume grade needs no account or email. We could not check the sign-up rule at FlowCV and eight others."),
 ("Can any of these sites get my resume past every ATS?", "No. Each employer sets up its own system, and no outside site can see those settings. A plain layout, standard headings and true wording from the posting are what you control."),
]
E = html.escape



def table():
    rows = []
    label = {g[0]: g[1] for g in GROUPS}
    order = {g[0]: i for i, g in enumerate(GROUPS)}
    for i, s in enumerate(SITES):
        ours = ' <span class="ls-ours">Ours</span>' if s.get("ours") else ""
        cell = lambda v: f'<span class="ls-nc">{v}</span>' if v == NC else E(v, quote=False)
        rows.append(f'<tr data-i="{i}" data-need="{order[s["g"]]}" data-price="{"" if s["n"] is None else s["n"]}">'
                    f'<th scope="row"><a href="#{s["id"]}">{E(s["name"]).replace("rewrite.io", "rewrite<wbr>.io").replace("PerfectR", "Perfect<wbr>R")}</a>{ours}</th><td class="ls-x">{label[s["g"]]}</td><td class="ls-x ls-f">{cell(s["free"])}</td>'
                    f'<td>{cell(s["first"])}</td><td>{cell(s["then"])}</td><td class="ls-x">{cell(s["sign"])}</td></tr>')
    head = "".join(f'<th scope="col"{c}{a}>{h}</th>' for h, c, a in [
        ('<button type="button" data-k="name">Site<i aria-hidden="true"></i></button>', "", ""),
        ('<button type="button" data-k="need">Good for<i aria-hidden="true"></i></button>', ' class="ls-x"', ' aria-sort="ascending"'),
        ("Free part", ' class="ls-x ls-f"', ""),
        ('<button type="button" data-k="price">First charge<i aria-hidden="true"></i></button>', "", ""),
        ("Then", "", ""), ("Sign-up", ' class="ls-x"', "")])
    return (f'<table class="ls-t" id="sites"><caption>All 30 sites. They start grouped by need, then A to Z. Select a heading with an arrow to sort.</caption>'
            f'<thead><tr>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table><p class="sr" role="status" id="lsSay"></p>')


def entry(s):
    row = lambda k, v: f"<div><dt>{k}</dt><dd>{v}</dd></div>"
    t = lambda v: E(v, quote=False)
    link = s["url"] if s["url"].startswith("/") else s["url"]
    rel = "" if link.startswith("/") else ' rel="noopener"'
    host = s.get("src") or re.sub(r"^https?://(www\.)?", "", link).rstrip("/")
    if s["open"]:
        read = f'<a href="{E(link)}"{rel}>{t(host)}</a>, {s["read"]}'
        read = f'Read on {read}.' if "src" not in s or s.get("ours") else f'Read in {read}.'
        price = f'{t(s["price"])} <span class="ls-src">{read}</span>'
        what = t(s["what"])
    else:
        price = f'{NC}. <span class="ls-src">Look here before you pay: <a href="{E(link)}"{rel}>{t(host)}</a></span>'
        what = t(s["what"]) + f' <span class="ls-src">From its listing in search results, {DAY}. We could not open the site.</span>'
    ours = ' <span class="ls-ours">Ours</span>' if s.get("ours") else ""
    more = f'<p class="ls-more"><a href="{s["ours_page"]}">{t(s["name"])} vs ATSHack</a></p>' if s.get("ours_page") else ""
    return (f'<section class="ls-s" id="{s["id"]}"><h3>{t(s["name"])}{ours}</h3><dl>' + row("For", what) + row("Free part", t(s.get("freelong", s["free"]))) + row("Price", price)
            + row("Sign-up", t(s["sign"])) + row("Strength", t(s["plus"])) + row("Weakness", t(s["minus"])) + f"</dl>{more}</section>")


CSS = """.phead--solo{padding-bottom:56px}.ls-sec{padding:clamp(36px,4vw,56px) 0 0}.ls-jump{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 22px;padding:0;list-style:none}
.ls-jump a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:12px;background:#fff;color:var(--field);font-weight:600;text-decoration:none}.ls-jump a:hover{border-color:var(--field)}
.ls-t{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;font-size:15.5px;line-height:1.4}
.ls-t caption{text-align:left;padding:0 0 12px;color:var(--ink-2);font-size:16px}
.ls-t th,.ls-t td{padding:12px 14px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line);overflow-wrap:break-word}.ls-t tbody tr:last-child>*{border-bottom:0}
.ls-t thead th{background:var(--field);color:#fff;font-weight:700;vertical-align:middle;height:52px;padding-block:0}
.ls-t thead button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-height:52px;cursor:pointer}.ls-t thead button:focus-visible{outline:3px solid var(--focus);outline-offset:-3px}
.ls-t i{flex:none;width:9px;height:14px;background:linear-gradient(#fff,#fff) 0 0/0 0 no-repeat;position:relative;opacity:.55}.ls-t i::before,.ls-t i::after{content:"";position:absolute;left:0;border:4.5px solid transparent}
.ls-t i::before{top:-3px;border-bottom-color:#fff}.ls-t i::after{bottom:-3px;border-top-color:#fff}.ls-t [aria-sort] i{opacity:1}.ls-t [aria-sort=ascending] i::after,.ls-t [aria-sort=descending] i::before{visibility:hidden}
.ls-t tbody a{color:var(--field);font-weight:700;text-underline-offset:4px;text-decoration-color:rgba(11,31,58,.35)}
.ls-t th:nth-child(1){width:19%}.ls-t th:nth-child(2){width:13%}.ls-t th:nth-child(3){width:21%}.ls-t th:nth-child(4){width:14%}.ls-t th:nth-child(5){width:18%}
.ls-nc,.ls-src{color:var(--ink-2)}.ls-src{display:block;font-size:15px}.ls-ours{display:inline-block;padding:3px 8px;border-radius:6px;background:var(--field);color:#fff;font:700 12px/1.2 var(--f-text);vertical-align:2px}
.ls-note{margin:14px 0 0;color:var(--ink-2);font-size:16px;max-width:52em}
.prose .ls-s{border:1px solid var(--line);border-radius:14px;background:#fff;padding:20px 22px;margin:0 0 16px;scroll-margin-top:96px}.prose .ls-s h3{margin:0 0 10px;font-size:21px}
.ls-s dl{margin:0;font-size:16.5px;line-height:1.5}.ls-s dl>div{display:grid;grid-template-columns:104px minmax(0,1fr);gap:14px;padding:7px 0;border-top:1px solid var(--line)}.ls-s dt{font-weight:700;color:var(--kick)}.ls-s dd{margin:0;overflow-wrap:break-word;min-width:0}.prose .ls-more{margin:10px 0 0;font-size:16px}
@media (max-width:1000px){.ls-x.ls-f{display:none}.ls-t th:nth-child(1){width:25%}.ls-t th:nth-child(2){width:19%}.ls-t th:nth-child(4){width:18%}.ls-t th:nth-child(5){width:21%}}
@media (max-width:760px){.ls-x{display:none}.ls-t{font-size:14.5px}.ls-t th,.ls-t td{padding:11px 10px}.ls-t th:nth-child(1){width:38%}.ls-t th:nth-child(4){width:29%}.ls-t th:nth-child(5){width:33%}.ls-t thead button{gap:6px}
.prose .ls-s{padding:16px}.ls-s dl>div{grid-template-columns:82px minmax(0,1fr);gap:10px}}"""

JS = """(function(){var t=document.getElementById('sites');if(!t)return;var b=t.tBodies[0],say=document.getElementById('lsSay');
t.tHead.addEventListener('click',function(e){var x=e.target.closest('button');if(!x)return;var th=x.closest('th'),k=x.dataset.k,up=th.getAttribute('aria-sort')!=='ascending';
var r=[].slice.call(b.rows),v={name:function(a){return a.cells[0].firstChild.textContent.toLowerCase()},need:function(a){return +a.dataset.need},price:function(a){return a.dataset.price===''?null:+a.dataset.price}}[k];
r.sort(function(p,q){var a=v(p),c=v(q);if(a===null||c===null)return a===c?p.dataset.i-q.dataset.i:a===null?1:-1;return (a<c?-1:a>c?1:0)*(up?1:-1)||p.dataset.i-q.dataset.i});
[].forEach.call(t.tHead.querySelectorAll('[aria-sort]'),function(h){h.removeAttribute('aria-sort')});th.setAttribute('aria-sort',up?'ascending':'descending');
var y=scrollY;b.append.apply(b,r);if(scrollY!==y)scrollTo({top:y,behavior:'instant'});
say.textContent='Sorted by '+x.textContent.toLowerCase()+(k==='price'?(up?', lowest first':', highest first')+'. Prices we did not check come last.':'.')})})();"""


def build():
    base = (ROOT / "best-jobscan-alternatives.html").read_text(encoding="utf-8")
    priced = sum(s["n"] is not None for s in SITES)
    unread = [s["name"] for s in SITES if not s["open"]]
    lead = (f"There is no single best one, so this list is grouped by what you need. For one tailored resume, the first charge starts at $1. For a free builder, start with FlowCV or Teal. "
            f"We have a dated price for {priced} of the 30. The rest say “Not checked”. ATSHack is ours, so it is marked and gets the same questions.")
    crumb = "ATS resume sites"
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(
            [("Home", "https://www.atshack.com/"), ("Compare", "https://www.atshack.com/compare/"), (crumb, URL)])]},
        None,
        {"@type": "ItemList", "name": "30 ATS resume sites, compared (US, 2027)", "numberOfItems": len(SITES), "itemListOrder": "https://schema.org/ItemListUnordered",
         "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": s["name"], "url": f"{URL}#{s['id']}"} for i, s in enumerate(SITES)]},
        {"@type": "FAQPage", "url": URL, "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]}
    old = json.loads(re.search(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', base, re.S).group(1))
    art = next(x for x in old["@graph"] if x["@type"] == "Article")
    art.update(url=URL, description=DESC, headline=H1, mainEntityOfPage=URL, dateModified=ISO)
    ld["@graph"][1] = art

    head, rest = base.split("<main", 1)
    head = re.sub(r"<title>.*?</title>", f"<title>{TITLE}</title>", head)
    head = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*', lambda m: m.group(1) + E(DESC), head)
    head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + E(TITLE), head)
    head = head.replace("https://www.atshack.com/best-jobscan-alternatives.html", URL)
    head = re.sub(r'(<script type="application/ld\+json"[^>]*>).*?</script>', lambda m: m.group(1) + json.dumps(ld, ensure_ascii=False, separators=(",", ":")) + "</script>", head, flags=re.S)
    head = head.replace('<meta name="description"', '<meta name="robots" content="noindex, follow"><meta name="description"', 1)
    head = head.replace('<link rel="stylesheet" href="/assets/ats-site.css">', '<link rel="stylesheet" href="/assets/ats-site.css"><style>' + CSS + "</style>", 1)

    toc = []
    body = []

    def h2(i, text):
        toc.append((i, text))
        body.append(f'<h2 id="{i}">{text}</h2>')
    for g, _, q, intro in GROUPS:
        h2("group-" + g, q)
        body.append(f"<p>{intro}</p>" + "".join(entry(s) for s in SITES if s["g"] == g))
    h2("how-we-compared", "How did we put this list together?")
    body.append("<ul><li><strong>Which sites:</strong> ones we already compare, plus ones that came up when we searched for resume builders, checkers and auto apply tools. This is not a list of every site.</li>"
                "<li><strong>Prices:</strong> read on the page named in each entry, on the day shown. Zety’s comes from a saved copy. Prices change, so confirm before you pay.</li>"
                f"<li><strong>Not checked:</strong> we could not open {', '.join(unread[:-1])} or {unread[-1]}. Their entries say what each is for and nothing more.</li>"
                "<li><strong>Strengths and weaknesses:</strong> our reading of each plan. We did not run one resume through all 30, so nothing here ranks how good the results are.</li>"
                "<li><strong>Order:</strong> A to Z inside each group. The links to other sites are plain links, and we earn nothing from them.</li>"
                "<li><strong>Our interest:</strong> we make ATSHack and earn money when you buy it.</li></ul>")
    h2("before-you-pay", "What should you check before you pay?")
    body.append("<ul><li><strong>The second charge.</strong> Look for the word “then” next to a low price.</li><li><strong>The file.</strong> Some free plans give you plain text, and some paid ones give you a PDF but no Word file.</li>"
                "<li><strong>The end date.</strong> Passes end, and some pack credits expire.</li></ul>"
                '<p>More detail: <a href="/pay-once-resume-tools.html">resume tools you pay for once</a>, <a href="/ats-resume-checker-no-sign-up.html">an ATS check with no sign-up</a> and <a href="/cancel-resume-subscription.html">how to cancel a resume builder</a>.</p>')
    h2("questions", "Questions")
    body.append("".join(f'<details id="inner-disclosure-{i + 1}"><summary>{q}</summary><div><p>{a}</p></div></details>' for i, (q, a) in enumerate(FAQ)))
    rail = re.search(r'<div class="cta-card cta-card--img">.*?</div></aside>', rest, re.S).group(0)
    tail = rest[rest.index('<section class="sec" aria-labelledby="close-h">'):]
    # the fade-in script is left out: nothing on this page moves by itself
    tail = re.sub(r"<script>\(function\(\)\{\s*var rm=matchMedia.*?</script>", "", tail, flags=re.S).replace("<script src=\"/assets/account-menu.js\"", f"<script>{JS}</script><script src=\"/assets/account-menu.js\"")
    main = (f'<main id="main"><section id="first" class="phead phead--solo" aria-labelledby="h1"><div class="wrap phead__in"><div><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li>'
            f'<li><a href="/compare/">Compare</a></li><li aria-current="page">{crumb}</li></ol></nav><h1 id="h1">{H1}</h1><p class="lead">{lead}</p>'
            f'<p class="page-updated">By <a href="/about.html">ATSHack</a> · Updated <time itemprop="dateModified" datetime="{ISO}">{DAY}</time><span class="pu-dot"> · </span><a href="/about.html#ck-h">How we check</a></p></div></div></section>'
            f'<section class="ls-sec" aria-label="All 30 sites"><div class="wrap"><ul class="ls-jump">' + "".join(f'<li><a href="#group-{g[0]}">{g[1]}</a></li>' for g in GROUPS)
            + f'</ul>{table()}<p class="ls-note">“First charge” is the smallest amount you can pay to start. “Then” is what follows if you do nothing. Prices checked between December 25 and {DAY}. Each entry below shows its own day and page.</p></div></section>'
            f'<section class="sec" aria-label="The sites, one by one" style="padding-top:8px"><div class="wrap"><div class="read"><article class="prose read__main">{"".join(body)}</article><aside class="rail"><nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>'
            + "".join(f'<li><a href="#{i}">{x}</a></li>' for i, x in toc) + f"</ol></nav>{rail}</div></div></section>")
    return head + main + tail


def check(page):
    bad = []
    if len(SITES) != 30 or len({s["id"] for s in SITES}) != 30:
        bad.append("not 30 different sites")
    keys = [([g[0] for g in GROUPS].index(s["g"]), s["name"].lower()) for s in SITES]
    if keys != sorted(keys):
        bad.append("not A to Z inside each group")
    for s in SITES:
        if s["n"] is not None and not s.get("read"):
            bad.append(f"{s['name']}: a price without the day it was read")
        for f in ("free", "first", "then", "sign"):
            if len(s[f]) > 45:
                bad.append(f"{s['name']}: {f} is too long for the table")
    if 'content="noindex' not in page:
        bad.append("the draft lost its noindex")
    for f in ROOT.glob("sitemap*.xml"):
        if PAGE.name in f.read_text(encoding="utf-8"):
            bad.append(f"the draft is in {f.name}")
    text = re.sub(r"<[^>]+>", "", re.sub(r"<(script|style).*?</\1>", "", page, flags=re.S))
    for ld in json.loads(re.search(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S).group(1))["@graph"]:
        for q in ld.get("mainEntity", []):
            if q["name"] not in text or q["acceptedAnswer"]["text"] not in text:
                bad.append("markup differs from the page: " + q["name"])
    return bad


if __name__ == "__main__":
    out = build()
    if "--write" in sys.argv:
        PAGE.write_text(out, encoding="utf-8")
    problems = check(out) + ([] if PAGE.exists() and PAGE.read_text(encoding="utf-8") == out else ["the page is not what this script builds; run --write"])
    print("\n".join(problems) or f"RESUME SITES: OK ({len(SITES)} sites, {sum(s['n'] is not None for s in SITES)} with a price, {sum(not s['open'] for s in SITES)} not opened)")
    sys.exit(bool(problems))
