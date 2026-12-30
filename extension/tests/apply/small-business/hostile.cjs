// The same forms on a bad day. Each case changes one real shape. `key` stays as it was written, unless the case adds questions of its own.
module.exports = (id, shapes, keys) => {
  const names = Object.keys(shapes), out = {};
  const add = (group, name, change = {}, extra) => { const shape = structuredClone(shapes[name]); let key = [...keys[name]]; if (extra) key = extra(shape, key) || key; out[`${group} ${name}`] = { ...shape, group, key, hostile: change.hostile, ...change }; };
  const some = { careerplug: ['careerplug-02', 'careerplug-11'], jazzhr: ['jazzhr-03', 'jazzhr-12'], paylocity: ['paylocity-01-1', 'paylocity-two-1'], hireology: ['hireology-11', 'hireology-02'] }[id];
  const city = { careerplug: 'app_applicant_attributes_city', jazzhr: 'resumator-city-value', paylocity: 'public-site-address-city', hireology: 'city-0-0' }[id];
  const phone = { careerplug: 'app_applicant_attributes_phone', jazzhr: 'resumator-phone-value', paylocity: 'info.cellPhone', hireology: 'home_phone-0-0' }[id];
  for (const name of some) {
    add('slow page', name, { hostile: { slow: 4000, lists: 900 } });
    add('built again, values kept', name, { hostile: { redraw: 250 } });
    add('built again, all lost', name, { hostile: { forget: 400 } });
    add('one box emptied at once', name, { hostile: { wipe: [city, 300] } });
    add('one box emptied late', name, { hostile: { wipe: [phone, id === 'paylocity' ? 3900 : 1900] } });
    // questions that look like ours and are about someone else, or ask the other way round
    add('trick questions', name, {}, (shape, key) => {
      const text = { careerplug: (n) => ({ kind: 'text', id: `app_answer_sets_attributes_${90 + n}_answer_text`, name: `app[answer_sets_attributes][${90 + n}][answer_text]` }), jazzhr: (n) => ({ kind: 'text', id: `resumator-questionnaire-q99${n}`, name: `resumator-questionnaire[99${n}]` }),
        paylocity: (n) => ({ kind: 'textarea', id: `screener-question-9${n}-textarea`, name: '', section: 'Additional Questions' }), hireology: (n) => ({ kind: 'textarea', id: `custom_trick_${n}-0-0`, name: '', section: 'Other Information' }) }[id];
      const ask = ["Emergency contact phone number", "Supervisor's name", 'Name and phone of a reference', 'Will you require sponsorship to work in the United States?', 'Is there any reason you could NOT work legally in this country?', 'I do not have a disability (type yes or no)',
        'Have you never been convicted of a felony?', 'Type your full name as your electronic signature', 'Current hourly pay', 'City where you would like to work', 'State your reason for leaving', 'May we text you at this phone number?', "Your spouse's employer", 'Email of your last manager', 'First name of the person who referred you', 'Are you not a protected veteran?'];
      ask.forEach((label, n) => { const star = id === 'careerplug' || id === 'jazzhr' ? '*' : ''; shape.fields.push({ ...text(n), label: label + star, required: true }); key.push('leave'); });
      return key;
    });
  }
  if (id === 'paylocity') {
    // its own resume reader: right, in another order, and half right
    const base = { 'info.firstName': 'ROBIN', 'info.lastName': 'VALE', 'public-site-address-city': 'Seattle' };
    add('its reader, switched off by us', 'paylocity-two-1', { parsed: { ...base, 'workHistory.companyName.0': 'Juniper Freight', 'txt-workHistory-startDate-0': '12/2026' } });
    const on = { hostile: { stubborn: true } };   // and if the page reads the resume anyway
    add('reader: same order', 'paylocity-two-1', { ...on, parsed: { ...base, 'workHistory.companyName.0': 'Fern Movers', 'workHistory.position.0': 'Dispatcher', 'workHistory.companyName.1': 'Juniper Freight', 'workHistory.responsibilities.1': 'Checked in 40 loads a week' } });
    add('reader: other order', 'paylocity-two-1', { ...on, parsed: { ...base, 'workHistory.companyName.0': 'Juniper Freight', 'workHistory.position.0': 'Warehouse Clerk', 'workHistory.responsibilities.0': 'Checked in 40 loads a week', 'workHistory.companyName.1': 'Fern Movers' } });
    add('reader: no company', 'paylocity-two-2', { ...on, parsed: { ...base, 'workHistory.position.0': 'Weekend Driver', 'info.phone': '555-0100' } });
  }
  if (id === 'hireology') for (const job of ['Medical Assistant', 'Shift Supervisor', 'Bank Teller']) add('job title sets off the guard', 'hireology-04', { job }, (shape) => { shape.fields.forEach((field) => { if (/^Apply for/.test(field.section || '')) field.section = 'Apply for ' + job; }); });
  return out;
};
