// Public Supabase config: safe to ship to browsers.
// The anon/publishable key only grants access through Row-Level-Security policies.
// The service-role key NEVER goes here.
window.SUPABASE_URL = 'https://jjiizicwjldusuteffnb.supabase.co';
window.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uhUCY0Ed1-RLhCTzGz-NLg_WNj4UTpj';
// "Jobs for you" on the dashboard: where its server answers. That server decides who gets it, from the signed-in account.
window.ATS_JOB_FEED = 'https://api.atshack.com/job-feed';
// applying from the dashboard: only for accounts with the mark apply (account.html)
window.ATS_APPLY = 'https://api.atshack.com/apply';
