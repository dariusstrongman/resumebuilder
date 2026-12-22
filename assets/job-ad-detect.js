// JOB_AD_ASK (12-22): is the text pasted as a resume really a job posting?
// One small pure function: no network, no AI, no globals. When unsure it answers false (stay silent).
// Silent on: very short text, text that is not mostly English, and anything shaped like a work history (dated jobs).
function looksLikeJobPosting(text) {
  var t = String(text || '').replace(/\s+/g, ' ').trim();
  var words = t.toLowerCase().match(/[a-z']+/g) || [];
  if (words.length < 40) return false;
  var letters = (t.match(/\p{L}/gu) || []).length;
  var latin = (t.match(/[A-Za-z]/g) || []).length;
  if (!letters || latin / letters < 0.92) return false;
  var stop = ' the and of to a in for with on is you we our will as at be or by an are this that your ';
  var common = 0;
  for (var i = 0; i < words.length; i++) if (stop.indexOf(' ' + words[i] + ' ') >= 0) common++;
  if (common / words.length < 0.12) return false;

  var l = t.toLowerCase();
  var months = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
  var when = '(?:' + months + ' ?|\\d{1,2}[./] ?)?(?:19|20)\\d\\d';
  var spans = (l.match(new RegExp(when + '\\s*(?:-|–|—|to|until)\\s*(?:' + when + '|present|current|now|today|ongoing)', 'g')) || []).length;
  if (spans >= 2) return false;
  var years = (l.match(/\b(?:19|20)\d\d\b/g) || []).length;
  var contact = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(l) || /\+?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/.test(l);

  var you = (l.match(/\b(?:you|your|you'll|you're|you've|yourself)\b/g) || []).length;
  var we = (l.match(/\b(?:we|our|we're|we'll|we've|us)\b/g) || []).length;
  var score = (you >= 3 ? 2 : 0) + (you >= 8 ? 1 : 0) + (we >= 4 ? 1 : 0) + (we >= 10 ? 1 : 0);
  var marks = [
    /\bequal (?:employment )?opportunity\b|\beeo\b|\bprotected (?:veteran|class|status)\b|\breasonable accommodations?\b/,
    /\babout (?:the (?:role|job|position|company|team|opportunity|business)|us|this (?:role|job|position|opportunity))\b/,
    /\b(?:job|role|position) (?:description|summary|overview|details|purpose|title)\b|\bsummary of (?:the )?(?:role|position)\b/,
    /\bwhat (?:you(?:'ll| will| would)|we(?:'re| are)) (?:do|bring|need|be doing|looking for|offer)\b|\bwho you are\b|\bwhat we offer\b/,
    /\bhow to apply\b|\bapply (?:now|today|online|here|for this|through|via|by)\b|\bsubmit (?:your|an) (?:resume|application|cv)\b|\bapplications? (?:are|is|will be) (?:accepted|reviewed|due)\b/,
    /\b(?:ideal|successful|strong|qualified) (?:candidate|applicant)s?\b|\bcandidates (?:must|should|will|with)\b|\bapplicants (?:must|should|will|with)\b/,
    /\b(?:minimum|preferred|basic|required|desired|essential) (?:qualifications|requirements|skills|experience)\b|\bnice to have\b|\bbonus points\b|\bmust[- ]haves?\b|\bis (?:a plus|preferred|required|expected|useful)\b|\bpreferred\b/,
    /\b(?:pay|salary|compensation|hourly) (?:range|band|rate|according|follows|depends)\b|\bcompetitive (?:hourly )?(?:salary|pay|compensation|benefits)\b|\bbenefits (?:include|package)\b|\bcomprehensive benefits\b|\bpaid time off\b|\bpto\b|\b401\(?k\)?|\bhealth (?:insurance|benefits)\b|\bpay according\b/,
    /\$\s?\d[\d,.]*\s?k?\s?(?:-|–|—|to)\s?\$?\s?\d[\d,.]*\s?k?\b|\b(?:per|an) hour\b|\bper (?:week|month|year)\b/,
    /\b(?:we are|we're|is|are) (?:currently |now )?(?:looking for|seeking|hiring|recruiting)\b|\b(?:we|who) (?:seek|need|want)\b|\bjoin (?:our|the|us)\b|\bour (?:client|team|mission|company|culture|clients|customers|patients|students)\b/,
    /\breports? (?:in)?to (?:the|our|a)\b|\b(?:full|part)[- ]time (?:position|role|opportunity)\b|\bwork (?:schedule|authorization|hours)\b|\bsponsorship\b|\bbackground (?:check|screening)\b|\bdrug (?:test|screen)|\bon[- ]site\b|\bhybrid\b|\bremote (?:position|role|work|opportunity)\b|\brelocation\b|\btravel up to\b/,
    /\bthe role\b|\bthis role\b|\bthis position\b|\bthe position\b|\bthe successful\b|\bthe candidate\b|\bthe applicant\b|\bthe ideal\b/,
    /\blocation:|\bjob type:|\bemployment type:|\bschedule:|\bshift:|\bsalary:|\bcompensation:|\bdepartment:|\bposition:|\bcompany:/,
    /\bwillingness to\b|\bability to\b|\bwilling to\b|\bmust (?:have|be|hold|possess|pass|complete)\b|\b(?:is|are) required\b|\bor (?:equivalent|related)\b|\b\d\+? years? (?:of )?(?:relevant |related |clinical |hands-on |proven )?experience (?:in|with|as)\b/
  ];
  for (var m = 0; m < marks.length; m++) if (marks[m].test(l)) score++;
  var heads = 0, names = ['responsibilities', 'requirements', 'qualifications', 'duties', 'tasks', 'benefits', 'perks'];
  for (var h = 0; h < names.length; h++) if (l.indexOf(names[h]) >= 0) heads++;
  if (heads >= 2) score += 2;
  // a work history (dated jobs) or contact details make a real resume far more likely, so the bar rises
  var resume = (spans ? 3 : 0) + (years >= 3 ? 2 : 0) + (contact ? 3 : 0);
  return score - resume >= 4;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { looksLikeJobPosting: looksLikeJobPosting };
