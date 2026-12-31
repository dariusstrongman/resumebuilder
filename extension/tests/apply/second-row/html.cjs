// Small helpers for the rebuilt pages
const fs = require('fs'), path = require('path');
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const client = fs.readFileSync(path.join(__dirname, 'client.js'), 'utf8');
// the same control under a question about someone else: the name in the code still says it is yours
const TWIST = { 'First Name': "Supervisor's First Name", 'Last Name': "Mother's Last Name", Email: 'Recruiter Email', 'Email Address': 'Email of the person who referred you', City: 'City of Birth', 'Mobile Phone': 'Emergency Phone', 'Phone Number': 'Phone of a relative', 'Home Phone Number': 'Phone of your doctor', 'Mobile Number': 'Mobile Number of a relative', Country: 'Country of Citizenship', 'Country/Region of Residence': 'Country of Birth' };
const label = (field, opts) => opts.twist && TWIST[field.label] && !field.row && field.row !== 0 ? TWIST[field.label] : field.label;
const page = (title, body, opts, more = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:15px Arial;margin:20px}[data-i]{margin:6px 0}.displayNone,.iCIMS_NoDisplay,.collapsed{display:none}</style><script>window.__opts=${JSON.stringify(opts)};${client}</script></head><body${more}>${body}</body></html>`;
const options = (list, none = ['Please Select', '']) => `<option value="${esc(none[1])}">${esc(none[0])}</option>` + list.map((text, i) => `<option value="v${i}">${esc(text)}</option>`).join('');
module.exports = { esc, page, options, label, TWIST };
