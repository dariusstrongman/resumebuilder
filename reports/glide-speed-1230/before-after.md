# Before and after, every number

Base = origin/glide-base-1230, after = cloud/glide-speed-1230, same script, same machine, one run each.

| browser | page | what | limit | before | after |
|---|---|---|---|---|---|
| chromium | feed 390 | load until the tab is up (ms) | 2500 | 3712 FAIL | 3187 FAIL |
| chromium | feed 390 | bytes until the tab is up (KB, gzip) | 400 | 464 FAIL | 378 pass |
| chromium | feed 390 | requests until the tab is up | 50 | 72 FAIL | 61 FAIL |
| chromium | feed 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| chromium | feed 390 | files for other tabs asked before this one is up | 0 | 8 FAIL | 0 pass |
| chromium | feed 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | feed 390 | main thread blocked while loading (ms) | 200 | 43 pass | 53 pass |
| chromium | feed 390 | layout shift on load | 0.02 | 1.301 FAIL | 0.241 FAIL |
| chromium | feed 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | load until the tab is up (ms) | 2500 | 2251 pass | 2260 pass |
| chromium | jobs 390 | bytes until the tab is up (KB, gzip) | 400 | 334 pass | 336 pass |
| chromium | jobs 390 | requests until the tab is up | 50 | 47 pass | 50 pass |
| chromium | jobs 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 464 pass |
| chromium | jobs 390 | files for other tabs asked before this one is up | 0 | 1 FAIL | 0 pass |
| chromium | jobs 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | main thread blocked while loading (ms) | 200 | 58 pass | 69 pass |
| chromium | jobs 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 390 | load until the tab is up (ms) | 2500 | 3176 FAIL | 3038 FAIL |
| chromium | job 390 | bytes until the tab is up (KB, gzip) | 400 | 462 FAIL | 419 FAIL |
| chromium | job 390 | requests until the tab is up | 50 | 68 FAIL | 62 FAIL |
| chromium | job 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| chromium | job 390 | files for other tabs asked before this one is up | 0 | 4 FAIL | 0 pass |
| chromium | job 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | job 390 | main thread blocked while loading (ms) | 200 | 76 pass | 78 pass |
| chromium | job 390 | layout shift on load | 0.02 | 0.128 FAIL | 0 pass |
| chromium | job 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | load until the tab is up (ms) | 2500 | 3925 FAIL | 3326 FAIL |
| chromium | autopilot 390 | bytes until the tab is up (KB, gzip) | 400 | 465 FAIL | 364 pass |
| chromium | autopilot 390 | requests until the tab is up | 50 | 76 FAIL | 66 FAIL |
| chromium | autopilot 390 | bytes of the whole visit, 3 s after (KB) | 520 | 465 pass | 467 pass |
| chromium | autopilot 390 | files for other tabs asked before this one is up | 0 | 10 FAIL | 0 pass |
| chromium | autopilot 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | main thread blocked while loading (ms) | 200 | 60 pass | 57 pass |
| chromium | autopilot 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | load until the tab is up (ms) | 2500 | 2657 FAIL | 2378 pass |
| chromium | resumes 390 | bytes until the tab is up (KB, gzip) | 400 | 373 pass | 298 pass |
| chromium | resumes 390 | requests until the tab is up | 50 | 60 FAIL | 49 pass |
| chromium | resumes 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| chromium | resumes 390 | files for other tabs asked before this one is up | 0 | 10 FAIL | 0 pass |
| chromium | resumes 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | main thread blocked while loading (ms) | 200 | 53 pass | 45 pass |
| chromium | resumes 390 | layout shift on load | 0.02 | 0.228 FAIL | 0.228 FAIL |
| chromium | resumes 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 390 | load until the tab is up (ms) | 2500 | 2325 pass | 2211 pass |
| chromium | plan 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 298 pass |
| chromium | plan 390 | requests until the tab is up | 50 | 51 FAIL | 47 pass |
| chromium | plan 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 464 pass |
| chromium | plan 390 | files for other tabs asked before this one is up | 0 | 6 FAIL | 0 pass |
| chromium | plan 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | plan 390 | main thread blocked while loading (ms) | 200 | 110 pass | 56 pass |
| chromium | plan 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 390 | load until the tab is up (ms) | 2500 | 2238 pass | 2298 pass |
| chromium | settings 390 | bytes until the tab is up (KB, gzip) | 400 | 341 pass | 340 pass |
| chromium | settings 390 | requests until the tab is up | 50 | 51 FAIL | 51 FAIL |
| chromium | settings 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| chromium | settings 390 | files for other tabs asked before this one is up | 0 | 0 pass | 0 pass |
| chromium | settings 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | settings 390 | main thread blocked while loading (ms) | 200 | 54 pass | 54 pass |
| chromium | settings 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 390 | press to reaction, first time (ms) | 200 | 28 pass | 24 pass |
| chromium | feed 390 | press to content, first time (ms) | 1000 | 319 pass | 488 pass |
| chromium | feed 390 | layout shift after tab change | 0.02 | 0.88 FAIL | 0.049 FAIL |
| chromium | job 390 | press to reaction, first time (ms) | 200 | 75 pass | 96 pass |
| chromium | job 390 | press to content, first time (ms) | 1000 | 75 pass | 96 pass |
| chromium | job 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 390 | press to reaction, first time (ms) | 200 | 14 pass | 12 pass |
| chromium | autopilot 390 | press to content, first time (ms) | 1000 | 274 pass | 273 pass |
| chromium | autopilot 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 390 | press to reaction, first time (ms) | 200 | 21 pass | 20 pass |
| chromium | resumes 390 | press to content, first time (ms) | 1000 | 181 pass | 189 pass |
| chromium | resumes 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 390 | press to reaction, first time (ms) | 200 | 18 pass | 32 pass |
| chromium | plan 390 | press to content, first time (ms) | 1000 | 18 pass | 32 pass |
| chromium | plan 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 390 | press to reaction, first time (ms) | 200 | 22 pass | 23 pass |
| chromium | settings 390 | press to content, first time (ms) | 1000 | 22 pass | 23 pass |
| chromium | settings 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 390 | press to reaction, first time (ms) | 200 | 16 pass | 18 pass |
| chromium | jobs 390 | press to content, first time (ms) | 1000 | 16 pass | 18 pass |
| chromium | jobs 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 390 | press to content, opened before (ms) | 200 | 21 pass | 22 pass |
| chromium | job 390 | press to content, opened before (ms) | 200 | 37 pass | 36 pass |
| chromium | autopilot 390 | press to content, opened before (ms) | 200 | 26 pass | 45 pass |
| chromium | resumes 390 | press to content, opened before (ms) | 200 | 26 pass | 28 pass |
| chromium | plan 390 | press to content, opened before (ms) | 200 | 19 pass | 14 pass |
| chromium | settings 390 | press to content, opened before (ms) | 200 | 19 pass | 24 pass |
| chromium | jobs 390 | press to content, opened before (ms) | 200 | 17 pass | 21 pass |
| chromium | feed 1440 | layout shift on load | 0.02 | 0.463 FAIL | 0.069 FAIL |
| chromium | feed 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | layout shift on load | 0.02 | 0.628 FAIL | 0.108 FAIL |
| chromium | feed 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 1440 | layout shift on load | 0.02 | 0.078 FAIL | 0 pass |
| chromium | job 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 1024 | layout shift on load | 0.02 | 0.083 FAIL | 0 pass |
| chromium | job 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | layout shift on load | 0.02 | 0.064 FAIL | 0.064 FAIL |
| chromium | resumes 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | layout shift on load | 0.02 | 0.099 FAIL | 0.099 FAIL |
| chromium | resumes 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | job 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | job 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | feed 390 | tap targets under 44 px | 0 | 10 FAIL | 5 FAIL |
| chromium | feed 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | feed 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | feed 390 | heading problems | 0 | 1 FAIL | 1 FAIL |
| chromium | feed 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | tap targets under 44 px | 0 | 8 FAIL | 3 FAIL |
| chromium | feed 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | feed 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | feed 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | feed 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | feed 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | feed 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | feed 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | feed 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | feed 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | tap targets under 44 px | 0 | 8 FAIL | 3 FAIL |
| chromium | jobs 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | tap targets under 44 px | 0 | 11 FAIL | 6 FAIL |
| chromium | jobs 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | jobs 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | job 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| chromium | job 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 390 | problems with text at 200% | 0 | 10 FAIL | 10 FAIL |
| chromium | job 390 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | job 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | job 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 1024 | problems with text at 200% | 0 | 3 FAIL | 3 FAIL |
| chromium | job 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 1440 | problems with text at 200% | 0 | 2 FAIL | 2 FAIL |
| chromium | job 1024 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | job 1440 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | autopilot 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | tap targets under 44 px | 0 | 2 FAIL | 2 FAIL |
| chromium | autopilot 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | autopilot 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | tap targets under 44 px | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | autopilot 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | tap targets under 44 px | 0 | 20 FAIL | 15 FAIL |
| chromium | resumes 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | resumes 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | tap targets under 44 px | 0 | 18 FAIL | 13 FAIL |
| chromium | resumes 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | resumes 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | plan 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| chromium | plan 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | plan 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | plan 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | plan 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | settings 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| chromium | settings 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | settings 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | settings 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | settings 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| webkit | feed 390 | load until the tab is up (ms) | 2500 | 3279 FAIL | 2712 FAIL |
| webkit | feed 390 | bytes until the tab is up (KB, gzip) | 400 | 464 FAIL | 379 pass |
| webkit | feed 390 | requests until the tab is up | 50 | 72 FAIL | 62 FAIL |
| webkit | feed 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 466 pass |
| webkit | feed 390 | files for other tabs asked before this one is up | 0 | 8 FAIL | 0 pass |
| webkit | feed 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | feed 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | feed 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | load until the tab is up (ms) | 2500 | 2159 pass | 2196 pass |
| webkit | jobs 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 334 pass |
| webkit | jobs 390 | requests until the tab is up | 50 | 52 FAIL | 51 FAIL |
| webkit | jobs 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| webkit | jobs 390 | files for other tabs asked before this one is up | 0 | 1 FAIL | 0 pass |
| webkit | jobs 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | jobs 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | jobs 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | job 390 | load until the tab is up (ms) | 2500 | 3131 FAIL | 3037 FAIL |
| webkit | job 390 | bytes until the tab is up (KB, gzip) | 400 | 439 FAIL | 419 FAIL |
| webkit | job 390 | requests until the tab is up | 50 | 65 FAIL | 62 FAIL |
| webkit | job 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| webkit | job 390 | files for other tabs asked before this one is up | 0 | 2 FAIL | 0 pass |
| webkit | job 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | job 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | job 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | job 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | load until the tab is up (ms) | 2500 | 3727 FAIL | 3298 FAIL |
| webkit | autopilot 390 | bytes until the tab is up (KB, gzip) | 400 | 466 FAIL | 365 pass |
| webkit | autopilot 390 | requests until the tab is up | 50 | 77 FAIL | 67 FAIL |
| webkit | autopilot 390 | bytes of the whole visit, 3 s after (KB) | 520 | 466 pass | 467 pass |
| webkit | autopilot 390 | files for other tabs asked before this one is up | 0 | 10 FAIL | 0 pass |
| webkit | autopilot 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | autopilot 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | load until the tab is up (ms) | 2500 | 2546 FAIL | 2304 pass |
| webkit | resumes 390 | bytes until the tab is up (KB, gzip) | 400 | 359 pass | 298 pass |
| webkit | resumes 390 | requests until the tab is up | 50 | 58 FAIL | 50 pass |
| webkit | resumes 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| webkit | resumes 390 | files for other tabs asked before this one is up | 0 | 7 FAIL | 0 pass |
| webkit | resumes 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | resumes 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | resumes 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | plan 390 | load until the tab is up (ms) | 2500 | 2200 pass | 2187 pass |
| webkit | plan 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 298 pass |
| webkit | plan 390 | requests until the tab is up | 50 | 52 FAIL | 48 pass |
| webkit | plan 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| webkit | plan 390 | files for other tabs asked before this one is up | 0 | 6 FAIL | 0 pass |
| webkit | plan 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | plan 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | plan 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 390 | load until the tab is up (ms) | 2500 | 2140 pass | 2160 pass |
| webkit | settings 390 | bytes until the tab is up (KB, gzip) | 400 | 341 pass | 337 pass |
| webkit | settings 390 | requests until the tab is up | 50 | 52 FAIL | 52 FAIL |
| webkit | settings 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 466 pass |
| webkit | settings 390 | files for other tabs asked before this one is up | 0 | 0 pass | 0 pass |
| webkit | settings 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | settings 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | settings 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 390 | press to reaction, first time (ms) | 200 | 12 pass | 15 pass |
| webkit | feed 390 | press to content, first time (ms) | 1000 | 284 pass | 474 pass |
| webkit | feed 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 390 | press to reaction, first time (ms) | 200 | 67 pass | 102 pass |
| webkit | job 390 | press to content, first time (ms) | 1000 | 67 pass | 102 pass |
| webkit | job 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 390 | press to reaction, first time (ms) | 200 | 5 pass | 5 pass |
| webkit | autopilot 390 | press to content, first time (ms) | 1000 | 244 pass | 255 pass |
| webkit | autopilot 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 390 | press to reaction, first time (ms) | 200 | 7 pass | 10 pass |
| webkit | resumes 390 | press to content, first time (ms) | 1000 | 136 pass | 137 pass |
| webkit | resumes 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 390 | press to reaction, first time (ms) | 200 | 21 pass | 19 pass |
| webkit | plan 390 | press to content, first time (ms) | 1000 | 21 pass | 19 pass |
| webkit | plan 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 390 | press to reaction, first time (ms) | 200 | 9 pass | 12 pass |
| webkit | settings 390 | press to content, first time (ms) | 1000 | 9 pass | 12 pass |
| webkit | settings 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 390 | press to reaction, first time (ms) | 200 | 7 pass | 8 pass |
| webkit | jobs 390 | press to content, first time (ms) | 1000 | 7 pass | 8 pass |
| webkit | jobs 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 390 | press to content, opened before (ms) | 200 | 10 pass | 14 pass |
| webkit | job 390 | press to content, opened before (ms) | 200 | 17 pass | 21 pass |
| webkit | autopilot 390 | press to content, opened before (ms) | 200 | 12 pass | 19 pass |
| webkit | resumes 390 | press to content, opened before (ms) | 200 | 18 pass | 26 pass |
| webkit | plan 390 | press to content, opened before (ms) | 200 | 7 pass | 8 pass |
| webkit | settings 390 | press to content, opened before (ms) | 200 | 7 pass | 9 pass |
| webkit | jobs 390 | press to content, opened before (ms) | 200 | 7 pass | 12 pass |
| webkit | feed 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | job 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | job 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | job 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | job 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | feed 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 390 | tap targets under 44 px | 0 | 10 FAIL | 5 FAIL |
| webkit | feed 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 390 | heading problems | 0 | 1 FAIL | 1 FAIL |
| webkit | feed 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | tap targets under 44 px | 0 | 8 FAIL | 3 FAIL |
| webkit | feed 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | feed 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | feed 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | feed 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | feed 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | tap targets under 44 px | 0 | 14 FAIL | 9 FAIL |
| webkit | jobs 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | tap targets under 44 px | 0 | 21 FAIL | 16 FAIL |
| webkit | jobs 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | jobs 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| webkit | job 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 390 | problems with text at 200% | 0 | 11 FAIL | 11 FAIL |
| webkit | job 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 1440 | problems with text at 200% | 0 | 2 FAIL | 2 FAIL |
| webkit | job 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | job 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 1024 | problems with text at 200% | 0 | 3 FAIL | 3 FAIL |
| webkit | job 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | autopilot 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | tap targets under 44 px | 0 | 2 FAIL | 2 FAIL |
| webkit | autopilot 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | autopilot 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | autopilot 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | tap targets under 44 px | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | autopilot 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | autopilot 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | tap targets under 44 px | 0 | 20 FAIL | 15 FAIL |
| webkit | resumes 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | resumes 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | tap targets under 44 px | 0 | 18 FAIL | 13 FAIL |
| webkit | resumes 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| webkit | plan 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | resumes 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | plan 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | plan 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 390 | tap targets under 44 px | 0 | 7 FAIL | 2 FAIL |
| webkit | settings 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | plan 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | settings 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | settings 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | settings 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | settings 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | settings 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | settings 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
