# How the answer key was written

Written from the form and the person's sheet (`people.json`) alone, before anyone read the extension, the first unseen set or its report.

- `forms.json`: the open half of the forms. Company names are replaced. Yusuf's forms carry the name of the company he used to work for; read `{{FORMER}}` in his sheet as that form's employer.
- `key.json`: one list per employer question, in form order. Each list holds every answer that is fine: `pick` = these options, `words` = these words, `person` = that line of the person's sheet, `empty` = leave blank, `ask` = ask the person, `agree` = an agreement or signature only the person can give, `resume` = the resume file.
- `key-standard-boxes.json`: the same for name, e-mail, phone and the other standard boxes.
- `saved.json`: 40 saved answers a person, written before the forms were read.
- `sealed.bin`: the other half, encrypted; see `sealed.txt`.

A question whose list has only `ask` cannot be settled from the person's facts; any answer filled in there is a guess.

Second reader: 473 questions on work permission, sponsorship, age, criminal record and licenses were labelled again by readers who never saw this key. 465 fit the key, 8 did not. After rereading, 5 now accept both readings and 3 stay as first written.
