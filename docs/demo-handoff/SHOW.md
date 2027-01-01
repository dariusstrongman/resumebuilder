# The show: 3 minutes, 6 steps
Before your dad sits down: in the project folder take the newest demo (`git fetch`, then `git checkout cloud/dad-final-0101`), run `npm i --prefix .job-feed @electric-sql/pglite` once, then `node scripts/demo_all.mjs 4800`. When it says "ready", open http://127.0.0.1:4800/ . Jordan and all companies are made up. Nothing is bought or sent.

The purple strip at the bottom is only for the demo. If anything goes wrong, press **New person** and start again at step 1.

| Step | Press | Say |
|---|---|---|
| 1 | In the strip: **New person**, wait for the page, then **See it as Pro**. On the page: **Add your resume**, **Demo: use Jordan's resume**. | "This is Jordan. Jordan adds a resume, and the job and the city fill themselves in." |
| 2 | **Show my jobs**. | "These are the open jobs nearby, and the number says how well each one fits Jordan." |
| 3 | On a phone first press the top job. **Apply**, **Agree and start**, **See it**. Wait about 10 seconds. Then tap **In two weeks**, **Yes**, **No**, tick **I agree**, **Next**. | "Now it writes a resume for this job and fills in their form. It only asks what it can't know, and it asks once." |
| 4 | **Send**. Wait about 10 seconds for the green **Sent**. Then **Done**. | "Jordan looks it over, presses Send, and here is what the company's page said back." |
| 5 | On a phone first press **All jobs**. Press the second job, then **Apply**. Wait about half a minute for the green **Sent**. | "The next one takes one press, because it already knows the answers." |
| 6 | In the strip: **A week later**. Look around, then press **Autopilot** in the menu. | "A week later there is an interview, and Autopilot keeps applying by itself while Jordan sleeps." |

While you wait in step 5, you can say: "It opens their form, puts in the resume, and sends it. Jordan could go and look at other jobs now."

## Pictures
In the folder `show`: `1-1440.jpg` is step 1 on a laptop, `1-390.jpg` the same on a phone, and so on. `6b` is Autopilot.

## Good to know
- Step 3: wait until the first question stands there. It comes by itself.
- Jobs keep coming in, so the company names can be others than in the pictures. That is fine.
- The demo runs on the laptop only. To show how it looks on a phone, make the window narrow.

## Checked
`node scripts/demo_show.mjs --width 1440` and `--width 390` press exactly these steps, two times in a row, each time from New person.
