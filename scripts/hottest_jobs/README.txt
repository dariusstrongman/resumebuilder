How the resume words on /hottest-jobs.html were counted (12-29-2026). Run in order from this folder, in January, then update the page by hand:
1_boards.py  asks public Greenhouse boards which exist        -> boards.json
2_pull.py    finds matching job titles (Greenhouse, Lever, SmartRecruiters public APIs) -> hits.json
3_pick.py NP,DS,MHS,SUD,HHA,IMM,CIS,SOL,WIND,PTA,PSY,RS,STK,FF,RN,GOM,SWE   one US posting per employer, with text -> picked.json
4_clean.py   drops known wrong matches, lists standout words  -> final.json
5_terms.py   the word patterns (loaded by step 6)
6_counts.py  final counts; needs names.json (board id -> employer name) -> counts.json, postings.json
Read samples of every match before publishing: "gender identity" matched "identity" and "excel" matched Excel the first time.
