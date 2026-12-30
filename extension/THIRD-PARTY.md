# Other people's work in this extension

What is really inside the extension: the two fonts. Everything else below was read, not copied.

## Fonts

- **Figtree**, Copyright 2022 The Figtree Project Authors (github.com/erikdkennedy/figtree), SIL Open Font License 1.1. The license is in the extension: `fonts/Figtree-OFL.txt`.
- **Newsreader**, Copyright 2020 The Newsreader Project Authors (github.com/productiontype/Newsreader), SIL Open Font License 1.1. The license is in the extension: `fonts/Newsreader-OFL.txt`.

## atsfill

`github.com/shbernal/atsfill`, commit `ef176ce12e7abe2dbc39bd00c70b4ca2cd63cbf1`, MIT License. No file was copied. Its notes on how the hiring systems behave, and the element names it lists, shaped these files:

- `src-apply/apply/sites/`: `adp.js`, `adpmyjobs.js`, `ashby.js`, `bamboohr.js`, `dayforce.js`, `hireology.js`, `jazzhr.js`, `oracle.js`, `paycor.js`, `paylocity.js`, `phenom.js`, `smartrecruiters.js`, `successfactors.js`, `taleo.js`, `ukg.js`, `workable.js`, `workday.js`
- the rebuilt forms of the same systems in `tests/apply/sites/` and `tests/apply/workday/`. Those of BambooHR and Workable follow the markup and behavior of its test pages, written anew

> MIT License. Copyright (c) 2026 shbernal
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Read, nothing taken over

| Project | License | What we did |
|---|---|---|
| `github.com/Jamalfox85/application-autofiller`, commit `b77840e8aa062c568dfca2a0d5ce19a675e935f7` | none | Read which field names and behavior its author recorded on iCIMS pages |
| `github.com/berellevy/job_app_filler` | not written down by the helper who read it | Read how Workday's controls behave |
| `github.com/tmwclaxton/autoapplycv`, commit `efffde98` | PolyForm Noncommercial | Nothing of it is left. We had read its saved copies of public employer pages and written down the employers' questions for the test forms of SmartRecruiters and Workable. On December 30, 2026 those questions were removed and replaced by invented ones (`tests/apply/modern/invent.py`). No code of it was ever used |

## Only in the tests, never in the extension

React, React DOM and react-select (MIT), esbuild (MIT), Playwright (Apache 2.0). They are installed from npm with the versions in `tests/package.json` and are not in this repository.
