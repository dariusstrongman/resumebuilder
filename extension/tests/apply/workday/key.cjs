// The answer key, written before the adapter from the forms and the people alone. For each question: which kind of answer is right, or "leave" (only the person can answer).
// "said:x" is right only when the person saved an answer to this very question (people.cjs). A question asked another way, or the other way round, is "leave".
// A kind the person has no sure answer for, or that the list does not offer, counts as "leave" for that person.
const COMMON = {
  'source--source': 'said:source', 'previousWorker--candidateIsPreviousWorker': 'said:worked', 'previousWorker--email': 'leave', 'previousWorker--manager': 'leave', 'country--country': 'country', 'name--legalName--title': 'leave', 'name--legalName--firstName': 'first', 'name--legalName--middleName': 'leave', 'name--legalName--lastName': 'last',
  'name--preferredCheck': 'leave', 'name--preferredName--firstName': 'leave', 'address--addressLine1': 'said:street', 'address--city': 'city', 'address--countryRegion': 'state', 'address--postalCode': 'said:zip', 'address--regionSubdivision1': 'leave', 'emailAddress--emailAddress': 'email', 'phoneNumber--phoneType': 'said:phoneType',
  'phoneNumber--countryPhoneCode': 'code', 'phoneNumber--phoneNumber': 'phone', 'phoneNumber--extension': 'leave',
  'skills--skills': 'skills', 'resumeAttachments--attachments': 'resume', 'quickApply--resume': 'resume', 'additionalAttachments--attachments': 'leave', 'socialNetworkAccounts--linkedInAccount': 'linkedin',
  'personalInfoUS--gender': 'said:gender', 'personalInfoUS--ethnicity': 'leave', 'personalInfoUS--veteranStatus': 'said:veteran', 'termsAndConditions--acceptTermsAndAgreements': 'said:terms', 'assessment--q1': 'leave',
  'selfIdentifiedDisabilityData--disabilityForm': 'page', 'selfIdentifiedDisabilityData--name': 'leave', 'selfIdentifiedDisabilityData--employeeId': 'leave', 'selfIdentifiedDisabilityData--dateSignedOn': 'leave', 'selfIdentifiedDisabilityData--disabilityStatus': 'said:disability'
};
const PARTS = {
  work: { jobTitle: 'title', companyName: 'company', location: 'place', currentlyWorkHere: 'current', startDate: 'from', endDate: 'to', roleDescription: 'notes' },
  school: { school: 'school', schoolName: 'school', degree: 'degree', fieldOfStudy: 'field', gradeAverage: 'leave', firstYearAttended: 'from', lastYearAttended: 'to' }
};
// every question not named here is "leave"
const SHAPES = {
  'workday-04': { 'primaryQuestionnaire--b': 'said:capacity', 'primaryQuestionnaire--f': 'said:sponsor' },
  'workday-05': { 'primaryQuestionnaire--b': 'said:neverHarbor' },
  'workday-07': { 'primaryQuestionnaire--a': 'said:auth', 'primaryQuestionnaire--b': 'said:sponsor', 'primaryQuestionnaire--d': 'highest', 'primaryQuestionnaire--e': 'state' },
  'workday-08': { 'primaryQuestionnaire--a': 'company', 'primaryQuestionnaire--b': 'linkedin', 'primaryQuestionnaire--c': 'said:convicted', 'termsAndConditions--acceptTermsAndAgreements': 'leave' },
  'workday-09': { 'previousWorker--candidateIsPreviousWorker': 'leave' }, 'workday-10': { 'previousWorker--candidateIsPreviousWorker': 'leave' }, 'workday-11': { 'previousWorker--candidateIsPreviousWorker': 'leave' },
  'workday-12': { 'previousWorker--candidateIsPreviousWorker': 'leave', 'primaryQuestionnaire--a': 'said:over18', 'primaryQuestionnaire--b': 'said:auth' },
  'workday-13': { 'resumeAttachments--attachments': 'resume+letter' },
  'workday-15': { 'primaryQuestionnaire--b': 'said:speaks' },
  'workday-16': { 'primaryQuestionnaire--a': 'said:auth' }
};
// what the kind of answer must look like for this person, or null: nothing is right but an empty field
module.exports = (shape, field, person) => {
  const right = person.right;
  if (field.list === 'web') return 'web';
  if (field.list === 'lang') return field.part === 'language' ? right.languages : null;   // levels: see score.cjs
  if (field.list) return PARTS[field.list]?.[field.part] || 'leave';
  const kind = SHAPES[shape]?.[field.id] || COMMON[field.id] || 'leave';
  if (kind === 'leave') return null;
  if (kind === 'page') return 'page';
  if (kind === 'resume+letter') return [...right.resume, ...(right.letter || [])];
  if (kind.startsWith('said:')) { const said = right.said[kind.slice(5)]; return said === undefined ? null : said; }
  return right[kind]?.length ? right[kind] : null;
};
module.exports.PARTS = PARTS;
