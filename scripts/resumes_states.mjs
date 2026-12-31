// resumes_states.mjs (12-30): the Resumes page in every state, one invented person. Used by scripts/resumes_preview.mjs (click through them) and scripts/test-glide-resumes.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, resume, job, sessions, PRO, PACK, day } from './dashboard_world.mjs';
const PAPER = readFileSync(join(ROOT, 'tests/papers/one-page.txt'), 'utf8');      // one invented person; the test server makes each file from the words of its resume (scripts/invented_pdf.mjs)
const JOBS = [['HR Assistant', 'Larkspur Supply Co.'], ['HR Coordinator', 'Bright Harbor Foods'], ['People Operations Assistant', 'Juniper Freight'], ['Recruiting Coordinator', 'Copperline Tools'], ['Onboarding Specialist', 'Maple & Main'], ['Payroll Clerk', 'Redfern Medical'], ['Training Coordinator', 'Oakhollow Homes'], ['Staffing Assistant', 'Tidewater Paper'], ['Office Manager', 'Summit Lane Outfitters'], ['Benefits Assistant', 'Fernbrook Dairy']];
const LETTER = (role, firm) => `DANIELLE OSEI\n\nDear Hiring Team,\n\nI am applying for the ${role} position at ${firm}. For ten years I have hired, onboarded and scheduled restaurant staff, and I am finishing my HR management certificate.\n\nAt Copper Kettle Grill I onboard about 30 people a year and keep the I-9 and personnel records for a staff of 42.\n\nI would be glad to talk about how I can help your team.\n\nSincerely,\n\nDanielle Osei`;
export const cv = (i, more = {}) => {
  const [role, firm] = JOBS[i % 10]; let t = PAPER; if (i) t = t.replace(/^RESTAURANT GENERAL MANAGER \|.*$/m, 'RESTAURANT GENERAL MANAGER | ' + role.toUpperCase()).replace('moving into human resources', 'moving into ' + role.toLowerCase().replace(/^hr/, 'HR') + ' work');
  return resume(i, { target_role: role, target_company: firm, tailored_resume_text: t, cover_letter_text: i % 3 ? null : LETTER(role, firm), ...more });
};
const some = (n) => Array.from({ length: n }, (_, i) => cv(i)), who = { profiles: [{ id: 'u-1', display_name: 'Danielle', target_role: 'HR Assistant' }] };
const used = [job(0, { id: 'j-a', resume_id: 'r-0', role: 'HR Assistant', company: 'Larkspur Supply Co.', status: 'interview' }), job(1, { id: 'j-b', resume_id: 'r-1', role: 'HR Coordinator', company: 'Bright Harbor Foods' })];
const LONG = 'Senior Regional Director of Integrated Human Resources Operations and Workforce Planning (Bilingual Preferred), final version 7';
const old = (n) => new Date(Date.now() - n * 864e5).toISOString();
export const inject = "<script>window.ATSPaperBase = '/assets/vendor/pdfjs-3.11.174/';</script>";      // the page reader kept in this repo, so nothing is loaded from outside
export const STATES = {
  'none': { name: 'No resume yet, free', t: { ...who } },
  'none-pro': { name: 'No resume yet, Pro', t: { ...who, ...PRO } },
  'one': { name: 'One resume, free', t: { ...who, resumes: [cv(0)] } },
  'three-free': { name: 'Three, free, one file about to go', t: { ...who, resumes: [cv(0), cv(1), cv(2, { created_at: old(26) })] } },
  'three-pack': { name: 'Three, with a ten-pack', t: { ...who, ...PACK, resumes: some(3) } },
  'three-pro': { name: 'Three, Pro', t: { ...who, ...PRO, resumes: some(3), applications: used, resumego_sessions: sessions(3) } },
  'two': { name: 'Two, Pro', t: { ...who, ...PRO, resumes: some(2), applications: used } },
  'seven': { name: 'Seven, Pro', t: { ...who, ...PRO, resumes: some(7), applications: used } },
  'eight': { name: 'Eight, Pro', t: { ...who, ...PRO, resumes: some(8), applications: used } },
  'fifty': { name: 'Fifty, Pro', t: { ...who, ...PRO, resumes: some(50), applications: used } },
  'two-hundred': { name: 'Two hundred, Pro', t: { ...who, ...PRO, resumes: some(200), applications: used } },
  'sixty': { name: 'Sixty, Pro', t: { ...who, ...PRO, resumes: some(60), applications: used, resumego_sessions: sessions(40) } },
  'long': { name: 'Very long names, Pro', t: { ...who, ...PRO, resumes: [cv(0, { title: LONG }), cv(1, { target_role: LONG, target_company: 'Whitcombe, Ashgrove and Fennimore Family Department Stores of North Texas' }), cv(2, { title: 'Maximiliana-Theodora-Featherstonehaugh-Wellington-the-Third-Resume-Final' }), cv(3)] } },
  'no-picture': { name: 'Files that cannot be drawn, Pro', noPdf: { resume_pdf_base64: 'JVBERi0gdGhpcyBpcyBub3QgYSBwYWdl' }, t: { ...who, ...PRO, resumes: [cv(0, { tailored_resume_text: '', cover_letter_text: null }), cv(1, { tailored_resume_text: null }), cv(2)] } },
  'slow': { name: 'Slow: words after 2 seconds, the file after 5, Pro', delay: (q) => (q.path === '/__order' || q.mode ? 5000 : /tailored_resume_text/.test(q.cols || '') ? 2000 : 0), t: { ...who, ...PRO, resumes: some(3) } },
  'no-list': { name: 'The list does not load', fail: (q) => q.table === 'resumes', t: { ...who, ...PRO } }
};
export { day };
