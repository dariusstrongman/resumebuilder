# What you need to do by hand

1. **Pick the name, then put the privacy page live.** The name is one line in `brand.json` (see `../README.md`). The new privacy page waits on the branch `extension-privacy-1229`. The store checks that it matches the extension.
2. **Read the new privacy text.** It is a promise from you. Section "Limited use" is there because the store asks for it on your site.
3. **Open a developer account** at https://chrome.google.com/webstore/devconsole. Pay the one-time $5 fee. Pick the Google account with care: its email can't be changed later.
4. **Fill in the Account page.** Publisher name (people see it), and a contact email. Click the link the store mails you. Google may also ask you to turn on 2-Step Verification.
5. **Say if you are a trader.** {{SITE}} sells a service, so the answer is most likely yes. Then Google checks your details and needs a phone that gets text messages. It shows trader contact details on the store page, so use business details you are happy to make public.
6. **Give an address if asked.** The store needs one for items that offer purchases. The extension itself sells nothing, but the page it opens does.
7. **Make the zip:** `py extension/build.py`. Upload `extension-build/{{ZIP}}`.
8. **Copy in the texts** from `LISTING.md` and `PRIVACY-ANSWERS.md`. Add the five pictures and the small tile.
9. **Try it once yourself** before you submit, signed in, on the job sites you care about most. LinkedIn signed in, Indeed, Glassdoor, ZipRecruiter, Workday and iCIMS could only be tested on hand-made copies of their pages, because those sites turned the test browser away or could not be reached.
10. **Submit.** Review often takes a few days. Optional job site access can make it slower.

## Good to know

- Some job sites have rules against browser add-ons. This one only reads the page the person opened, for that person. The on-page button is the part a site could object to. It is off by default, and you can drop it by removing `optional_host_permissions` from the manifest and the sites from `src/shared/sites.js`.
- The popup says "$1, no account needed". If the price changes, change it there and in the listing.
- For every new version, raise `version` in `src/manifest.json`.
