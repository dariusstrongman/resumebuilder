/* sell-facts.js (12-30): the only place a number from outside is written. Every page takes the words, the source and the link from here.
   Rules: "got interviews at" and "callbacks" only. Never "gets you", "doubles", our own result, or a number without its source link.
   Each source was opened and read on the day in `checked`. */
(function () {
  var facts = {
    tailored: {
      text: 'In a Huntr study of 2,121 job seekers, the same people got about 35% more interviews when they tailored: 4.9% of applications vs 3.6%.',
      short: 'The same people got about 35% more interviews when they tailored (4.9% vs 3.6%, Huntr).',
      source: 'Huntr, 2,121 people with at least three tailored and three other applications each, from its users’ own records',
      link: 'https://huntr.co/blog/how-to-tailor-resume-to-job-description', checked: '2026-12-30'
    },
    speed: {
      text: '41% of applications arrive in a job’s first two days. Yours can be ready in about a minute.',
      short: '41% of applications arrive in a job’s first two days.',
      source: 'St. Louis Fed, about 80 million applications',
      link: 'https://www.stlouisfed.org/on-the-economy/2018/april/how-quickly-people-apply-jobs', checked: '2026-12-30'
    },
    letter: {
      text: 'Tailored letters got 53% more callbacks than no letter in a 7,287-application study.',
      short: 'You’re applying without a letter. Tailored ones got 53% more callbacks in one study.',
      source: 'ResumeGo, July 2019 to January 2020',
      link: 'https://www.resumego.net/research/cover-letters/', checked: '2026-12-30'
    }
  };
  var seen = 'atshack:facts';
  function visit() { try { return JSON.parse(sessionStorage.getItem(seen)) || {}; } catch (e) { return {}; } }
  /* Puts one fact into an element that carries data-fact="name" (and data-fact-short for the short words). A fact is shown on one page per visit. */
  function mount(root) {
    (root || document).querySelectorAll('[data-fact]').forEach(function (box) {
      var name = box.dataset.fact, fact = facts[name], had = visit();
      if (!fact || box.dataset.ready || (had[name] && had[name] !== location.pathname)) return;
      box.dataset.ready = '1';
      had[name] = location.pathname;
      try { sessionStorage.setItem(seen, JSON.stringify(had)); } catch (e) {}
      box.append((box.hasAttribute('data-fact-short') ? fact.short : fact.text) + ' ');
      var link = document.createElement('a');
      link.href = fact.link; link.target = '_blank'; link.rel = 'noopener'; link.title = fact.source; link.textContent = 'See the study';
      link.addEventListener('click', function (e) { e.stopPropagation(); if (window.ATSAnalytics) ATSAnalytics.track('sell_click', { offer: 'fact_' + name }); });
      box.append(link); box.hidden = false;
      if (window.ATSAnalytics) ATSAnalytics.track('sell_shown', { offer: 'fact_' + name });
    });
    if (window.applyModeUI) window.applyModeUI();   // the letter line changes with the mode
  }
  window.ATSFacts = { facts: facts, mount: mount, shown: function () { return Object.keys(visit()); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mount(); }); else mount();
})();
