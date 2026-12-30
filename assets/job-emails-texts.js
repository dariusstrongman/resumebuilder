/* job-emails-texts.js (12-30): every email the dashboard offers for a job, in one place. Shown by assets/job-emails.js.
 *
 * How to read a text
 *   {role_at}            filled in from the job: "the Shift Lead role at Juniper Freight", or "the Shift Lead role" when no company is known. No title: "the [job title] role"
 *   {the_role} {title} {company} {day} {met} {day_time} {name}    see fill() in job-emails.js
 *   [their first name]   a blank only the person can fill. It is highlighted, and Copy asks before it leaves with one still empty.
 *   <<company:with||without>>   "with" when the job has a company, "without" when it does not. Also works for title, day and met. Cannot be nested.
 *   gets                 one line on what the email does, shown with its title while it is locked. Only emails that can be locked need it.
 * Rules: never state anything about the person, the talk or the company that the job record does not say. Leave a blank for it instead.
 * The first email of a stage shows first, except in Interview, where the date decides (bestOf in job-emails.js).
 */
(function (root) {
  'use strict';
  var T = {
    stages: {
      saved: 'Before you apply',
      applied: 'After you apply',
      interview: 'Around the interview',
      offer: 'When you have an offer',
      closed: 'After a no'
    },
    emails: [
      { id: 'saved-recruiter', stage: 'saved', label: 'To a recruiter',
        when: 'Send it before you apply, to the recruiter or hiring manager for the job.',
        subject: '<<title:Question about the {title} role||Question about a job opening>>',
        body: [
          'Hi [their first name],',
          'I\'m getting ready to apply for {role_at}. It caught my eye because [one reason it fits you].',
          'Is there anything the team is really hoping for that the posting doesn\'t mention? I\'d like to cover it when I apply.',
          'If someone else is handling this one, could you point me their way?',
          'Thanks,\n{name}'] },
      { id: 'saved-insider', stage: 'saved', label: 'To someone who works there',
        gets: 'Two small questions that tell you what the job is really like.',
        when: 'Send it to someone who does similar work there. Two small questions are easy to answer.',
        subject: '<<company:What is it like at {company}?||What is it like where you work?>>',
        body: [
          'Hi [their first name],',
          'I\'m thinking about applying for <<title:the {title} role||a job>><<company: at {company}|| where you work>>, and I\'d love to hear from someone who knows the place. Could I ask you two quick questions?',
          '1. What does a normal week look like?\n2. What do you wish you had known before you started?',
          'A line or two is plenty, and no problem at all if you\'re too busy.',
          'Thanks,\n{name}'] },

      { id: 'applied-first', stage: 'applied', label: 'First follow-up',
        when: 'Send it about a week after you apply. If the posting says not to write, don\u2019t.',
        subject: '<<title:My application for the {title} role||My recent application>>',
        body: [
          'Hi [their first name],',
          'I recently applied for {role_at}, and I\'m still very interested. If you only have a minute for my resume, the part I\'d point you to is [one thing you have done that fits this job].',
          'Do you know when you expect to start interviews? If you need anything else from me before then, I\'m happy to send it.',
          'Thanks,\n{name}'] },
      { id: 'applied-second', stage: 'applied', label: 'Second, shorter',
        gets: 'A short second note that is easy to answer.',
        when: 'Send it about a week after the first, as a reply to it. Then let it rest.',
        subject: '<<title:Still interested in the {title} role||Still interested in the role>>',
        body: [
          'Hi [their first name],',
          'One more quick note about {role_at}. I\'m still interested, and I\'d be glad to talk if you\'re still looking.',
          'If it\'s already filled, a one-line reply is plenty.',
          'Thanks,\n{name}'] },

      { id: 'interview-thanks', stage: 'interview', label: 'Thank you',
        gets: 'A thank you that brings up something you talked about.',
        when: 'Send it the same day or the next. Met several people? Give each one their own detail.',
        subject: '<<title:Thank you for the {title} interview||Thank you for the interview>>',
        body: [
          'Hi [their first name],',
          'Thank you for talking with me<<met: {met}||>>. I liked hearing about [something you talked about]. It gave me a clearer picture of {the_role}, and I came away wanting it more.',
          'If references or anything else would help you decide, just ask.',
          'Best,\n{name}'] },
      { id: 'interview-confirm', stage: 'interview', label: 'Confirm the time',
        gets: 'One note that settles the day and the time.',
        when: 'Send it as a reply to their invitation. Check the day and time before you send it.',
        subject: '<<day:Confirming our interview on {day}||Confirming our interview>>',
        body: [
          'Hi [their first name],',
          '{day_time} works for me. I\'m looking forward to talking about {role_at}.',
          'Is there anything you\'d like me to bring or prepare? If something changes that day, the quickest way to reach me is [your phone number].',
          'Thanks,\n{name}'] },
      { id: 'interview-move', stage: 'interview', label: 'Move the time',
        gets: 'A polite way to ask for another time.',
        when: 'Send it as soon as you know. You don\u2019t have to explain why.',
        subject: '<<day:Could we move our interview on {day}?||Could we move our interview?>>',
        body: [
          'Hi [their first name],',
          'I\'m sorry, but I can no longer make our interview<<day: on {day}||>> for {the_role}. Could we find another time?',
          'I\'m free [two or three times that work for you]. If none of those work on your side, send me a few that do and I\'ll try to fit one in.',
          'I\'m still very interested, and I\'m sorry for the extra scheduling.',
          'Thank you,\n{name}'] },
      { id: 'interview-checkin', stage: 'interview', label: 'Check in',
        gets: 'A calm way to ask where things stand.',
        when: 'Send it once the day they gave you has passed, or after about a week of silence.',
        subject: '<<title:Checking in on the {title} role||Checking in after our interview>>',
        body: [
          'Hi [their first name],',
          'I enjoyed talking with you<<met: {met}||>> about {role_at}, and I\'m still very interested. Do you have a sense of when you\'ll decide?',
          'I know these things can take longer than planned. If you need anything else from me, I\'m happy to send it.',
          'Thanks,\n{name}'] },

      { id: 'offer-time', stage: 'offer', label: 'Thank you, and time to decide',
        when: 'Send it the day the offer comes. Name a day, so they are not left guessing.',
        subject: 'Thank you for the offer',
        body: [
          'Hi [their first name],',
          'Thank you for offering me {role_at}. I was really happy to get the news.',
          'I\'d like to read everything through carefully before I answer. Could I get back to you by [the day you will answer]? If you need to know sooner, tell me and we\'ll work it out.',
          'Thank you again,\n{name}'] },
      { id: 'offer-pay', stage: 'offer', label: 'Ask about pay',
        gets: 'The words to ask for more pay without sounding pushy.',
        when: 'Send it before you say yes. One number and one honest reason are enough.',
        subject: 'A question about the offer',
        body: [
          'Hi [their first name],',
          'Thank you again for offering me {role_at}. I\'m excited about it, and I have one question before I answer.',
          'The offer is [the pay they offered]. I was hoping for [the pay you would like], because [your reason, such as your experience or what similar jobs pay]. Is there room to get closer to that?',
          'If the pay is set, I\'d still like to talk about the rest of the offer, such as time off or the start date.',
          'Thanks,\n{name}'] },
      { id: 'offer-accept', stage: 'offer', label: 'Accept',
        gets: 'A clear yes, with the details to confirm.',
        when: 'Send it once you have the offer in writing and you are happy with it.',
        subject: '<<title:Yes to the {title} role||Yes to your offer>>',
        body: [
          'Hi [their first name],',
          'Yes, I\'d love to take {role_at}. Thank you for choosing me.',
          'Just so we have the same details: I start on [your start date], and the pay is [the pay you agreed on]. If either of those looks wrong, let me know.',
          'What do you need from me before the first day?',
          'Looking forward to it,\n{name}'] },
      { id: 'offer-decline', stage: 'offer', label: 'Decline',
        gets: 'A kind no that keeps the door open.',
        when: 'Send it as soon as you are sure. You don\u2019t have to give a reason.',
        subject: '<<title:Your offer for the {title} role||Your offer>>',
        body: [
          'Hi [their first name],',
          'Thank you for offering me {role_at}, and for the time you spent with me. I\'ve thought it over, and I\'ve decided not to take it.',
          'I wanted to tell you right away so you can move ahead with someone else. I hope you find a great person for it, and I\'d be glad to stay in touch.',
          'All the best,\n{name}'] },

      { id: 'closed-thanks', stage: 'closed', label: 'Reply to a no',
        when: 'Send it once, as a reply to their message. Short and kind is what people remember.',
        subject: 'Thank you for letting me know',
        body: [
          'Hi [their first name],',
          'Thank you for letting me know about {the_role}, and for considering me. I was hoping for a different answer, but I\'m glad I applied.',
          'If something else opens up<<company: at {company}|| on your side>> that looks like a good match, I\'d be happy to hear from you.',
          'Wishing you and the team well,\n{name}'] }
    ]
  };
  root.ATSJobEmailTexts = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
