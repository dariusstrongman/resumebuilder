// Finds a code in a mail, or says there is none. One clear answer or nothing: two candidates are no answer. Links are never followed.
const NOT = /\b(zip|postal|post|promo|promotion|discount|coupon|voucher|referral|area|country|dress|source|employee|job|req|requisition|reference|dial(ing)?|qr|bar|company|store|location|department)[ -]?code/gi;
const WORDS = /\b(?:(?:verification|security|one[- ]?time|access|log[- ]?in|sign[- ]?in|confirmation|authentication|temporary)[ -]+(?:pass)?(?:code|pin)|passcode|otp|(?:your|this|the|following|enter|use)(?: \w+){0,3} (?:code|pin))\b/gi;
const TOKEN = /(?<![\w$€£#./:+@-])(\d{3}[ -]\d{3}|\d{4,8}|(?=[A-Z]*\d)(?=\d*[A-Z])[A-Z\d]{6,8})(?![\w%@]|[.,/:-]\w)/g;
export function readCode(subject, body) {
  if (/\b(reset|forgot(ten)?|change|new)\b.{0,40}\bpassword|\bpassword\b.{0,40}\breset/i.test(`${subject || ''} ${String(body || '').slice(0, 2000)}`)) return null;   // whoever types this one takes over an account. Only the person
  const text = `${subject || ''}\n${body || ''}`.slice(0, 20000).replace(/https?:\/\/\S+|\S+@\S+/g, ' ').replace(NOT, ' ').replace(/[ \t\u00a0]+/g, ' ');
  const near = [...text.matchAll(WORDS)].map((each) => [each.index, each.index + each[0].length]), found = new Set();
  for (const each of text.matchAll(TOKEN)) {
    const at = each.index, end = at + each[0].length;
    if (/^(19|20)\d\d$/.test(each[1]) || /^ ?(minutes?|mins?|hours?|days?|seconds?|usd|dollars)\b/i.test(text.slice(end, end + 12))) continue;
    if (near.some(([from, to]) => at >= to && at - to <= 90 || from >= end && from - end <= 45)) found.add(each[1].replace(/[ -]/g, ''));
  }
  return found.size === 1 ? [...found][0] : null;
}
