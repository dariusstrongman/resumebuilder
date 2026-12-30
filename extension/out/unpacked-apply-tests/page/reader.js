// Finds the job posting that is showing on this page right now. It reads the page and changes nothing.
// Order: schema.org JobPosting data, the job board's own layout, the main text of the page, the text the person selected.
// The answer has a state: 'found' (sure), 'check' (show it for a fix first) or 'none'.
globalThis.jobReader = (() => {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'BUTTON', 'INPUT',
    'SELECT', 'TEXTAREA', 'NAV', 'FOOTER', 'DIALOG', 'IMG', 'PICTURE', 'HEAD', 'TAILOR-BUTTON', 'TAILOR-NOTE']);
  const PARAGRAPH = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'DL', 'TABLE', 'SECTION', 'ARTICLE', 'BLOCKQUOTE', 'PRE', 'HR']);
  const LINE = new Set(['DIV', 'LI', 'TR', 'DT', 'DD', 'MAIN', 'HEADER', 'ASIDE', 'FORM', 'FIGURE', 'FIGCAPTION', 'ADDRESS', 'DETAILS', 'SUMMARY']);
  const MAX_NODES = 250000;   // a list of hundreds of jobs can be 60,000 on its own

  const tidy = (value) => String(value ?? '').replace(/[\u200b\ufeff\u00ad]/g, '').replace(/[^\S\n]+/g, ' ').trim();
  const oneLine = (value) => tidy(value).replace(/\s+/g, ' ');
  const plain = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  // Japanese, Chinese and Korean say the same in fewer characters
  const weight = (text) => text.length + 1.5 * (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length || 0);
  const seen = (element) => !!element && (element.checkVisibility
    ? element.checkVisibility({ visibilityProperty: true }) : element.getClientRects().length > 0);

  const APPLY = /^submit (a |your |my )?(resume|cv|application)$|^(easy |quick )?apply( now| here| today| online| for .{1,60}| on .{1,40}| with .{1,40})?$|^(jetzt |online )?bewerben$|^(postular|inscribirme|solicitar|aplicar)( ahora)?$|^postuler$|^candidat(ar|e)-se$|^candidati( ora)?$|^solliciteer( nu)?$|^aplikuj( teraz)?$|\u5fdc\u52df\u3059\u308b|\u7533\u8bf7\u804c\u4f4d|\u6295\u9012\u7b80\u5386|\uc9c0\uc6d0\ud558\uae30/i;

  // ---- a part of the page as text: paragraphs, line breaks and bullets stay ----
  function textOf(root, live = true, skip = '') {
    let out = '';
    let nodes = 0;
    // blocks inside blocks share one break instead of adding up
    const gap = (lines) => {
      if (!lines) return;
      let have = 0;
      let at = out.length - 1;
      for (; at >= 0 && (out[at] === ' ' || out[at] === '\n'); at--) if (out[at] === '\n') have++;
      if (at >= 0 && have < lines) out += '\n'.repeat(lines - have);
    };
    const walk = (node, keepBreaks) => {
      if (++nodes > MAX_NODES) return;
      if (node.nodeType === 3) {
        out += keepBreaks ? node.data : node.data.replace(/\s+/g, ' ');
        return;
      }
      if (node.nodeType !== 1 && node.nodeType !== 11) return;
      const tag = node.nodeType === 1 ? node.tagName.toUpperCase() : '';
      let block = PARAGRAPH.has(tag) ? 2 : LINE.has(tag) ? 1 : 0;
      if (tag) {
        if (SKIP.has(tag) || (skip && node.matches(skip))) return;
        if (tag === 'BR') { out += '\n'; return; }
        if (tag === 'A' && live && APPLY.test(oneLine(node.textContent))) return;
        if (node !== root) {
          if (node.hidden || /(^|[\s_-])(visually-?hidden|sr-only|a11y-text)([\s_-]|$)/i.test(node.getAttribute('class') || '')) return;
          // an application form is not part of the posting (a form around the whole page is)
          if (tag === 'FORM' && !node.querySelector('h1') && node.querySelector('input[type=email],input[type=tel],input[type=file]')) return;
        }
        keepBreaks = tag === 'PRE' || keepBreaks;
        if (live) {
          const style = getComputedStyle(node);
          if (style.display === 'none' || style.visibility === 'hidden') return;
          keepBreaks = /^(pre|break-spaces)/.test(style.whiteSpace);
          if (!block && /^(block|flex|grid|list-item|table)$/.test(style.display)) block = 1;
        }
      }
      gap(block);
      if (tag === 'LI') out += '- ';
      for (const child of (node.shadowRoot || node).childNodes) walk(child, keepBreaks);
      if (tag === 'TD' || tag === 'TH') out += ' ';
      gap(block);
    };
    walk(root, false);
    return out.replace(/[\u200b\ufeff\u00ad\r]/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n')
      .replace(/(^|\n)(?:- )*[-\u2022\u00b7\u25cf\u25aa\u2023]? ?\n+(?=\S)/g, (all, start) => all.trim() ? start + '- ' : all)   // a bullet and its text on one line
      .replace(/(^|\n)- [\u2022\u00b7\u25cf\u25aa\u2023-] ?/g, '$1- ').replace(/(^|\n)-(?= ?(\n|$))/g, '$1')
      .replace(/(^|\n)[\u2022\u25cf\u25aa\u25e6\u2023\u2219-](?=[\p{L}\p{N}])/gu, '$1- ')
      .replace(/^(?=[\s\S]*(?:^|\n)1[.)]?\n[\s\S]*\n2[.)]?\n[\s\S]*\n3[.)]?\n)[\s\S]*$/, (all) => all.replace(/(^|\n)(\d{1,2})[.)]?\n+(?=\S)/g, '$1$2. '))   // a number and its text on one line
      .replace(/\n{3,}/g, '\n\n').trim();
  }

  function htmlToText(html) {
    let value = String(html ?? '');
    const inert = (source) => {
      try { return new DOMParser().parseFromString(source, 'text/html').body; } catch (_) { return null; }
    };
    if (!/<[a-z!/]/i.test(value) && /&lt;\/?[a-z]/i.test(value)) value = inert(value)?.textContent ?? value;   // HTML that was escaped once more
    if (!/<[a-z!/]/i.test(value)) return tidy((/&[a-z#\d]+;/i.test(value) && inert(value.replace(/\r?\n/g, '&#10;'))?.textContent) || value).replace(/\n{3,}/g, '\n\n');
    const body = inert(value);
    return body ? textOf(body, false) : tidy(value.replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' '));
  }

  // ---- 1. schema.org JobPosting ----
  const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
  const isPosting = (item) => list(item?.['@type']).some((type) => /(^|\/|:)JobPosting$/.test(type));

  function parseLoose(source) {
    const body = source.replace(/^\s*(?:<!--|\/\*\s*<!\[CDATA\[\s*\*\/)|(?:-->|\/\*\s*\]\]>\s*\*\/)\s*$/g, '').trim().replace(/;$/, '');
    try { return JSON.parse(body); } catch (_) {}
    try { return JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' ')); } catch (_) { return null; }   // raw line breaks inside a value
  }

  function placeOf(posting) {
    const places = list(posting.jobLocation).map((spot) => {
      const address = spot?.address ?? spot;
      if (typeof address === 'string') return oneLine(address);
      const name = (part) => oneLine(typeof part === 'object' ? part?.name : part);
      const city = name(address?.addressLocality), region = name(address?.addressRegion), country = name(address?.addressCountry);
      return [...new Set([city, region, country.length > 3 || !region ? country : ''].filter(Boolean))].join(', ');
    }).filter(Boolean);
    if (/TELECOMMUTE/i.test(posting.jobLocationType || '')) places.unshift('Remote');
    return [...new Set(places)].slice(0, 3).join('; ').slice(0, 140);
  }

  function structured() {
    const found = [];
    let steps = 0;
    const visit = (item) => {
      if (!item || typeof item !== 'object' || ++steps > 5000) return;
      if (Array.isArray(item)) return item.forEach(visit);
      if (isPosting(item)) {
        const org = list(item.hiringOrganization)[0];
        found.push({
          title: htmlToText(oneLine(list(item.title ?? item.name)[0])), company: htmlToText(oneLine(typeof org === 'object' ? org?.name : org)),
          place: placeOf(item), text: htmlToText(list(item.description)[0])
        });
        return;
      }
      for (const name of ['@graph', 'mainEntity', 'itemListElement', 'item']) visit(item[name]);
    };
    for (const script of document.querySelectorAll('script[type*="ld+json" i]')) {
      if (script.textContent.includes('JobPosting')) visit(parseLoose(script.textContent));
    }
    for (const item of document.querySelectorAll('[itemtype$="schema.org/JobPosting"]')) {
      if (!seen(item)) continue;
      const part = (name) => item.querySelector(`[itemprop="${name}"]`);
      const org = part('hiringOrganization');
      const orgName = org?.querySelector('[itemprop="name"]') || org;
      const spot = part('jobLocation');
      const spots = ['addressLocality', 'addressRegion'].map((name) => spot?.querySelector(`[itemprop="${name}"]`)).map((el) => oneLine(el?.content || el?.textContent));
      const text = part('description');
      if (text) found.push({
        title: oneLine(part('title')?.textContent), company: oneLine(orgName?.content || orgName?.textContent),
        place: [...new Set(spots.filter(Boolean))].join(', '), text: text.content ? htmlToText(text.content) : textOf(text), onPage: true
      });
    }
    return found.filter((job) => job.text.length >= 50);
  }

  // ---- 2. job boards ----
  const first = (selectors, scope = document) => {
    for (const selector of selectors || []) {
      for (const element of scope.querySelectorAll(selector)) if (seen(element) && element.textContent.trim()) return element;
    }
    return null;
  };
  const param = (name) => new URLSearchParams(location.search).get(name) || '';
  const fromTitle = (pattern) => oneLine(document.title.replace(/^\(\d+\+?\)\s*/, '').match(pattern)?.[1]);
  const logoName = (selector) => oneLine(document.querySelector(selector)?.alt).replace(/\s*\blogo$/i, '');

  // A person moves through many jobs on the first six, so a page with a list never falls back to a guess there.
  const BOARDS = [
    {
      id: 'linkedin', host: /(^|\.)linkedin\.com$/, many: true, path: /^\/jobs(\/|$)/,
      panel: ['.jobs-search__job-details--container', '.scaffold-layout__detail', '.two-pane-serp-page__detail-view', '.jobs-details'],
      title: ['.job-details-jobs-unified-top-card__job-title', '.jobs-unified-top-card__job-title', '.top-card-layout__title', '.topcard__title'],
      titleFrom: () => {
        const id = param('currentJobId') || location.pathname.match(/(\d{5,})\/?$/)?.[1];
        const link = id && [...document.querySelectorAll(`a[href*="/jobs/view/${id}"]`)].filter((a) => seen(a) && a.textContent.trim()).pop();
        return oneLine(link?.textContent) || (/\/jobs\/view\//.test(location.pathname) ? fromTitle(/^(.+?) \| .+\| LinkedIn$/) : '');
      },
      company: ['.job-details-jobs-unified-top-card__company-name', '.jobs-unified-top-card__company-name', '.topcard__org-name-link', '.topcard__flavor'],
      place: ['.topcard__flavor--bullet'],
      companyFrom: () => (/\/jobs\/view\//.test(location.pathname) ? fromTitle(/^.+? \| (.+?) \| LinkedIn$/) : ''),
      text: ['#job-details', '.jobs-description__content', '.jobs-box__html-content', '[componentkey^="JobDetails_AboutTheJob"]',
        '.show-more-less-html__markup', '.description__text', '[data-testid="expandable-text-box"]'],
      drop: /^about the job\n+/i
    },
    {
      id: 'indeed', host: /(^|\.)indeed\.com$/, many: true,
      panel: ['#jobsearch-ViewjobPaneWrapper', '.jobsearch-RightPane', '.jobsearch-ViewJobLayout', '[data-testid="viewjob-main-content"]'],
      title: ['[data-testid="jobsearch-JobInfoHeader-title"]', '.jobsearch-JobInfoHeader-title', '[data-testid="vj-job-title"]', '[data-testid="vj-job-title-compact"]', 'h1'], tail: /\s*-?\s*job post$/i,
      company: ['[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]', '.jobsearch-CompanyInfoContainer a'],
      place: ['[data-testid="inlineHeader-companyLocation"]', '[data-testid="job-location"]'],
      meta: '[data-testid="company-info-metadata"]',   // company, rating and place with no names of their own
      text: ['#jobDescriptionText', '.jobsearch-JobComponent-description', '[data-testid="viewjob-job-content"]'],
      skip: '[data-testid="additionalLinks"],[data-testid="company-conquesting-placeholder"],[data-testid="vj-job-description-heading"]'
    },
    {
      id: 'glassdoor', host: /(^|\.)glassdoor\.[a-z.]+$/, many: true,
      panel: ['[class*="TwoColumnLayout_columnRight"]', '[class*="JobDetails_jobDetailsContainer"]', '[data-test="job-details"]'],
      title: ['[id^="jd-job-title"]', '[data-test="job-title"]:not(a)', '[class*="JobDetails_jobDetailsHeader"] h1', 'header h1'],
      company: ['[class*="EmployerProfile_employerNameHeading"]', '[class*="EmployerProfile_employerName"]', '[data-test="employer-name"]'],
      place: ['[data-test="location"]'],
      text: ['[class*="JobDetails_jobDescription__"]', '[class*="JobDetails_jobDescription"]', '#JobDescriptionContainer', '.jobDescriptionContent']
    },
    {
      id: 'ziprecruiter', host: /(^|\.)ziprecruiter\.(com|co\.uk)$/, many: true,
      panel: ['[data-testid="right-pane"]', '[data-testid="job-details-scroll-container"]', '.job_details'],
      title: ['[data-testid="job-title"]', 'h1.job_title', 'h1', 'h2'],
      company: ['[data-testid="job-card-company"]', '.hiring_company', 'a[href*="/co/"]', 'a[href*="/Company/"]'],
      text: ['.job_description', '[data-testid="job-description"]', '[class*="jobDescription"]'],
      heading: /^(job description|description)$/i
    },
    {
      id: 'dice', host: /(^|\.)dice\.com$/, many: true,
      title: ['[data-testid="job-detail-header-card"] h1', '[data-cy="jobTitle"]', 'h1'],
      company: ['[data-testid="job-detail-header-card"] a[href*="/company-profile/"]', '[data-cy="companyNameLink"]', 'a[href*="/company-profile/"]'],
      text: ['[class*="_jobDescription"]', '#jobDescription', '[data-testid="jobDescriptionHtml"]', '[data-testid="jobDescription"]']
    },
    {
      id: 'wellfound', host: /(^|\.)(wellfound\.com|angel\.co)$/, many: true,
      panel: ['[data-test="JobListingSlideIn"]', '[data-test="JobDetail"]', '[role="dialog"]'],
      title: ['h1', '[data-test="JobTitle"]', 'h2'], company: ['a[href^="/company/"] span', 'a[href^="/company/"]', 'a[href*="wellfound.com/company/"]'],
      text: ['#job-description', '[data-test="JobDescription"]', '[class*="styles_description"]'], heading: /^about the job$/i
    },
    {
      id: 'workday', host: /(^|\.)(myworkdayjobs|myworkdaysite)\.com$/,
      title: ['[data-automation-id="jobPostingHeader"]'], place: ['[data-automation-id="locations"] dd'],
      companyFrom: () => (logoName('[data-automation-id="logo"]').replace(/\s*(careers?|home|page)\b/gi, '').trim()),
      text: ['[data-automation-id="jobPostingDescription"]']
    },
    {
      id: 'greenhouse', host: /(^|\.)greenhouse\.io$/,
      title: ['.job__title h1', '#header .app-title', '.app-title'], place: ['.job__location', '#header .location'],
      company: ['#header .company-name'], companyFrom: () => fromTitle(/^Job Application for .+ at (.+)$/) || logoName('.logo img, #logo img'),
      text: ['.job__description', '#content']
    },
    {
      id: 'lever', host: /(^|\.)lever\.co$/, path: /^\/[^/]+\/[^/]/,
      title: ['.posting-headline h2'], place: ['.posting-categories .location'],
      companyFrom: () => logoName('.main-header-logo img') || fromTitle(/^(.+?) - /),
      text: ['.section-wrapper .section.page-centered:not(.last-section-apply):not(.posting-header)', '[data-qa="job-description"]'], join: true
    },
    {
      id: 'ashby', host: /(^|\.)ashbyhq\.com$/,
      title: ['.ashby-job-posting-heading', 'h1'], companyFrom: () => fromTitle(/^.+ @ (.+)$/),
      text: ['.ashby-job-posting-description', '[class*="_descriptionText"]', '#overview']
    },
    {
      id: 'smartrecruiters', host: /(^|\.)smartrecruiters\.com$/,
      title: ['h1.job-title', '[itemprop="title"]'], companyFrom: () => logoName('.header-logo img, header img'),
      text: ['.job-sections [itemprop="description"]', '.job-sections']
    },
    {
      id: 'usajobs', host: /(^|\.)usajobs\.gov$/,
      title: ['#joa-header h1', '#job-title', '.usajobs-joa-banner__title', 'h1'], company: ['.usajobs-joa-banner__agency', '.usajobs-joa-banner__dept', '[class*="agency"]'],
      text: ['#joa-summary', '#joa-duties', '#joa-requirements', '#summary', '#duties', '#requirements', '#qualifications', '#education', '#additional-information', '#how-you-will-be-evaluated', '#required-documents'],
      join: true
    },
    {
      id: 'icims', host: /(^|\.)icims\.com$/,
      title: ['.iCIMS_Header', '.iCIMS_JobHeader h1', 'h1'], place: ['.iCIMS_JobHeaderGroup .iCIMS_JobHeaderData'],
      companyFrom: () => fromTitle(/\| Careers at (.+)$/i),
      text: ['.iCIMS_InfoMsg_Job', '.iCIMS_Expandable_Text', '.iCIMS_JobContent'], join: true
    }
  ];
  const board = () => BOARDS.find((each) => each.host.test(location.hostname)) || null;

  // Some layouts have no steady names, only a heading above the text.
  function underHeading(pattern, scope) {
    const heading = [...scope.querySelectorAll('h1,h2,h3,h4,[role="heading"]')].find((el) => pattern.test(oneLine(el.textContent)) && seen(el));
    for (let box = heading?.parentElement, i = 0; box && i < 4 && box !== document.body; box = box.parentElement, i++) {
      if (box.textContent.length - heading.textContent.length > 250) return box;
    }
    return null;
  }

  function panelOf(site) {
    const scope = first(site.panel) || document;
    return first(site.text, scope) || (site.heading && underHeading(site.heading, scope)) ? scope : document;
  }

  function textNodesOf(site, scope) {
    if (site.join) {
      const all = [...scope.querySelectorAll(site.text.join(','))].filter((el) => seen(el) && el.textContent.trim());
      return all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
    }
    return [first(site.text, scope) || (site.heading && underHeading(site.heading, scope)) || (site.id === 'linkedin' && underHeading(/^about the job$/i, scope))].filter(Boolean);
  }

  // A link's label can be a sentence about the company: "Learn more about Harbor Co"
  const cleanName = (name) => name.replace(/^(?:learn more about|(?:view|see|browse|search)(?: all)?(?: open)? jobs (?:at|from|with)|more jobs (?:at|from)|about|at)\s+/i, '').replace(/\s+(?:company )?(?:logo|profile)$/i, '');

  // The place often has no name in the page's code: a short line such as "Tacoma, WA \u00b7 On-site" between the title and the text.
  const PLACE = /^(?:(?:remote|hybrid|on-?site)(?: (?:in|from))? ?)?[\p{L}][\p{L} .'\u2019-]{1,40}, (?:[A-Z]{2}|[A-Z][a-z]{3,20})(?: \d{5})?(?: ?[\u00b7\u2022(|-] ?(?:remote|hybrid|on-?site)\)?)?$|^(?:remote|hybrid)(?: ?[\u00b7\u2022-] ?.{2,40})?$/iu;
  function placeNear(title, text, scope) {
    if (!title || !text) return '';
    for (const element of [...scope.querySelectorAll('p,span,div,li,a,dd')].slice(0, 6000)) {
      if (element.childElementCount > 4 || element.textContent.length > 70) continue;
      if (!(title.compareDocumentPosition(element) & 4) || !(element.compareDocumentPosition(text) & 4) || title.contains(element)) continue;
      const words = oneLine(textOf(element));
      if (PLACE.test(words) && seen(element)) return words;
    }
    return '';
  }

  // The same line, found by what shows instead of by the code: it can sit in a button, or run on after the rating.
  // Then the card in the list that opened this job, if it has the same title.
  function placeByLine(title, company, text, scope) {
    if (!title || !text) return '';
    const pick = (lines) => {
      for (const line of lines) {
        const own = company && line.startsWith(company) ? line.slice(company.length) : line;
        for (const part of own.split(/\s[\u00b7\u2022|]\s/)) {
          const words = part.replace(/^[\s\u00b7\u2022|]*(?:\d[.,]\d)?[\s\u2605\u00b7\u2022|]*/, '').trim();
          if (words && plain(words) !== plain(company) && PLACE.test(words)) return words;
        }
      }
      return '';
    };
    const linesOf = (element) => (element?.innerText || '').split('\n').map(oneLine).filter(Boolean);
    const lines = linesOf(scope === document ? document.body : scope);
    const from = lines.findIndex((line) => plain(line).startsWith(plain(title)));
    const start = linesOf(text)[0];
    const to = lines.findIndex((line, at) => at > from && line === start);
    const near = from < 0 ? '' : pick(lines.slice(from + 1, Math.min(to < 0 ? Infinity : to, from + 14)));
    if (near) return near;
    const id = param('vjk') || param('jk');
    const link = /^[\w-]+$/.test(id) && [...document.querySelectorAll(`a[data-jk="${id}"],a[href*="jk=${id}"]`)].find((a) => !scope.contains(a) || scope === document);
    for (let card = link, i = 0; card && card !== document.body && i < 8; card = card.parentElement, i++) {
      const own = linesOf(card);
      if (own.length > 25) break;   // grown past the one card
      if (!own.some((line) => plain(line).startsWith(plain(title)))) continue;
      const place = pick(own.filter((line) => !plain(line).startsWith(plain(title))));
      if (place) return place;
    }
    return '';
  }

  function fromBoard(site) {
    if (site.path && !site.path.test(location.pathname)) return null;
    const scope = panelOf(site);
    const nodes = textNodesOf(site, scope);
    if (!nodes.length) return null;
    const word = (selectors) => oneLine(first(selectors, scope) && textOf(first(selectors, scope)));
    let text = nodes.map((node) => textOf(node, true, site.skip)).join('\n\n');
    // "Harbor Co \u00b7 3.1", then "Tacoma, WA": what is left after ratings and review counts is the company, then the place
    const meta = site.meta && first([site.meta], scope);
    const facts = meta ? textOf(meta).split(/\n|\s[\u00b7\u2022|/]\s/).map(oneLine).map((part) => part.replace(/\s+\d[.,]\d$|^\d[.,]\d\s*(?=\p{L})/u, '')).filter((part) => part && !/^(\d([.,]\d)?( out of .*)?|\(?[\d,.]+k?\+? reviews?\)?)$/i.test(part)) : [];
    if (site.drop) text = text.replace(site.drop, '');
    const title = (word(site.title) || site.titleFrom?.() || '').replace(site.tail || /$^/, '');
    const company = cleanName(word(site.company) || facts[0] || site.companyFrom?.() || '');
    const sure = PLACE.test(facts[1] || '') ? facts[1] : '';
    const place = word(site.place) || sure || placeNear(first(site.title, scope), nodes[0], scope) ||
      (site.many ? placeByLine(title, company, nodes[0], scope) : '') || facts[1] || '';
    return { title, company, place, text };
  }

  // ---- 3. the main text of any page ----
  const SIGNS = [
    /responsibilit|what you.{0,4}ll (do|be doing)|\bduties\b|about the (role|job|position)|day[- ]to[- ]day|aufgaben|responsabilidad|funciones|vos missions|vos responsabilit|missions? principales|atividades|mansioni|responsabilit|werkzaamheden|obowi\u0105zk|\u4ed5\u4e8b\u5185\u5bb9|\u8077\u52d9|\u696d\u52d9\u5185\u5bb9|\u804c\u8d23|\ub2f4\ub2f9 ?\uc5c5\ubb34/i,
    /requirements|qualifications|what you.{0,4}ll (need|bring)|who you are|must[- ]haves?|you have|anforderungen|(dein|ihr) profil|requisitos|votre profil|profil recherch|comp\u00e9tences|requisiti|functie-eisen|wymagania|\u5fdc\u52df\u8cc7\u683c|\u5fc5\u9808|\u4efb\u804c\u8981\u6c42|\uc790\uaca9 ?\uc694\uac74/i,
    /benefits|we offer|\bperks\b|401\(?k|paid time off|wir bieten|unser angebot|beneficios|ofrecemos|avantages|nous (vous )?offrons|benef\u00edcios|offriamo|wij bieden|oferujemy|\u798f\u5229|\u5f85\u9047|\ubcf5\ub9ac\ud6c4\uc0dd/i,
    /apply (now|for|today|online|here|by)|how to apply|submit (your|a) (resume|application|cv)|bewerben|bewerbung|post\u00falate|inscr\u00edbete|env\u00eda tu (cv|curr)|postule|candidature|candidate-se|candidati|solliciteer|aplikuj|\u5fdc\u52df|\u7533\u8bf7|\u6295\u9012|\uc9c0\uc6d0/i,
    /full[- ]time|part[- ]time|salary|per hour|an hour|years? of .{0,30}experience|equal opportunity|vollzeit|teilzeit|tiempo completo|jornada|salario|temps plein|\bCDI\b|tempo integral|tempo pieno|fulltime|pe\u0142ny etat|\u6b63\u793e\u54e1|\u7d66\u4e0e|\u5168\u804c|\u85aa\u8d44|\uc815\uaddc\uc9c1/i
  ];
  const signsIn = (text) => SIGNS.filter((sign) => sign.test(text)).length;
  const isApply = (element) => APPLY.test(oneLine(element.innerText || element.value || element.getAttribute('aria-label')));

  function mainText() {
    // how much reading text each element holds; links and menus count for nothing
    const size = new Map();
    let nodes = 0;
    const measure = (element) => {
      let total = 0;
      if (++nodes > MAX_NODES || SKIP.has(element.tagName.toUpperCase()) || element.tagName === 'A' || !seen(element)) return 0;
      for (const child of (element.shadowRoot || element).childNodes) {
        if (child.nodeType === 3) total += child.data.trim().length;
        else if (child.nodeType === 1) total += measure(child);
      }
      size.set(element, total);
      return total;
    };
    measure(document.body);
    // a page that marks its one main part, with a posting in it, saves the search through a menu or list that is bigger than the job
    const mains = [...document.querySelectorAll('main,[role="main"]')].filter((el) => size.get(el) >= 600);
    let box = mains.length === 1 && signsIn(mains[0].textContent) >= 3 ? mains[0] : document.body;
    for (;;) {
      const next = [...(box.shadowRoot || box).children].sort((a, b) => (size.get(b) || 0) - (size.get(a) || 0))[0];
      const share = next ? (size.get(next) || 0) / (size.get(box) || 1) : 0;
      if (!next || share < 0.5 || (share < 0.85 && signsIn(next.textContent) < 3)) return box;
      box = next;
    }
  }

  function headingNear(box) {
    const all = [...document.querySelectorAll('h1,h2,[role="heading"][aria-level="1"]')].filter((el) => seen(el) && oneLine(el.textContent).length > 2);
    const isIn = all.filter((el) => box.contains(el) || (box.compareDocumentPosition(el) & 2));
    const skip = /cookie|privacy|careers?$|^jobs?$|^menu$|^join|^about|^welcome|opportunities$|^what|^who|^our /i;
    const usable = isIn.filter((el) => !skip.test(oneLine(el.textContent)));
    const inTitle = usable.find((el) => plain(document.title).includes(plain(el.textContent)));
    const pick = inTitle || usable.find((el) => el.tagName === 'H1') || null;
    return pick ? oneLine(textOf(pick)).slice(0, 160) : '';
  }

  function pageCompany(title) {
    const site = oneLine(document.querySelector('meta[property="og:site_name"]')?.content).replace(/\s*[-|]?\s*(careers?|jobs?)( site| page)?$/i, '');
    if (site) return site;
    const at = oneLine(document.title.match(/\b(?:careers|jobs|working) (?:at|with) ([^|\u2013\u2014-]{2,60})$/i)?.[1]);   // "Lead - Jobs - Careers at Quiet Pear"
    if (at) return at;
    const rest = document.title.split(/\s+[|\u2013\u2014@\u00b7-]\s+|\s+at\s+/).map(oneLine).filter((part) => part && !plain(title).includes(plain(part)) && !plain(part).includes(plain(title)));
    return rest.length === 1 ? rest[0].replace(/\s*(careers?|jobs?)$/i, '').slice(0, 80) : '';
  }

  function fromPage() {
    const box = mainText();
    const text = textOf(box);
    const signs = signsIn(text);
    if (weight(text) < 200) return null;
    const applies = [...document.querySelectorAll('a,button,input[type="submit"],[role="button"]')].slice(0, 3000).some((el) => seen(el) && isApply(el));
    const address = /job|career|position|opening|vacan|recruit|stellen|karriere|empleo|trabajo|emploi|vagas|lavoro|praca|vacature/i.test(location.pathname + location.search) || /^(jobs?|careers?|karriere|stellen|empleos?)\./i.test(location.hostname);
    const article = /article/i.test(document.querySelector('meta[property="og:type"]')?.content || '') ||
      [...document.querySelectorAll('script[type*="ld+json" i]')].some((el) => /"@type"\s*:\s*"(News|Blog)?(Article|Posting)"/.test(el.textContent));
    if (!applies && (article || !address || signs < 3)) return null;
    if (signs < 2 && !(address && applies && text.length > 500)) return null;
    // a list of jobs is not a job
    const jobLinks = new Set([...box.querySelectorAll('a[href]')].filter((a) => /job|position|opening|vacan|career/i.test(a.pathname) && a.textContent.trim().length > 5).map((a) => a.pathname));
    if (jobLinks.size > 8) return null;
    // many links built the same way are a list too, whatever they are called: /us/details/114438158/specialist
    const shapes = {};
    for (const a of new Set([...box.querySelectorAll('a[href]')].filter((el) => el.origin === location.origin && el.textContent.trim().length > 5 && /\d{4,}|[0-9a-f]{8}-/i.test(el.pathname)).map((el) => el.pathname))) {
      const shape = a.split('/').slice(0, 3).join('/');
      if ((shapes[shape] = (shapes[shape] || 0) + 1) > 8) return null;
    }
    const title = headingNear(box);
    return { title, company: pageCompany(title), place: '', text, sure: applies && !!title && weight(text) >= 600 &&
      (signs >= 3 || (signs === 2 && address && plain(document.title).includes(plain(title)))) };
  }

  // A list of jobs with one job open beside it, on a page whose names we don't know (a new layout, a new site). The biggest block of
  // reading text that has the signs of a posting and holds no list itself. It is a careful guess, so the person always checks it.
  function fromPanel(site) {
    const isCard = (a) => /job|clk|position|opening|vacan|career/i.test(a.pathname) && a.textContent.trim().length > 5;
    const cards = [...document.querySelectorAll('a[href]')].filter((a) => isCard(a) && seen(a));
    if (new Set(cards.map((a) => a.pathname + a.search)).size < 5) return null;
    const links = new Map();   // how many different jobs each element links to
    for (const a of cards) for (let up = a.parentElement; up; up = up.parentElement) { if (!links.has(up)) links.set(up, new Set()); links.get(up).add(a.pathname + a.search); }
    let best = null, most = 0, nodes = 0;
    const measure = (element) => {
      if (++nodes > MAX_NODES || SKIP.has(element.tagName.toUpperCase()) || element.tagName === 'A' || !seen(element)) return 0;
      let total = 0;
      for (const child of (element.shadowRoot || element).childNodes) {
        if (child.nodeType === 3) total += child.data.trim().length;
        else if (child.nodeType === 1) total += measure(child);
      }
      if (total > most && total >= 600 && (links.get(element)?.size || 0) <= 3) { best = element; most = total; }
      return total;
    };
    measure(document.body);
    if (!best || best === document.body) return null;
    // the title and company sit in the same panel, above the text: keep the panel for them, and only the text for the posting
    const panel = best;
    const usable = [...panel.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]')].filter((el) => seen(el) && oneLine(el.textContent).length > 2);
    const heading = usable.find((el) => !SIGNS.some((sign) => sign.test(oneLine(el.textContent))) && !/^(full )?(job )?(description|details|summary|overview)$|^about /i.test(oneLine(el.textContent)));
    let box = panel;
    for (;;) {
      const next = [...box.children].filter((el) => !SKIP.has(el.tagName.toUpperCase()) && seen(el)).sort((a, b) => b.textContent.length - a.textContent.length)[0];
      if (!next || next.textContent.trim().length < box.textContent.trim().length * 0.8 || (heading && !next.contains(heading) && signsIn(next.textContent) < 2)) break;
      box = next;
    }
    const text = textOf(box);
    if (weight(text) < 600 || signsIn(text) < (site ? 2 : 3)) return null;
    const title = heading ? oneLine(textOf(heading)).slice(0, 160) : '';
    return { title, company: '', place: heading ? placeNear(heading, box.contains(heading) ? box.lastElementChild || box : box, panel) : '', text, sure: false };
  }

  // ---- does the structured data belong to the job on screen? Single-page sites often leave the last job's data behind ----
  function shows(job, where, headings) {
    const words = plain(job.text);
    const spots = [0.12, 0.45, 0.8].map((at) => words.slice(Math.floor(words.length * at), Math.floor(words.length * at) + 40));
    const hits = spots.filter((spot) => spot.length > 8 && where.includes(spot)).length;
    const title = plain(job.title);
    const named = title.length > 2 && headings.some((heading) => heading === title || heading.includes(title) || (title.includes(heading) && heading.length > title.length * 0.6));
    return { hits, named, score: hits * 2 + (named ? 1 : 0) };
  }

  // Some sites leave the requirements out of their data. A section with such a heading that shows on the page, near the text we
  // have, is added in the page's own words. Without this a posting would look whole and miss what it asks for.
  function missingParts(text) {
    const have = plain(text);
    const spots = [0.1, 0.5, 0.85].map((at) => have.slice(Math.floor(have.length * at), Math.floor(have.length * at) + 40)).filter((spot) => spot.length > 20);
    const holds = (element) => { const words = plain(element.textContent); return spots.filter((spot) => words.includes(spot)).length >= Math.min(2, spots.length); };
    if (!spots.length || !holds(document.body)) return '';
    let home = document.body;
    for (let next = home; next; next = [...home.children].find((child) => !SKIP.has(child.tagName.toUpperCase()) && holds(child))) home = next;
    const area = home.closest('main,article,[role="main"]') || home.parentElement?.parentElement || home;
    if (area === document.body || area === document.documentElement) return '';
    const isHeading = (element) => /^H[1-6]$/.test(element.tagName) || element.getAttribute('role') === 'heading';
    const parts = [];
    for (const heading of area.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')) {
      const name = oneLine(heading.textContent);
      if (name.length > 60 || !(SIGNS[0].test(name) || SIGNS[1].test(name)) || !seen(heading) || heading.closest('nav,footer,dialog,[role="dialog"]')) continue;
      let start = heading;   // a wrapper that holds nothing but the heading
      while (start.parentElement && start.parentElement !== area && plain(start.parentElement.textContent).length - plain(name).length < 12) start = start.parentElement;
      const lines = [];
      for (let next = start.nextElementSibling; next; next = next.nextElementSibling) {
        if (isHeading(next) || next.querySelector('h1,h2,h3,h4,h5,h6,[role="heading"]')) break;
        lines.push(textOf(next));
      }
      const body = lines.join('\n').trim();
      const words = plain(body);
      if (words.length < 20 || body.length > 9000 || parts.some((part) => plain(part).includes(words))) continue;
      const seenBefore = [0.05, 0.5, 0.9].filter((at) => have.includes(words.slice(Math.floor(words.length * at), Math.floor(words.length * at) + 24))).length;
      if (seenBefore < 2) parts.push(name + '\n' + body);
    }
    return parts.join('\n\n');
  }

  // Workday often writes a payroll code first: "2100 Harbor Co"
  const cleanCompany = (name) => (board()?.id === 'workday' ? name.replace(/^\d{3,6}[\s-]+(?=\D)/, '') : name).slice(0, 100);

  function framed() {
    const known = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com|icims\.com|myworkdayjobs\.com|jobvite\.com|workable\.com|bamboohr\.com|breezy\.hr|recruitee\.com|teamtailor\.com|ultipro\.com|ukg\.com|paylocity\.com|paycomonline\.net|applytojob\.com|jazz\.co|dayforcehcm\.com|oraclecloud\.com|successfactors\.(com|eu)|taleo\.net|rippling\.com)$/;
    for (const frame of document.querySelectorAll('iframe[src]')) {
      try {
        const url = new URL(frame.src);
        if (url.protocol === 'https:' && url.origin !== location.origin && known.test(url.hostname) && frame.getBoundingClientRect().height > 300) return url.href;
      } catch (_) {}
    }
    return '';
  }

  // "Hutchins, TX \u2022 On-site" is the city. "Remote" on its own stays.
  const cityOnly = (place) => place.replace(/(\S)\s*(?:[\u00b7\u2022|,\u2013-]\s*(?:on-?\s?site|remote|hybrid|in[- ]person)|\((?:on-?\s?site|remote|hybrid|in[- ]person)\))\s*$/i, '$1');

  function read() {
    if (!document.body) return { state: 'none' };
    const site = board();
    const own = site && fromBoard(site);
    const data = structured();
    const allowed = !site?.path || site.path.test(location.pathname);
    // walking a whole big page is the slow part, so it only happens when the data and the board's layout don't settle it
    let guess;
    const getPage = () => {
      if (guess === undefined) {
        guess = own ? null : fromPageUnlessList(site);
        if (!own && allowed && !guess?.title) guess = fromPanel(site) || guess;
      }
      return guess;
    };
    let job = null;
    let from = '';
    let why = '';

    if (data.length) {
      let where = plain(own ? own.text : document.body.innerText);
      const headings = (own?.title ? [own.title] : [document.title, ...[...document.querySelectorAll('h1,h2,[role="heading"]')].filter(seen).map((el) => el.textContent)]).map(plain).filter((h) => h.length > 2);
      const pick = () => data.map((each) => ({ ...each, ...(each.onPage ? { hits: 3, named: true, score: 9 } : shows(each, where, headings)) })).sort((a, b) => b.score - a.score)[0];
      let best = pick();
      if (best.hits < 2 && !own) {   // text in web components, or hidden behind a "Show more"
        where = plain(textOf(document.body));
        best = pick();
      }
      const belongs = best.hits >= 2 || (best.named && (best.hits === 1 || (!own && data.length === 1 && !getPage())));
      if (belongs) {
        from = 'data';
        // the page itself wins when the data is cut short or has lost its line breaks
        const breaks = (text) => text.split('\n').length;
        const fuller = own && (own.text.length > best.text.length * 1.3 || (breaks(best.text) < 4 && breaks(own.text) > breaks(best.text) && own.text.length > best.text.length * 0.8));
        job = { title: (!best.named && own?.title) || best.title || own?.title || '', company: best.company || own?.company || '',
          place: best.place || own?.place || '', text: fuller ? own.text : best.text };
        const more = fuller ? '' : missingParts(job.text);
        if (more) job.text += '\n\n' + more;
      } else if (!own && data.length === 1 && !getPage()) {
        job = best; from = 'data'; why = 'other';   // it does not match what is showing: ask
      }
    }
    if (!job && own) { job = own; from = 'board'; }
    const page = job ? null : getPage();
    if (page) { job = page; from = 'page'; if (!page.sure || site) why = 'unsure'; }

    const picked = tidy(String(getSelection() || '')).replace(/\n{3,}/g, '\n\n');
    if (picked.length >= 200 && (!job || why || weight(job.text) < 400)) {
      const title = job?.title || headingNear(document.body);
      job = { title, company: job?.company || pageCompany(title), place: '', text: picked }; from = 'selection'; why = 'selected';
    }
    if (!job || job.text.length < 50) return { state: 'none', frame: framed() };
    if (!why && weight(job.text) < 400) why = 'short';
    if (!why && !job.title) why = 'title';
    return {
      state: why ? 'check' : 'found', why, from, title: oneLine(job.title).slice(0, 200), company: cleanCompany(oneLine(job.company)),
      place: cityOnly(oneLine(job.place)).slice(0, 140), text: job.text.slice(0, 60000), frame: why ? framed() : ''
    };
  }

  function fromPageUnlessList(site) {
    if (site?.path && !site.path.test(location.pathname)) return null;
    if (site?.many) {
      const cards = new Set([...document.querySelectorAll('a[href]')].filter((a) => /job|clk|viewjob/i.test(a.pathname) && seen(a)).map((a) => a.pathname + a.search));
      if (cards.size > 8) return null;
    }
    return fromPage();
  }

  // The on-page button only asks: is a job showing? This stays cheap because it runs again whenever the page changes.
  function showing() {
    const site = board();
    if (!site || (site.path && !site.path.test(location.pathname))) return false;
    return textNodesOf(site, panelOf(site)).some((node) => node.textContent.trim().length > 120);
  }

  return { read, showing, isApply, seen };
})();
