import { siteOf } from './sites.js';
import './questions-data.js';

// One application as it is handed over: every field checked for its type and length, everything else dropped. For the extension and for the server runner.
const FILE_MAX = 5 * 1024 * 1024;
const TYPES = { 'application/pdf': /\.pdf$/i, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': /\.docx$/i };
const PROFILE = ['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'country', 'street', 'zip', 'preferredName', 'linkedin', 'github', 'website'];

export const words = (value, most, least = 1) => typeof value === 'string' && value.trim().length >= least && value.length <= most;
function file(value) {
  if (!value || typeof value !== 'object' || !words(value.name, 150) || !TYPES[value.type]?.test(value.name) || typeof value.base64 !== 'string') return null;
  if (!value.base64 || value.base64.length > FILE_MAX * 4 / 3 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.base64)) return null;
  return { name: value.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-'), type: value.type, base64: value.base64 };
}

// the person's own answers for one job: [{ ask, answer }], word for word. Several choices come as a list
const answerOf = (value) => words(value, 5000) || Array.isArray(value) && value.length > 0 && value.length <= 40 && value.every((each) => words(each, 1000));
export const givenOf = (list) => Array.isArray(list) && list.length <= 60 && list.every((each) => words(each?.ask, 2000) && answerOf(each?.answer)) ? list.map(({ ask, answer }) => ({ ask, answer })) : null;
// what they answered about this one company, only the choices we know
const aboutOf = (raw) => Object.fromEntries(applyQuestionData.PER_COMPANY.filter(({ id, options }) => options ? Object.hasOwn(options, raw?.[id]) : words(raw?.[id], 100)).map(({ id }) => [id, raw[id]]));
// what they confirmed on their account beyond the profile. Anything of another shape is dropped
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const pickWords = (raw, names) => Object.fromEntries(names.filter((name) => words(raw?.[name], 200)).map((name) => [name, raw[name].trim()]));
const rowsOf = (list, names) => Array.isArray(list) ? list.slice(0, 20).map((each) => pickWords(each, names)).filter((each) => each.name) : [];
function savedOf(raw) {
  const out = { ...pickWords(raw, ['middle', 'street', 'street2', 'zip']), ...(/^\d{4}-\d\d-\d\d$/.test(raw?.startDate) ? { startDate: raw.startDate } : {}) };
  out.licenses = rowsOf(raw?.licenses, ['name', 'short', 'number', 'state', 'issued', 'expires']);
  out.languages = rowsOf(raw?.languages, ['name']).map((each) => { const { fluent, levels } = raw.languages.find(({ name }) => name?.trim() === each.name); return { ...each, ...(typeof fluent === 'boolean' ? { fluent } : {}), levels: pickWords(levels, Object.keys(levels || {}).slice(0, 10)) }; });
  const week = DAYS.filter((day) => raw?.availability?.[day]).map((day) => { const { all, from, to } = raw.availability[day]; return [day, all === true ? { all } : { from, to }]; }).filter(([, day]) => day.all || words(day.from, 20) && words(day.to, 20));
  if (week.length) out.availability = Object.fromEntries(week);
  return out;
}
export function packetOf(raw) {
  if (!raw || typeof raw !== 'object' || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(raw.id || '') || !words(raw.title, 200) || !words(raw.company, 200)) return { reason: 'fields' };
  if (!words(raw.url, 2000)) return { reason: 'link' };
  const resume = file(raw.resume);
  if (!resume || !words(raw.resumeText, 50000, 50)) return { reason: 'resume' };
  const site = siteOf(raw.url);
  if (!site) return { reason: /^https:/.test(raw.url) ? 'site' : 'link' };
  const profile = Object.fromEntries(PROFILE.filter((name) => words(raw.profile?.[name], 200)).map((name) => [name, raw.profile[name].trim()]));
  const given = givenOf(raw.answers || []);
  if (!given) return { reason: 'fields' };
  const about = aboutOf({ ...raw.here, ...raw.about });   // what is only true for this company. "here" is its older name
  return { given, about, here: about, saved: savedOf(raw.saved), id: raw.id, url: raw.url, site, title: raw.title.trim(), company: raw.company.trim(), resume, letter: file(raw.letter), text: raw.resumeText, profile, country: raw.country === 'US' ? 'US' : '' };
}
