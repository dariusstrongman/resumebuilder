# Before and after, every number

Base = origin/glide-base-1230, after = cloud/glide-speed-1230, same script, same machine, one run each.

| browser | page | what | limit | before | after |
|---|---|---|---|---|---|
| chromium | feed 390 | load until the tab is up (ms) | 2500 | 3779 FAIL | 3096 FAIL |
| chromium | feed 390 | bytes until the tab is up (KB, gzip) | 400 | 463 FAIL | 379 pass |
| chromium | feed 390 | requests until the tab is up | 50 | 71 FAIL | 62 FAIL |
| chromium | feed 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| chromium | feed 390 | files for other tabs asked before this one is up | 0 | 8 FAIL | 0 pass |
| chromium | feed 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | feed 390 | main thread blocked while loading (ms) | 200 | 102 pass | 43 pass |
| chromium | feed 390 | layout shift on load | 0.02 | 1.301 FAIL | 0.241 FAIL |
| chromium | feed 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | load until the tab is up (ms) | 2500 | 2256 pass | 2210 pass |
| chromium | jobs 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 336 pass |
| chromium | jobs 390 | requests until the tab is up | 50 | 51 FAIL | 50 pass |
| chromium | jobs 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 464 pass |
| chromium | jobs 390 | files for other tabs asked before this one is up | 0 | 1 FAIL | 0 pass |
| chromium | jobs 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | main thread blocked while loading (ms) | 200 | 64 pass | 61 pass |
| chromium | jobs 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 390 | load until the tab is up (ms) | 2500 | 3181 FAIL | 3046 FAIL |
| chromium | job 390 | bytes until the tab is up (KB, gzip) | 400 | 462 FAIL | 419 FAIL |
| chromium | job 390 | requests until the tab is up | 50 | 68 FAIL | 61 FAIL |
| chromium | job 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| chromium | job 390 | files for other tabs asked before this one is up | 0 | 4 FAIL | 0 pass |
| chromium | job 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | job 390 | main thread blocked while loading (ms) | 200 | 88 pass | 78 pass |
| chromium | job 390 | layout shift on load | 0.02 | 0.128 FAIL | 0 pass |
| chromium | job 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | load until the tab is up (ms) | 2500 | 3802 FAIL | 3294 FAIL |
| chromium | autopilot 390 | bytes until the tab is up (KB, gzip) | 400 | 465 FAIL | 364 pass |
| chromium | autopilot 390 | requests until the tab is up | 50 | 76 FAIL | 66 FAIL |
| chromium | autopilot 390 | bytes of the whole visit, 3 s after (KB) | 520 | 465 pass | 467 pass |
| chromium | autopilot 390 | files for other tabs asked before this one is up | 0 | 10 FAIL | 0 pass |
| chromium | autopilot 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | main thread blocked while loading (ms) | 200 | 54 pass | 51 pass |
| chromium | autopilot 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | load until the tab is up (ms) | 2500 | 2675 FAIL | 2357 pass |
| chromium | resumes 390 | bytes until the tab is up (KB, gzip) | 400 | 376 pass | 298 pass |
| chromium | resumes 390 | requests until the tab is up | 50 | 61 FAIL | 49 pass |
| chromium | resumes 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| chromium | resumes 390 | files for other tabs asked before this one is up | 0 | 11 FAIL | 0 pass |
| chromium | resumes 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | main thread blocked while loading (ms) | 200 | 51 pass | 39 pass |
| chromium | resumes 390 | layout shift on load | 0.02 | 0.228 FAIL | 0.228 FAIL |
| chromium | resumes 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 390 | load until the tab is up (ms) | 2500 | 2261 pass | 2195 pass |
| chromium | plan 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 297 pass |
| chromium | plan 390 | requests until the tab is up | 50 | 51 FAIL | 47 pass |
| chromium | plan 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 464 pass |
| chromium | plan 390 | files for other tabs asked before this one is up | 0 | 6 FAIL | 0 pass |
| chromium | plan 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | plan 390 | main thread blocked while loading (ms) | 200 | 51 pass | 49 pass |
| chromium | plan 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 390 | load until the tab is up (ms) | 2500 | 2270 pass | 2270 pass |
| chromium | settings 390 | bytes until the tab is up (KB, gzip) | 400 | 341 pass | 304 pass |
| chromium | settings 390 | requests until the tab is up | 50 | 51 FAIL | 49 pass |
| chromium | settings 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| chromium | settings 390 | files for other tabs asked before this one is up | 0 | 4 FAIL | 0 pass |
| chromium | settings 390 | files asked for twice | 0 | 0 pass | 0 pass |
| chromium | settings 390 | main thread blocked while loading (ms) | 200 | 72 pass | 37 pass |
| chromium | settings 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 390 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 390 | press to reaction, first time (ms) | 200 | 33 pass | 24 pass |
| chromium | feed 390 | press to content, first time (ms) | 1000 | 294 pass | 484 pass |
| chromium | feed 390 | layout shift after tab change | 0.02 | 0.88 FAIL | 0.049 FAIL |
| chromium | job 390 | press to reaction, first time (ms) | 200 | 73 pass | 78 pass |
| chromium | job 390 | press to content, first time (ms) | 1000 | 73 pass | 78 pass |
| chromium | job 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 390 | press to reaction, first time (ms) | 200 | 12 pass | 12 pass |
| chromium | autopilot 390 | press to content, first time (ms) | 1000 | 271 pass | 270 pass |
| chromium | autopilot 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 390 | press to reaction, first time (ms) | 200 | 21 pass | 20 pass |
| chromium | resumes 390 | press to content, first time (ms) | 1000 | 183 pass | 184 pass |
| chromium | resumes 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 390 | press to reaction, first time (ms) | 200 | 26 pass | 18 pass |
| chromium | plan 390 | press to content, first time (ms) | 1000 | 26 pass | 18 pass |
| chromium | plan 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 390 | press to reaction, first time (ms) | 200 | 25 pass | 24 pass |
| chromium | settings 390 | press to content, first time (ms) | 1000 | 25 pass | 24 pass |
| chromium | settings 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 390 | press to reaction, first time (ms) | 200 | 21 pass | 17 pass |
| chromium | jobs 390 | press to content, first time (ms) | 1000 | 21 pass | 17 pass |
| chromium | jobs 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 390 | press to content, opened before (ms) | 200 | 21 pass | 21 pass |
| chromium | job 390 | press to content, opened before (ms) | 200 | 43 pass | 38 pass |
| chromium | autopilot 390 | press to content, opened before (ms) | 200 | 27 pass | 25 pass |
| chromium | resumes 390 | press to content, opened before (ms) | 200 | 29 pass | 31 pass |
| chromium | plan 390 | press to content, opened before (ms) | 200 | 15 pass | 16 pass |
| chromium | settings 390 | press to content, opened before (ms) | 200 | 18 pass | 23 pass |
| chromium | jobs 390 | press to content, opened before (ms) | 200 | 19 pass | 18 pass |
| chromium | feed 1440 | layout shift on load | 0.02 | 0.463 FAIL | 0.069 FAIL |
| chromium | feed 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | layout shift on load | 0.02 | 0.628 FAIL | 0.108 FAIL |
| chromium | feed 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 1024 | layout shift on load | 0.02 | 0.083 FAIL | 0 pass |
| chromium | job 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | job 1440 | layout shift on load | 0.02 | 0.078 FAIL | 0 pass |
| chromium | job 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | layout shift on load | 0.02 | 0.099 FAIL | 0.099 FAIL |
| chromium | resumes 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | layout shift on load | 0.02 | 0.064 FAIL | 0.064 FAIL |
| chromium | resumes 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | plan 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 1024 | script errors | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| chromium | settings 1440 | script errors | 0 | 0 pass | 0 pass |
| chromium | feed 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | job 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | job 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | autopilot 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | resumes 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | plan 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | settings 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | jobs 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| chromium | feed 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | feed 390 | tap targets under 44 px | 0 | 10 FAIL | 9 FAIL |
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
| chromium | feed 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | feed 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | tap targets under 44 px | 0 | 8 FAIL | 7 FAIL |
| chromium | jobs 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | tap targets under 44 px | 0 | 11 FAIL | 6 FAIL |
| chromium | jobs 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | jobs 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | jobs 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | jobs 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | jobs 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | job 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| chromium | job 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 390 | problems with text at 200% | 0 | 10 FAIL | 10 FAIL |
| chromium | job 390 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | job 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | job 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | job 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | job 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | job 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | job 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 1440 | problems with text at 200% | 0 | 2 FAIL | 2 FAIL |
| chromium | job 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | job 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | job 1024 | problems with text at 200% | 0 | 3 FAIL | 3 FAIL |
| chromium | job 1440 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | job 1024 | things that still move with reduced motion | 0 | 12 FAIL | 0 pass |
| chromium | autopilot 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | tap targets under 44 px | 0 | 2 FAIL | 2 FAIL |
| chromium | autopilot 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | autopilot 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | autopilot 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | tap targets under 44 px | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | autopilot 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | tap targets under 44 px | 0 | 20 FAIL | 19 FAIL |
| chromium | resumes 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | autopilot 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | resumes 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | tap targets under 44 px | 0 | 18 FAIL | 13 FAIL |
| chromium | resumes 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | resumes 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | resumes 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | plan 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| chromium | plan 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | plan 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | resumes 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | plan 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | plan 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | plan 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | settings 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| chromium | settings 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 390 | heading problems | 0 | 0 pass | 0 pass |
| chromium | plan 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | settings 390 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | heading problems | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| chromium | settings 1440 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| chromium | settings 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| chromium | settings 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | heading problems | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| chromium | settings 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| chromium | settings 1024 | things that still move with reduced motion | 0 | 13 FAIL | 0 pass |
| webkit | feed 390 | load until the tab is up (ms) | 2500 | 3320 FAIL | 2654 FAIL |
| webkit | feed 390 | bytes until the tab is up (KB, gzip) | 400 | 464 FAIL | 379 pass |
| webkit | feed 390 | requests until the tab is up | 50 | 72 FAIL | 62 FAIL |
| webkit | feed 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 466 pass |
| webkit | feed 390 | files for other tabs asked before this one is up | 0 | 8 FAIL | 0 pass |
| webkit | feed 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | feed 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | feed 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | load until the tab is up (ms) | 2500 | 2192 pass | 2191 pass |
| webkit | jobs 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 334 pass |
| webkit | jobs 390 | requests until the tab is up | 50 | 52 FAIL | 51 FAIL |
| webkit | jobs 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| webkit | jobs 390 | files for other tabs asked before this one is up | 0 | 1 FAIL | 0 pass |
| webkit | jobs 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | jobs 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | jobs 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | job 390 | load until the tab is up (ms) | 2500 | 3116 FAIL | 2941 FAIL |
| webkit | job 390 | bytes until the tab is up (KB, gzip) | 400 | 439 FAIL | 419 FAIL |
| webkit | job 390 | requests until the tab is up | 50 | 65 FAIL | 62 FAIL |
| webkit | job 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| webkit | job 390 | files for other tabs asked before this one is up | 0 | 2 FAIL | 0 pass |
| webkit | job 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | job 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | job 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | job 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | load until the tab is up (ms) | 2500 | 3732 FAIL | 3222 FAIL |
| webkit | autopilot 390 | bytes until the tab is up (KB, gzip) | 400 | 466 FAIL | 365 pass |
| webkit | autopilot 390 | requests until the tab is up | 50 | 77 FAIL | 67 FAIL |
| webkit | autopilot 390 | bytes of the whole visit, 3 s after (KB) | 520 | 466 pass | 467 pass |
| webkit | autopilot 390 | files for other tabs asked before this one is up | 0 | 10 FAIL | 0 pass |
| webkit | autopilot 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | autopilot 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | load until the tab is up (ms) | 2500 | 2573 FAIL | 2297 pass |
| webkit | resumes 390 | bytes until the tab is up (KB, gzip) | 400 | 359 pass | 298 pass |
| webkit | resumes 390 | requests until the tab is up | 50 | 58 FAIL | 50 pass |
| webkit | resumes 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 465 pass |
| webkit | resumes 390 | files for other tabs asked before this one is up | 0 | 7 FAIL | 0 pass |
| webkit | resumes 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | resumes 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | resumes 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | plan 390 | load until the tab is up (ms) | 2500 | 2198 pass | 2178 pass |
| webkit | plan 390 | bytes until the tab is up (KB, gzip) | 400 | 343 pass | 298 pass |
| webkit | plan 390 | requests until the tab is up | 50 | 52 FAIL | 48 pass |
| webkit | plan 390 | bytes of the whole visit, 3 s after (KB) | 520 | 463 pass | 465 pass |
| webkit | plan 390 | files for other tabs asked before this one is up | 0 | 6 FAIL | 0 pass |
| webkit | plan 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | plan 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | plan 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 390 | load until the tab is up (ms) | 2500 | 2157 pass | 2149 pass |
| webkit | settings 390 | bytes until the tab is up (KB, gzip) | 400 | 341 pass | 304 pass |
| webkit | settings 390 | requests until the tab is up | 50 | 52 FAIL | 50 pass |
| webkit | settings 390 | bytes of the whole visit, 3 s after (KB) | 520 | 464 pass | 466 pass |
| webkit | settings 390 | files for other tabs asked before this one is up | 0 | 4 FAIL | 0 pass |
| webkit | settings 390 | files asked for twice | 0 | 0 pass | 0 pass |
| webkit | settings 390 | main thread blocked while loading (ms) | 200 | no measure here n/m | no measure here n/m |
| webkit | settings 390 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 390 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 390 | press to reaction, first time (ms) | 200 | 13 pass | 9 pass |
| webkit | feed 390 | press to content, first time (ms) | 1000 | 276 pass | 455 pass |
| webkit | feed 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 390 | press to reaction, first time (ms) | 200 | 70 pass | 66 pass |
| webkit | job 390 | press to content, first time (ms) | 1000 | 70 pass | 66 pass |
| webkit | job 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 390 | press to reaction, first time (ms) | 200 | 8 pass | 5 pass |
| webkit | autopilot 390 | press to content, first time (ms) | 1000 | 251 pass | 243 pass |
| webkit | autopilot 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 390 | press to reaction, first time (ms) | 200 | 9 pass | 7 pass |
| webkit | resumes 390 | press to content, first time (ms) | 1000 | 136 pass | 135 pass |
| webkit | resumes 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 390 | press to reaction, first time (ms) | 200 | 17 pass | 17 pass |
| webkit | plan 390 | press to content, first time (ms) | 1000 | 17 pass | 17 pass |
| webkit | plan 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 390 | press to reaction, first time (ms) | 200 | 9 pass | 9 pass |
| webkit | settings 390 | press to content, first time (ms) | 1000 | 9 pass | 9 pass |
| webkit | settings 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 390 | press to reaction, first time (ms) | 200 | 7 pass | 7 pass |
| webkit | jobs 390 | press to content, first time (ms) | 1000 | 7 pass | 7 pass |
| webkit | jobs 390 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 390 | press to content, opened before (ms) | 200 | 10 pass | 10 pass |
| webkit | job 390 | press to content, opened before (ms) | 200 | 20 pass | 15 pass |
| webkit | autopilot 390 | press to content, opened before (ms) | 200 | 12 pass | 12 pass |
| webkit | resumes 390 | press to content, opened before (ms) | 200 | 16 pass | 15 pass |
| webkit | plan 390 | press to content, opened before (ms) | 200 | 7 pass | 8 pass |
| webkit | settings 390 | press to content, opened before (ms) | 200 | 6 pass | 9 pass |
| webkit | jobs 390 | press to content, opened before (ms) | 200 | 7 pass | 7 pass |
| webkit | feed 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | feed 1440 | script errors | 0 | 0 pass | 0 pass |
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
| webkit | plan 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | plan 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 1024 | script errors | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | layout shift on load | 0.02 | 0 pass | 0 pass |
| webkit | settings 1440 | script errors | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | job 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | autopilot 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | resumes 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | plan 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1024 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | settings 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | jobs 1440 | layout shift after tab change | 0.02 | 0 pass | 0 pass |
| webkit | feed 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 390 | tap targets under 44 px | 0 | 10 FAIL | 9 FAIL |
| webkit | feed 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 390 | heading problems | 0 | 1 FAIL | 1 FAIL |
| webkit | feed 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | tap targets under 44 px | 0 | 8 FAIL | 3 FAIL |
| webkit | feed 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | feed 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | feed 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | feed 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | feed 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | feed 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | feed 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | tap targets under 44 px | 0 | 14 FAIL | 13 FAIL |
| webkit | jobs 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | tap targets under 44 px | 0 | 21 FAIL | 16 FAIL |
| webkit | jobs 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | jobs 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | jobs 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | jobs 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | jobs 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| webkit | job 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 390 | problems with text at 200% | 0 | 11 FAIL | 11 FAIL |
| webkit | job 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | job 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | job 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | job 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | job 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | job 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 1024 | problems with text at 200% | 0 | 3 FAIL | 3 FAIL |
| webkit | job 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | job 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | job 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | job 1440 | problems with text at 200% | 0 | 2 FAIL | 2 FAIL |
| webkit | job 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | autopilot 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | tap targets under 44 px | 0 | 2 FAIL | 2 FAIL |
| webkit | autopilot 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | autopilot 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | autopilot 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | tap targets under 44 px | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | autopilot 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | tap targets under 44 px | 0 | 20 FAIL | 19 FAIL |
| webkit | resumes 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | autopilot 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | resumes 390 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | resumes 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | tap targets under 44 px | 0 | 18 FAIL | 13 FAIL |
| webkit | resumes 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| webkit | plan 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | resumes 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | resumes 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | plan 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | resumes 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | resumes 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | plan 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 390 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 390 | tap targets under 44 px | 0 | 7 FAIL | 6 FAIL |
| webkit | settings 390 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 390 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 390 | heading problems | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | plan 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 390 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 390 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 390 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | settings 390 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | plan 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | plan 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | settings 1024 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | tap targets under 44 px | 0 | 5 FAIL | 0 pass |
| webkit | settings 1024 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 1024 | problems with text at 200% | 0 | 1 FAIL | 1 FAIL |
| webkit | settings 1024 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
| webkit | settings 1440 | sideways overflow (px) | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | texts under the contrast limit | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | buttons and fields with no name | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | heading problems | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | focus order problems (first 30 stops) | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | stops where focus cannot be seen | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | problems with text at 200% | 0 | 0 pass | 0 pass |
| webkit | settings 1440 | things that still move with reduced motion | 0 | no measure here n/m | no measure here n/m |
