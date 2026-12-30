/* posting-pay.js (12-30): the pay a job posting states, next to the price of the resume for it.
 *
 *   ATSPostingPay.read(text)                 -> null, or { low, high, unit: 'year' | 'hour' | 'week' | 'month', text: '$68,000 to $76,000 a year' }
 *   var line = ATSPostingPay.mount(host, text, { pay: button, go: function () {} });      line.update(text); line.destroy();
 *
 * pay  the pay button the line stands next to. A click on it counts as a click for this line. Left out: the [data-pay] button of the same form.
 * go   optional. With it the block brings its own button.
 *
 * The rule is "in doubt, nothing": one amount or one range, in dollars, that the posting itself calls the pay, with no second amount that could
 * be the pay too. Nothing is converted. The line is built from the numbers only, never from the posting's words. No network calls.
 * Needs ats-tokens.css and sell-lines.css. Tests: tests/posting-pay.test.mjs.
 */
(function (root) {
  'use strict';
  var SHOW = 'a';   // the one switch: 'a' or 'b' is the wording, '' turns the block off

  var PRICE = '$1';
  var LIMIT = 20000;
  var SANE = { hour: [7.25, 300], week: [200, 10000], month: [1000, 40000], year: [15000, 600000] };

  var YEAR = { hour: 2080, week: 52, month: 12, year: 1 };

  // an amount: $68,000  $68,000.00  $68K  $18.50  $18
  var NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?';
  var END = '(?![\\d]|[.,]\\d)';
  var JOIN = '[^\\S\\n]*(?:-+|\\bto\\b|\\band\\b|\\bthrough\\b)[^\\S\\n]*';
  var EVERY = '(?:\\/|\\ban?\\b|\\bper\\b|\\beach\\b|\\bevery\\b)\\s*';
  var UNITS = [
    ['year', new RegExp('^(?:' + EVERY + '(?:year|yr|annum)\\b|annually\\b|yearly\\b|annual\\b)', 'i')],
    ['hour', new RegExp('^(?:' + EVERY + '(?:hour|hr)\\b|hourly\\b)', 'i')],
    ['week', new RegExp('^(?:' + EVERY + '(?:week|wk)\\b|weekly\\b)', 'i')],
    ['month', new RegExp('^(?:' + EVERY + '(?:month|mo)\\b|monthly\\b)', 'i')]
  ];
  // "a day", "per visit", "/mile": a pay we do not read
  var OTHER_UNIT = /^(?:(?:\/|\bper\b|\beach\b|\bevery\b)\s*[a-z]|an?\s+(?:day|shift|night|visit|mile|class|session|unit|head|person|month's|two)\b|daily\b|bi-?weekly\b|semi-?monthly\b|bi-?monthly\b|nightly\b)/i;

  // words that call an amount the pay
  var PAY = /\b(?:salary|salaries|pay|pays|paid|paying|compensation|wages?|hourly (?:rate|range)|rate of pay|base|earn|remuneration)\b/i;
  var STRONG = /\b(?:salary|wages?|pay (?:range|rate|scale|band|grade)|hourly (?:pay|rate|range)|base pay|rate of pay|compensation range|starting pay)\b/i;
  var SALARY = /\b(?:salary|base (?:pay|compensation)|annual (?:pay|compensation|base|rate|wage)|pay (?:range|scale|band)|compensation(?: range)?|pay)\b/i;
  // The words right before the amount must be a pay label ("Pay:", "The annual salary for this position is between") or a plain offer ("We pay",
  // "Starting at"). A pay word somewhere near is not enough: "The last manager's salary was $70,000" says nothing about this job.
  var ADJ = '(?:(?:the|our|your|a|an|this|full|part|full-?time|part-?time|starting|start|base|annual|annualized|yearly|hourly|weekly|monthly|gross|expected|anticipated|hiring|posted|listed|advertised|budgeted|flat|cash|job|position|competitive|and|\\/)\\s+)*';
  var NAME = '(?:rate of pay|salary|pay|pays|compensation|wages?|rate|hourly|remuneration)(?:\\s*[\\/&]\\s*(?:salary|pay|wages?|compensation|benefits))?(?:\\s+(?:range|rate|scale|band|schedule|offered|details|information|package))*';
  var FOR = '(?:\\s*\\((?!.*(?:only|\\d))[^)]*\\))?(?:\\s+(?:for|of|in)\\s+(?:this|the|our)\\s+(?:role|position|job|posting|opening|opportunity|[\\w-]+ (?:role|position|job|opening)))?';
  var LINK = '(?:\\s*(?:[:=,]|-+|\\b(?:is|of|will be|to be|at|from|between|up to|as (?:high|much) as|starts?|starting|start(?:s|ing)? (?:at|from)|currently|begins at|minimum|min\\.?|max(?:imum)?\\.?|at least|not to exceed|no more than|a|range|ranges|set at)(?=\\W|$)))*';
  var LABEL = new RegExp('^\\W*' + ADJ + NAME + FOR + LINK + '\\W*$', 'i');
  var OFFER = new RegExp('^\\W*(?:.{0,60}\\b)?(?:we(?:\'ll| will)?(?: currently)? (?:pay|offer|start at|expect to pay)|you(?:\'ll| will)? (?:get|receive|start at)|(?:job|position|role) (?:pays|starts|offers|comes with)|start(?:s|ing)?(?: pay)? (?:at|from)|from|up to)\\s*' + ADJ + '(?:' + NAME + ')?' + LINK + '\\W*$', 'i');
  // and right after it nothing may turn it into something else: "$40 an hour is what plumbers charge", "$75,000 key-man policy", "$20 an hour for assistants"
  var RIGHT = /^[^\S\n]*(?:usd\b|dollars\b)?[\s,]*(?:gross\b)?\s*(?:(?:\/|\bper\b|\ban?\b|\beach\b)\s*(?:hour|hr|year|yr|annum|week|wk|month|mo)\b\.?|hourly\b|annually\b|annual\b|yearly\b|weekly\b|monthly\b)?\s*(?:$|[.,;:(+<\n)\-*!\/]|(?:plus|with|and|usd|doe|d\.o\.e|dependi?n?g?|based on|base|to start|to begin|every|on the books|w-?2|during|or (?:more|above|up)|full|part|commensurate|we|yearly|annual|hourly|overtime|before|gross|total hours|salary|starting|at)\b)/i;

  // words that make it something else
  var OTHER = new RegExp('\\b(?:' + [
    'bonus(?:es)?', 'sign-?\\s?on', 'signing', 'retention', '401', '403', 'match(?:es|ing|ed)?', 'pension', 'retirement', 'revenues?', 'turnover', 'profits?', 'p&l', 'budgets?', 'spend(?:ing)?', 'spent',
    'fund(?:s|ed|ing)?', 'rais(?:ed|ing)', 'grants?', 'gifts?', 'donat\\w+', 'donors?', 'endowment', 'portfolios?', 'assets?', 'aum', 'inventory', 'stipends?', 'reimburs\\w+', 'tuition', 'allowances?', 'relocation', 'moving',
    'referrals?', 'refer', 'insurance', 'premiums?', 'deductibles?', 'coverage', 'policy limit', 'discounts?', 'equity', 'stock', 'rsus?', 'shares?', 'options', 'commissions?', 'ote', 'on-?\\s?target', 'total (?:comp|compensation|cash|rewards|earnings|package)',
    'savings?', 'saved?', 'saving', 'quotas?', 'fees?', 'costs?', 'prices?', 'priced', 'worth', 'valued?', 'values?', 'differentials?', 'overtime', 'per diem', 'tips?', 'gratuit\\w+', 'incentives?', 'spiffs?', 'awards?', 'scholarships?', 'loans?', 'forgiveness', 'debt',
    'mortgages?', 'rent', 'parking', 'uniforms?', 'dues', 'tickets?', 'transactions?', 'deals?', 'contracts?', 'accounts?', 'projects?', 'invoices?', 'payments?', 'purchases?', 'receivables?', 'payable', 'claims?', 'collections?', 'deposits?', 'cash',
    '(?:in|annual|yearly|monthly|weekly|daily|gross|net|total) sales', 'sales (?:of|goals?|targets?|volume|figures?|numbers?)', 'bill(?:ed|ing|able|s)?', 'payroll', 'minimum wage', 'minimum pay under', 'living wage', 'median', 'household', 'income', 'incomes',
    'people (?:with|who|on)', 'taxes', 'tax returns?', 'returns for', 'sells?', 'sold', 'selling', 'products?', 'merchandise', 'boots', 'clothing', 'gear', 'phones?', 'gym', 'wellness', 'health', 'hsa', 'fsa', 'education', 'learning', 'child ?care', 'meals?', 'travel', 'mileage', 'toward', 'towards', 'contribut\\w+', 'policy', 'penalt\\w+', 'fines?', 'rental', 'back pay', 'medicare', 'medicaid', 'desired', 'requirements?', 'medical', 'dental', 'vision', 'subsid\\w+', 'supplies', 'laptop', 'home office',
    'administer(?:ing)?', 'negotiat(?:e|es|ing)', 'benchmark\\w*', 'process(?:es|ing)?', 'approv\\w+', 'audit(?:s|ing)?', 'review(?:s|ing)?', 'supervis(?:e|es|ing)', 'overse\\w+', 'manag(?:e|es|ing)', 'handl(?:e|es|ing)',
    'clients?', 'customers? (?:pay|pays|paid|spend|earn)', 'customers', 'patients', 'members', 'tenants?', 'residents pay', 'families', 'parents', 'guests?', 'vendors?', 'subcontractors?', 'candidates you', 'placements?', 'competitors?',
    'additional', 'extra', 'more (?:for|per|an)', 'on top', 'increase', 'raises?', 'training (?:pay|rate|wage)', '(?:during|while|for) (?:the )?(?:paid )?training', 'paid training', 'orientation', 'on-?call', 'call pay', 'holiday pay', 'weekend pay', 'night pay', 'stand-?by',
    'average[sd]?', 'averaging', 'typical(?:ly)?', 'potential', 'top earners?', 'previously', 'formerly', 'last year', 'used to', 'not(?! to exceed)', 'never', 'example', 'e\\.g', 'equivalent', 'benefits? (?:worth|valued|package)'
  ].join('|') + ')\\b|\\+\\s*\\$', 'i');
  // an amount inside or right after which the posting says it is not plain pay
  var MIXED = /\b(?:includ\w+|with|incl\.?|inclusive of|between|of|in|from)\s+(?:\w+\s+){0,3}(?:bonus(?:es)?|commissions?|tips?|gratuit\w+|incentives?|overtime|ote|benefits)\b|\b(?:commission|tips?) (?:only|included|based)\b|\b(?:ote|on-?target|total (?:comp|compensation|cash|earnings|package))\b|\bafter (?:\w+ ){0,2}\d+ (?:days?|weeks?|months?)|\bafter (?:\w+ )?(?:training|probation\w*|certification|licens\w+)\b|\b(?:once|when|until) (?:\w+ ){0,3}(?:certified|licensed|trained|complete\w*)\b|\bfirst (?:\w+ )?(?:days|weeks|months|year)\b|^\W*(?:(?:\/|an?|per)\s*\w+|hourly|annually|yearly)?\s*\((?!plus|\+|not|no\b|excl|does)[^)]*(?:commission|bonus|tips|ote|incentive)/i;
  // the pay is for one place, one level or one shift out of several
  var PARTLY = /\b(?:candidates?|applicants?|residents?|employees|hires?|those|anyone|individuals|positions?|roles?|jobs?|workers?|if|when)\s+(?:who (?:are|live|reside|work)\s+)?(?:(?:based|located|living|residing|hired|working|performed|filled)\s+)?(?:in|within|near|outside(?: of)?)\s+(?!(?:good|the (?:first|field)|accordance|our|this|addition|question)\b)|\byou(?:'re| are| live| work| reside| will be)?\b[^.\n]{0,20}\b(?:based |located |living |residing )?in\b[^.\n]{0,60}\b(?:salary|pay|range|compensation|wage)\b|\bonly\b|\b(?:varies|vary|differs?|different|higher|lower|adjusted)\b[^.\n]{0,50}\b(?:location|locations|state|city|cities|market|markets|region|geograph\w+|metro|shift|level|tier)\b|\b(?:other|some|certain|select|most|all other) (?:locations?|states?|cities|markets?|regions?|offices|sites)\b|\bgeo(?:graphic)?[- ](?:zone|tier|differential)|\b(?:zone|tier|level|grade|step) (?:[1-9ivx]+|[a-c])\b\s*[:\-]/i;
  // somebody else's pay: "cashiers who earn $15", "people with salaries of $50,000"
  var THEIRS = /\b(?:people|persons?|those|families|clients|customers|staff|employees|workers|teams?|households|borrowers|donors|members|\w+ers)\s+(?:with|who|that|whose|earning|making)\b[^.\n]*$/i;
  // a hope or a guess, not a stated pay
  var GUESS = /\b(?:earn(?:s|ing|ings)?|can make|could make|around|about|approximately|approx|roughly|estimated?|target(?:ed)?)\b[^.\n]*$/i;
  var ALL_COMMISSION = /\b(?:100 ?%|straight|full|pure|all|uncapped) commissions?\b|\bcommission[- ]?(?:only|based)\b|\bcommissions?\b[^.\n]{0,20}\b(?:only|included)\b|\binclud\w+ commissions?\b|\bno base\b|\b(?:paid|pay|job|position) (?:is |on |by )?(?:all |on )?commission\b/i;
  var VARIES = /\b(?:pay|salary|salaries|rates?|ranges?|compensation|wages?)\b[^.\n]{0,30}\b(?:varies|differs?|(?:is|are) (?:set|adjusted|determined|based|different|higher|lower)|depends?)\b[^.\n]{0,30}\b(?:location|state|city|market|region|geograph\w+|zone|tier|level|shift|site|office)s?\b|\b(?:more|less|higher|lower) in [A-Z]/i;
  var FOREIGN = /[\u20ac\u00a3\u00a5\u20b9\u20a6\u20b1]|\b(?:CAD|AUD|NZD|SGD|HKD|MXN|GBP|EUR|INR|pesos?|euros?)\b|\b(?:C|CA|A|AU|NZ|S|HK|R|MX)\$/;
  // everything below such a heading is about other jobs
  var OTHER_JOBS = /^[^\S\n]*[^\w\n]*(?:(?:similar|related|recommended|more|other|featured|nearby)\s+(?:jobs?|openings?|positions?|roles?|opportunit\w+|postings?)|people also (?:viewed|searched)|jobs? you (?:may|might)|you (?:may|might) also (?:like|be interested)|see more jobs|also hiring|we(?:'re| are) also hiring)\b[^\n]{0,60}$/im;

  function clean(v) {
    return String(v == null ? '' : v).slice(0, LIMIT)
      .replace(/\r\n?/g, '\n').replace(/[\u00a0\u2000-\u200a\u202f\u3000\t]/g, ' ').replace(/[\u200b-\u200f\u2060\ufeff\u00ad*]/g, '')
      .replace(/[\u2010-\u2015\u2212~]/g, '-').replace(/\uff04/g, '$').replace(/[\u2018\u2019]/g, "'").replace(/\|/g, '\n')
      .replace(/\bUSD?\s?\$/g, '$').replace(/\bUSD\s?(?=\d)/g, '$');
  }

  function value(num, k) { return parseFloat(num.replace(/,/g, '')) * (k ? 1000 : 1); }

  // where the sentence and the smaller clause around an amount start and end
  function edge(text, from, step, stop) {
    for (var i = from; i >= 0 && i < text.length; i += step) if (stop(i)) return i;
    return step < 0 ? -1 : text.length;
  }
  function lineEnd(text) { return function (i) { return text[i] === '\n'; }; }
  function sentenceEnd(text) {
    return function (i) {
      return text[i] === '\n' || text[i] === ';' || (/[.!?]/.test(text[i]) && /^(?:\s|$)/.test(text.slice(i + 1, i + 2)) && !/\b(?:approx|yr|hr|wk|mo|no|st|incl|dept|u\.s)$/i.test(text.slice(Math.max(0, i - 7), i)));
    };
  }

  // the line above, when it is a short heading for this one
  function heading(text, lineStart) {
    var above = text.slice(0, Math.max(0, lineStart)).replace(/\s+$/, ''), row = above.slice(above.lastIndexOf('\n') + 1).trim();
    return row && row.length <= 70 && !/\$/.test(row) && !/[.!?]$/.test(row) && !/^[-\u2022\u00b7]/.test(row) ? row : '';
  }

  function amounts(text) {
    var re = new RegExp('\\$\\s?(' + NUM + ')' + END + '(?:[^\\S\\n]?(k)\\b)?(?:' + JOIN + '(\\$\\s?)?(' + NUM + ')' + END + '(?:[^\\S\\n]?(k)\\b)?)?', 'gi'), out = [], m;
    while ((m = re.exec(text))) {
      var a = { at: m.index, end: m.index + m[0].length, low: value(m[1], m[2]), high: null, bad: false };
      if (m[4]) {
        // "$20 and 5 years", "$18 to 2 people": the second number only counts with its own $ or when it is written like the first
        var second = value(m[4], m[5]), alike = m[3] || m[5] || /,/.test(m[4]) || (!/,/.test(m[1]) && !m[2] && /\.\d\d$/.test(m[4])) || (!/,/.test(m[1]) && second > a.low && second <= a.low * 3 && /^\s*(?:\/|an?\b|per\b|hourly|usd)/i.test(text.slice(a.end)));
        if (alike) {
          a.high = second;
          if (m[5] && !m[2] && a.low < 1000) a.low *= 1000;   // $68-76K
          if (/\band\b/i.test(m[0]) && !/\bbetween\s*$/i.test(text.slice(0, m.index))) a.bad = true;   // "$18 and $22": two amounts, not a range
          if (!(a.high > a.low) || a.high > a.low * 3) a.bad = a.high !== a.low || a.bad;
        } else { a.end = m.index + text.slice(m.index).search(new RegExp('(?:' + JOIN + ')' + (m[4].replace(/[.]/g, '\\.')))); re.lastIndex = a.end; }
      }
      var tail = text.slice(a.end);
      // "$2 million", "$4.5M", "$500 billion"
      a.big = /^\s?(?:m|mm|b|bn|million|billion|mil|trillion)\b/i.test(tail);
      if (/^\+?\s*(?:-|to\b)\s*\$?\d/i.test(tail)) a.bad = true;   // a third number
      out.push(a);
    }
    // numbers with no $ that look like one more pay: "New York: 80,000 - 90,000" or "80k-90k"
    var bare = /(^|[^$\d.,])(\d{2,3}(?:,\d{3}|\s?k\b))\s*(?:-|\bto\b)\s*\$?(\d{2,3}(?:,\d{3}|\s?k\b))/gi;
    while ((m = bare.exec(text))) {
      var from = m.index + m[1].length;
      if (!out.some(function (x) { return from < x.end && x.at < m.index + m[0].length; })) out.push({ at: from, end: m.index + m[0].length, low: value(m[2].replace(/\s?k/i, ''), /k/i.test(m[2])), high: value(m[3].replace(/\s?k/i, ''), /k/i.test(m[3])), bad: false, bare: true });
    }
    return out.sort(function (x, y) { return x.at - y.at; });
  }

  // one amount: its unit, and whether the posting calls it the pay ('pay'), calls it something else ('other'), or neither ('doubt')
  function judge(text, a, list, i) {
    var prevEnd = i ? list[i - 1].end : 0, nextAt = i + 1 < list.length ? list[i + 1].at : text.length;
    var lineStart = edge(text, a.at - 1, -1, lineEnd(text)), sStart = Math.max(edge(text, a.at - 1, -1, sentenceEnd(text)), -1), sEnd = edge(text, a.end, 1, sentenceEnd(text));
    var before = text.slice(sStart + 1, a.at), after = text.slice(a.end, sEnd), sentence = before + ' ' + after;
    var head = /^\W*$/.test(text.slice(lineStart + 1, a.at)) || !PAY.test(text.slice(lineStart + 1, a.at)) && text.slice(lineStart + 1, a.at).trim().length < 25 ? heading(text, lineStart) : '';

    // the unit right after the amount, or in the label right before it
    var tail = after.replace(/^\s*\+/, '').replace(/^[\s,]*(?:usd\b|dollars\b)?[\s,(]*(?:gross\b\s*)?/i, ''), unit = '', said = false;
    UNITS.forEach(function (u) { if (!unit && u[1].test(tail)) { unit = u[0]; said = true; } });
    a.odd = !unit && OTHER_UNIT.test(tail);
    var label = (head + '\n' + text.slice(Math.max(sStart + 1, prevEnd), a.at)).toLowerCase(), told = '';
    [['hour', /\bhourly\b|\bper hour\b|\/\s?hr\b/], ['week', /\bweekly (?:pay|rate|salary|wage|compensation)\b|\bper week\b/], ['month', /\bmonthly (?:pay|rate|salary|wage|compensation|base)\b|\bper month\b/], ['year', /\b(?:annual|yearly|annualized)\b|\bper year\b/]]
      .forEach(function (u) { if (u[1].test(label)) told = told && told !== u[0] ? 'both' : u[0]; });
    if (!unit && !a.odd && told !== 'both') unit = told;
    else if (said && told && told !== unit) a.bad = true;   // "Annual salary: $5,000 per month"
    var top = a.high || a.low, short = /\b(?:contract|temporary|seasonal|temp)\b|\b\d+[- ]?(?:month|week)\b/i;
    if (!unit && !a.odd && a.low >= 20000 && top >= 20000 && SALARY.test(label) && !short.test(text.slice(lineStart + 1, edge(text, a.end, 1, lineEnd(text))) + head)) unit = 'year';
    a.unit = unit; a.said = said;

    // the clause: what belongs to this amount and not to the one next to it
    var left = text.slice(Math.max(sStart + 1, prevEnd), a.at).split(/\s(?:plus|and|with|including|as well as)\s(?!.*\bbetween\b)|[(),]|\s\+\s/i).pop();
    var right = text.slice(a.end, Math.min(sEnd, nextAt)).split(/\s(?:plus|and|with|including|as well as)\s|[(),+]/i)[0];
    var clause = left + ' ' + right;
    var other = OTHER.test(clause) || (!PAY.test(before) && OTHER.test(head)) || a.big;
    // "sign-on bonus of up to, for the right person, $5,000": a comma does not make it pay
    if (!other && !PAY.test(clause + ' ' + head) && OTHER.test(before)) other = true;

    a.called = PAY.test(clause + ' ' + head); a.kind = 'doubt';
    if (other) {
      // "Budget Analyst, New York: salary $80,000 a year": a pay word next to the other word leaves it open
      a.kind = !a.big && STRONG.test(clause) && !/\b(?:bonus|sign-?\s?on|401|commissions?|ote|on-?target|total|differential|minimum wage|training|tuition|stipend|average)\b/i.test(clause) ? 'doubt' : 'other';
      return a;
    }
    if (a.bad || a.odd || !unit || a.bare) return a;
    if (a.low < SANE[unit][0] || top > SANE[unit][1]) return a;
    if (MIXED.test(sentence) || MIXED.test(after) || THEIRS.test(before) || GUESS.test(before) || PARTLY.test(head + ' ' + sentence)) { a.stop = true; return a; }
    // called the pay in its own sentence or in the heading, or a line that is nothing but the amount
    var alone = text.slice(lineStart + 1, edge(text, a.end, 1, lineEnd(text))).replace(text.slice(a.at, a.end), '').replace(/\b(?:per|an?|year|yr|hour|hr|week|month|annually|hourly|yearly|weekly|monthly|usd|doe|up to|from|starting at|full-?time|part-?time|depending on experience|based on experience|w-?2)\b/gi, '').replace(/[\W_]+/g, '');
    // the line above counts as the label only when it is one, and the amount then stands alone at the start of its line
    var opens = !/\w/.test(before), title = !/\S/.test(text.slice(0, lineStart + 1)) && before.length < 70;
    var named = LABEL.test(left) || LABEL.test(before) || OFFER.test(left) || (opens && LABEL.test(head));
    if (!RIGHT.test(after)) return a;
    if (!(named || (said && (!alone || ((unit === 'hour' || unit === 'week') && opens) || (unit === 'hour' && title) || (/\b(?:doe|depending on experience|based on experience)\b/i.test(after) && opens))))) return a;
    var lead = left.slice(-24), floor = /(?:\bfrom|\bstart(?:s|ing)?(?: (?:pay|salary|wage|rate))?(?: is| of)?(?: at| from)?|\bat least|\bminimum(?: of)?|\bmin\.?)\s*:?\s*$/i.test(lead) || /^\s*(?:\+|(?:and|or) (?:up|more|above)\b)/i.test(after) || /^\W*(?:(?:\/|an?|per)\s*(?:hour|hr|year|yr|week|wk|month|mo)|hourly|annually|yearly)?\s*(?:\+(?!\s*[\w$(])|(?:and|or) (?:up|more|above)\b|to start\b)/i.test(after);
    var ceiling = /\b(?:up to|as (?:much|high) as|max(?:imum)?(?: of)?\.?|no more than|not to exceed)\s*:?\s*$/i.test(lead);
    a.kind = 'pay';
    if (a.high === null) { if (ceiling) { a.high = a.low; a.low = null; } else if (!floor) a.high = a.low; }
    else if (ceiling) a.kind = 'doubt';
    return a;
  }

  function money(n) { return '$' + n.toFixed(n % 1 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function words(p) {
    var each = p.unit === 'hour' ? ' an hour' : ' a ' + p.unit;
    if (p.low === null) return 'up to ' + money(p.high) + each;
    if (p.high === null) return money(p.low) + each + ' and up';
    return money(p.low) + (p.high === p.low ? '' : ' to ' + money(p.high)) + each;
  }

  function read(raw) {
    if (typeof raw !== 'string') return null;
    var text = clean(raw), cut = OTHER_JOBS.exec(text);
    if (raw.length > LIMIT) return null;   // the end we did not read may say something else
    if (cut) text = text.slice(0, cut.index);
    if (text.indexOf('$') < 0 || FOREIGN.test(text) || VARIES.test(text) || ALL_COMMISSION.test(text)) return null;
    if (/\$\s?\d[\d,.]*\d/.test(text) && /\$\s?(?:\d{1,3}(?:,\d{3})*,\d{1,2}(?!\d)|\d+,\d{4,}|\d{1,3}\.\d{3}(?!\d)|\d{1,3} \d{3}\b)/.test(text)) return null;   // $6,8000, $68.000, $68 000
    var list = amounts(text);
    list.forEach(function (a, i) { judge(text, a, list, i); });
    var pay = list.filter(function (a) { return a.kind === 'pay'; });
    if (!pay.length || list.some(function (a) { return a.stop; })) return null;
    var p = pay[0];
    if (pay.some(function (a) { return a.low !== p.low || a.high !== p.high || a.unit !== p.unit; })) return null;
    // an amount we could not place that may be another pay: then we do not know
    var lo = p.low === null ? p.high : p.low, hi = p.high === null ? p.low : p.high;
    if (list.some(function (a) {
      if (a.kind !== 'doubt') return false;
      if ((a.odd || a.bad) && a.called) return true;
      // the size of a year's worth, only to see whether it could be the pay at all; never shown
      var year = a.said ? YEAR[a.unit] / YEAR[p.unit] : 1;
      return a.low * year <= hi * 3 && (a.high || a.low) * year >= lo / 3;
    })) return null;
    var out = { low: p.low, high: p.high, unit: p.unit };
    out.text = words(out);
    return out;
  }

  // ---------------------------------------------------------------- the page
  function count(what, state) {
    try { root.ATSAnalytics.track('sell_line_' + what, { block: 'posting_pay', wording: SHOW, state: state }); } catch (e) {}
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function mount(host, text, opts) {
    opts = opts || {};
    var box = null, now = '', seen = null, counted = false, gone = false;
    var near = opts.pay || (host.closest && host.closest('form') || document).querySelector('[data-pay]');
    function clicked() { if (box) count('clicked', now); }
    function clear() { if (seen) seen.disconnect(); seen = null; if (box) box.remove(); box = null; now = ''; }
    function draw(raw) {
      if (gone) return null;
      var p = SHOW ? read(raw) : null;
      if (!p) { clear(); return null; }
      if (box && box.getAttribute('data-pay-text') === p.text) return p;
      clear();
      now = p.unit;
      box = el('div', 'sl sl-pay'); box.setAttribute('data-pay-text', p.text);
      var one = el('p', 'sl-pay__job'), two = el('p', 'sl-pay__you');
      one.append(SHOW === 'b' ? 'The job: ' : 'This job lists ', el('b', '', p.text), '.');
      two.append(SHOW === 'b' ? 'The resume for it: ' : 'Your resume for it is ', el('b', '', PRICE), '.');
      box.append(one, two);
      if (typeof opts.go === 'function') {
        var b = el('button', 'btn btn--main sl-btn', 'Get my resume for it, ' + PRICE);
        b.type = 'button'; b.addEventListener('click', function () { clicked(); opts.go(); });
        box.append(b);
      }
      host.append(box);
      if (!counted && root.IntersectionObserver) {
        seen = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { counted = true; seen.disconnect(); count('shown', now); } }, { threshold: 0.5 });
        seen.observe(box);
      }
      return p;
    }
    if (near && typeof opts.go !== 'function') near.addEventListener('click', clicked);
    draw(text);
    return { update: draw, destroy: function () { if (gone) return; clear(); gone = true; if (near) near.removeEventListener('click', clicked); } };
  }

  root.ATSPostingPay = { read: read, mount: mount };
})(typeof window === 'undefined' ? globalThis : window);
