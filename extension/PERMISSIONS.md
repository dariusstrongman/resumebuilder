# What the extension may ask Chrome for, and why

Written by `py extension/build.py --apply --permissions`. Systems that are switched off in `src-apply/switches.json` are not in the list and are never asked for.

| Permission | When Chrome asks | Reason |
|---|---|---|
| `activeTab` | on install | Read the job posting in the tab where the person clicks our icon. Ends when they leave the page |
| `scripting` | on install | Put our reader or the filled-in answers into a page the person allowed |
| `storage` | on install | Keep the settings, the person's saved answers and the record of sent jobs on this computer |
| `alarms` | on install | Delete resumes and postings from memory on time |
| `https://www.atshack.com/tailor/*` | on install | Put the posting into the box on our own Tailor page |
| `notifications` | when used | One message a day from Autopilot. Asked when the person presses "Tell me when it is done each day" |
| `https://www.linkedin.com/*` | when used | Show the Tailor button on this job board. Asked when the person switches it on |
| `https://*.indeed.com/*` | when used | Show the Tailor button on this job board. Asked when the person switches it on |
| `https://*.glassdoor.com/*` | when used | Show the Tailor button on this job board. Asked when the person switches it on |
| `https://www.ziprecruiter.com/*` | when used | Show the Tailor button on this job board. Asked when the person switches it on |
| `https://www.dice.com/*` | when used | Show the Tailor button on this job board. Asked when the person switches it on |
| `https://workforcenow.adp.com/*` | when used | Open and fill in an application on ADP Workforce Now. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://myjobs.adp.com/*` | when used | Open and fill in an application on ADP MyJobs. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://apply-jobs.apploi.com/*` | when used | Open and fill in an application on Apploi. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.ashbyhq.com/*` | when used | Open and fill in an application on Ashby. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.bamboohr.com/*` | when used | Open and fill in an application on BambooHR. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.careerplug.com/*` | when used | Open and fill in an application on CareerPlug. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.dayforcehcm.com/*` | when used | Open and fill in an application on Dayforce. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://job-boards.greenhouse.io/*` | when used | Open and fill in an application on Greenhouse. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://boards.greenhouse.io/*` | when used | Open and fill in an application on Greenhouse. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://job-boards.eu.greenhouse.io/*` | when used | Open and fill in an application on Greenhouse. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.hireology.com/*` | when used | Open and fill in an application on Hireology. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.icims.com/*` | when used | Open and fill in an application on iCIMS. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.applytojob.com/*` | when used | Open and fill in an application on JazzHR. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.lever.co/*` | when used | Open and fill in an application on Lever. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.eu.lever.co/*` | when used | Open and fill in an application on Lever. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.oraclecloud.com/*` | when used | Open and fill in an application on Oracle. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://recruitingbypaycor.com/*` | when used | Open and fill in an application on Paycor. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://recruiting.paylocity.com/*` | when used | Open and fill in an application on Paylocity. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.bswhealth.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.merck.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.ssmhealth.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.bonsecours.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.cisco.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.dhl.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.gehealthcare.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.gene.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.justeattakeaway.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.rtx.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.truist.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://talent.lowes.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://www.jobs-ups.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.cencora.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.dfwairport.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.drivenbrands.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.flooranddecor.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.honda.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.niagarawater.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.onelineage.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://careers.skechers.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://hdsupply.jobs/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.advanceautoparts.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.kuehne-nagel.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.newbalance.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://workwithus.circlek.com/*` | when used | Open and fill in an application on Phenom. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://jobs.smartrecruiters.com/*` | when used | Open and fill in an application on SmartRecruiters. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.successfactors.com/*` | when used | Open and fill in an application on SAP SuccessFactors. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.successfactors.eu/*` | when used | Open and fill in an application on SAP SuccessFactors. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.sapsf.com/*` | when used | Open and fill in an application on SAP SuccessFactors. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.sapsf.eu/*` | when used | Open and fill in an application on SAP SuccessFactors. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.ns2cloud.com/*` | when used | Open and fill in an application on SAP SuccessFactors. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.taleo.net/*` | when used | Open and fill in an application on Taleo. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://recruiting.ultipro.com/*` | when used | Open and fill in an application on UKG Pro Recruiting. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://recruiting2.ultipro.com/*` | when used | Open and fill in an application on UKG Pro Recruiting. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://recruiting.ultipro.ca/*` | when used | Open and fill in an application on UKG Pro Recruiting. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.rec.pro.ukg.net/*` | when used | Open and fill in an application on UKG Pro Recruiting. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://apply.workable.com/*` | when used | Open and fill in an application on Workable. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.myworkdayjobs.com/*` | when used | Open and fill in an application on Workday. Asked in our own window when the person starts a job there for the first time, for that one address only |
| `https://*.myworkdaysite.com/*` | when used | Open and fill in an application on Workday. Asked in our own window when the person starts a job there for the first time, for that one address only |

Pages that may talk to the extension: `https://www.atshack.com/account*` (the job list hands over a job). It checks the sender again.
