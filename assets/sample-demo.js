/* Local phrase matching against the unchanged existing Kayla sample. */
(function () {
  'use strict';
  var section = document.querySelector('#free-demo');
  if (!section) return;
  var input = section.querySelector('[data-demo-posting]');
  var resume = section.querySelector('[data-demo-resume]');
  var original = resume.innerHTML;
  var present = section.querySelector('[data-demo-terms]');
  var missing = section.querySelector('[data-demo-missing]');
  var status = section.querySelector('[data-demo-status]');
  // Complete phrases omit generic verbs and filler such as clean/findings.
  // The vocabulary detects terms; it never supplies facts or edits to the resume.
  var vocabulary = [
    'store operations', 'scheduling', 'onboarding', 'customer escalations',
    'cash reconciliation', 'inventory management', 'loss prevention', 'P&L reporting',
    'customer service', 'cash handling', 'POS systems', 'POS register', 'cycle counts',
    'stock replenishment', 'Microsoft Excel', 'Microsoft Word', 'Excel', 'Word',
    'WMS software', 'Zendesk', 'Salesforce', 'NetSuite', 'SAP', 'QuickBooks',
    'SQL', 'Snowflake', 'Tableau', 'dashboards', 'Python', 'pandas', 'A/B test',
    'stakeholders', 'Power BI', 'JavaScript', 'TypeScript', 'React', 'Node.js',
    'C++', 'C#', '.NET', 'Java', 'Rust', 'AWS', 'Azure', 'Docker', 'Kubernetes',
    'machine learning', 'data analysis', 'project management', 'Agile', 'Scrum',
    'medical-surgical', 'admission assessments', 'Epic', 'patient education',
    'charge nurse', 'preceptor', 'ACLS', 'BLS', 'acute care', 'RN license',
    'KPIs', 'weekly schedule', 'payroll', 'inventory control', 'shrink',
    'customer experience', 'retail leadership', 'tenant improvement', 'blueprints',
    'EMT', 'rigid conduit', '277/480V', 'NEC', 'OSHA 30', 'K-5',
    'literacy curriculum', 'professional development', 'classroom observations',
    'coaching cycles', 'benchmark data', 'DIBELS', 'small-group instruction',
    'month-end close', 'journal entries', 'accruals', 'balance sheet reconciliations',
    'accounts payable', 'fixed asset', 'annual audit', 'quarterly business reviews',
    'renewals', 'health scores', 'churn', 'expansion', 'property accountability',
    'transportation', 'distribution', 'disaster response', 'points of distribution',
    'procurement', 'warehouses', 'English', 'Spanish', 'ServSafe'
  ];
  var stopAcronyms = new Set(['AND', 'THE', 'FOR', 'WITH', 'YOU', 'OUR', 'JOB', 'WE',
    'ARE', 'OR', 'NOT', 'MUST', 'HAVE', 'WILL', 'YOUR', 'TO', 'IN', 'OF', 'ON', 'AT',
    'IS', 'BE', 'AS', 'AN', 'IT', 'US', 'TX', 'CA', 'NY', 'OK', 'NC', 'AZ', 'CO',
    'NO', 'DO', 'BY', 'IF', 'A', 'B', 'K', 'M', 'HR', 'FULL', 'TIME', 'REMOTE',
    'REQUIRED', 'PREFERRED', 'SKILLS', 'REQUIREMENTS', 'RESPONSIBILITIES', 'CLEAN', 'FINDINGS', 'GO']);
  function escapeRE(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function pattern(term) {
    return new RegExp('(^|[^a-z0-9])(' + escapeRE(term).replace(/\s+/g, '\\s+') + ')(?=$|[^a-z0-9])', 'gi');
  }
  function extract(value) {
    var terms = vocabulary.filter(function (term) { return pattern(term).test(value); });
    // New acronyms such as CRM are signals; arbitrary prose is not a skill list.
    (value.match(/\b[A-Z][A-Z0-9]{1,9}\b/g) || []).forEach(function (term) {
      if (!stopAcronyms.has(term) && !terms.some(function (t) { return t.toLowerCase().includes(term.toLowerCase()); })) terms.push(term);
    });
    // Longer phrases own their nested words (Microsoft Excel, points of distribution).
    return terms.filter(function (term) {
      return !terms.some(function (other) { return other !== term && other.length > term.length && pattern(term).test(other); });
    }).sort(function (a, b) { return value.search(pattern(a)) - value.search(pattern(b)); });
  }
  function activate(term, button) {
    var marks = Array.from(resume.querySelectorAll('mark'));
    marks.forEach(function (mark) { mark.classList.toggle('is-active', mark.dataset.term === term); });
    present.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
    var target = marks.find(function (mark) { return mark.dataset.term === term; });
    if (target) resume.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top - resume.getBoundingClientRect().top + resume.scrollTop - 48), behavior: 'auto' });
  }
  function highlight(terms) {
    var walker = document.createTreeWalker(resume, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var hits = [];
      terms.forEach(function (term) {
        var regex = pattern(term), match;
        while ((match = regex.exec(node.data))) {
          var start = match.index + match[1].length;
          hits.push({ start: start, end: start + match[2].length, term: term });
        }
      });
      hits.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
      if (!hits.length) return;
      var fragment = document.createDocumentFragment(), cursor = 0;
      hits.forEach(function (hit) {
        if (hit.start < cursor) return;
        fragment.appendChild(document.createTextNode(node.data.slice(cursor, hit.start)));
        var mark = document.createElement('mark');
        mark.dataset.term = hit.term; mark.textContent = node.data.slice(hit.start, hit.end);
        fragment.appendChild(mark); cursor = hit.end;
      });
      fragment.appendChild(document.createTextNode(node.data.slice(cursor)));
      node.replaceWith(fragment);
    });
  }
  function update() {
    var scroll = resume.scrollTop;
    resume.innerHTML = original;
    var terms = extract(input.value), source = resume.textContent;
    var found = terms.filter(function (term) { return pattern(term).test(source); });
    var absent = terms.filter(function (term) { return !found.includes(term); });
    highlight(found); if (window.sepFix) window.sepFix(resume); resume.scrollTop = scroll;
    // Keep a live match in view even on a phone, where the header fills the pane.
    // Only the resume pane scrolls; typing never moves the page or the textarea.
    var marks = Array.from(resume.querySelectorAll('mark'));
    var bounds = resume.getBoundingClientRect();
    var visible = marks.some(function (mark) {
      var rect = mark.getBoundingClientRect();
      return rect.top >= bounds.top && rect.bottom <= bounds.bottom;
    });
    if (marks.length && !visible) {
      resume.scrollTop += marks[0].getBoundingClientRect().top - bounds.top - 60;
    } else if (!marks.length) resume.scrollTop = 0;
    present.replaceChildren(); missing.replaceChildren();
    found.forEach(function (term) {
      var li = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.textContent = term; button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () { activate(term, button); });
      li.appendChild(button); present.appendChild(li);
    });
    absent.forEach(function (term) {
      var li = document.createElement('li'); li.textContent = term + ' · not present'; missing.appendChild(li);
    });
    var empty = section.querySelector('[data-demo-empty]');
    empty.hidden = found.length > 0;
    empty.textContent = terms.length ? 'No detected terms match this sample. Missing experience stays off the resume.' : 'No specific terms detected. Try a skill or a tool name; this local check uses a limited vocabulary.';
    var noMissing = section.querySelector('[data-demo-no-missing]');
    noMissing.hidden = absent.length > 0;
    noMissing.textContent = terms.length ? 'None among the detected terms.' : 'No terms to compare yet.';
    status.textContent = terms.length ? found.length + ' of ' + terms.length + ' detected terms present · ' + absent.length + ' not present.' + (found.length < 3 ? ' Few matches; this sample may suit a different role.' : '') : 'No terms to compare. Edit or paste a posting above.';
  }
  input.addEventListener('input', update);
  update();
})();
