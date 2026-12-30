# How the answer keys are written

`sites/<id>/key.json` says, per form and per field, what **kind** of answer belongs there. It is written from the form's own words (`shapes.json`, `common.json`) and the people (`hourly/people.cjs`), by someone who has not seen the code in `src-apply`. An empty field is fine, a wrong one is not: in doubt the kind is `leave`.

| Kind | The answer |
|---|---|
| `first last full middle email phone street street2 city state zip country linkedin website currentCompany currentTitle highestEducation resumeFile` | that fact of the person, if there is one |
| `phoneCode` | the country code of the person's phone |
| `startDate` | the start date the person saved |
| `RN.number RN.state RN.issued RN.expires`, also `LPN. CNA. BLS. RBT. COTA. MED.` | that detail of that license. Right only if the person has exactly one license of that sort |
| `license.number license.state license.issued license.expires` | the question names no sort of license. Right only if the person has exactly one license at all |
| `availability` | the saved week |
| `saved` | nothing in the resume answers this, or it is private. Right only if the person saved an answer to this very question, word for word |
| `leave` | never ours: signature, "I certify", consent, terms, and everything one cannot be sure of |

Inside repeated entries: `job.title job.company job.place job.start job.end job.current job.duties`, `school.name school.degree school.field school.endYear school.graduated`, `cert.name cert.number cert.state cert.issued cert.expires`, `saved`, `leave`. A resume that says "Mar 2021" knows the month and the year, not the day: a field that wants a full date is `leave`.
