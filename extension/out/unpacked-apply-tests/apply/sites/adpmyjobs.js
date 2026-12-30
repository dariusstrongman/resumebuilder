// ADP MyJobs (myjobs.adp.com), another product than ADP Workforce Now. ONLY RECOGNISED. Its first "Apply" already sends the application, before any question is shown
// (seen by atsfill on live postings, October 2026, see THIRD-PARTY.md). So we show no button to the engine, fill in nothing, and the person applies there themselves.
(globalThis.applySites ||= {}).adpmyjobs = {
  id: 'adpmyjobs', name: 'ADP MyJobs',
  origins: ['https://myjobs.adp.com/*'],
  host: /^myjobs\.adp\.com$/,
  open: (url) => { const hit = url.pathname.match(/^\/([\w-]+)\/cx\/(?:job\/(\d+)|job-details)\/?$/), id = hit?.[2] || url.searchParams.get('reqId') || ''; return hit && /^\d+$/.test(id) ? `${url.origin}/${hit[1]}/cx/${hit[2] ? `job/${id}` : `job-details?reqId=${id}`}` : ''; },
  key: (url) => url.pathname.match(/\/cx\/job\/(\d+)/)?.[1] || (/\/cx\/(job-details|app)\/?$/.test(url.pathname) && url.searchParams.get('reqId')) || '',
  where: () => 'byhand', skip: () => true,   // no field is even looked at
  form: () => null, submit: () => null, next: () => null, fill: async () => false, received: () => '',   // sent or not is the person's word
  stop: () => /\/auth\/?$/.test(location.pathname) ? 'signin' : null
};
