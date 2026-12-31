// Short words for the rebuilt forms. A field: { label, kind, name, req, options, section, row, pre, note }.
const f = (label, kind = 'text', more = {}) => ({ label, kind, ...more });
const req = (label, kind = 'text', more = {}) => f(label, kind, { ...more, req: true });
const YN = ['Yes', 'No'];
const US = ['Afghanistan', 'Canada', 'Mexico', 'United Kingdom', 'United States', 'United States Minor Outlying Islands', 'Uruguay'];
const STATES = ['Alabama', 'California', 'District of Columbia', 'Illinois', 'New York', 'Oregon', 'Texas', 'Virginia', 'Washington', 'West Virginia'];
const CODES = ['AL', 'CA', 'DC', 'IL', 'NY', 'OR', 'TX', 'VA', 'WA', 'WV'];
const DEGREES = ['High School Diploma', "Associate's Degree", "Bachelor's Degree", "Master's Degree", 'Doctorate'];
const GENDER = ['Male', 'Female', 'I do not wish to answer'], RACE = ['Hispanic or Latino', 'White', 'Black or African American', 'Asian', 'Two or more races', 'I do not wish to answer'];
const VET = ['I am a protected veteran', 'I am not a protected veteran', 'I do not wish to answer'], DIS = ['Yes, I have a disability', 'No, I do not have a disability', 'I do not wish to answer'];
const Q = {
  auth: (k, m) => req('Are you legally authorized to work in the United States?', k, { options: YN, ...m }), sponsor: (k, m) => req('Will you now or in the future require sponsorship for an employment visa?', k, { options: YN, ...m }),
  canada: (k, m) => req('Are you legally authorized to work in Canada?', k, { options: YN, ...m }), turned: (k, m) => req('Are you unable to work in the United States without sponsorship?', k, { options: YN, ...m }),
  age: (k, m) => req('Are you at least 18 years of age?', k, { options: YN, ...m }), license: (k, m) => req("Do you have a valid driver's license?", k, { options: YN, ...m }), felony: (k, m) => req('Have you ever been convicted of a felony?', k, { options: YN, ...m }),
  felony7: (k, m) => req('Have you been convicted of a felony in the last 7 years?', k, { options: YN, ...m }), worked: (k, m) => req('Have you previously worked for Harbor Co?', k, { options: YN, ...m }), shift: (k, m) => req('Which shifts can you work?', k, { options: ['Day', 'Evening', 'Night'], ...m }),
  gender: (k, m) => f('Gender', k, { options: GENDER, ...m }), race: (k, m) => f('Race/Ethnicity', k, { options: RACE, ...m }), vet: (k, m) => f('Veteran Status', k, { options: VET, ...m }), dis: (k, m) => f('Disability Status', k, { options: DIS, ...m }),
  pay: (k = 'text', m) => req('Desired Salary', k, m), heard: (k, m) => req('How did you hear about us?', k, { options: ['Employee referral', 'Indeed', 'Company website'], ...m }), why: (k = 'area', m) => f('Why do you want this job?', k, m), rn: (k, m) => req('Do you hold an active RN license?', k, { options: YN, ...m })
};
const under = (section, ...fields) => fields.flat().map((each) => ({ ...each, section }));
module.exports = { f, req, YN, US, STATES, CODES, DEGREES, GENDER, RACE, VET, DIS, Q, under };
