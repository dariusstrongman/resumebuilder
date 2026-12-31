// Copies the posting check next to the job-feed function, so the server counts with the very same file the site uses. Run before every deploy.
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
copyFileSync(at('assets/posting-match.js'), at('supabase/functions/_shared/job-feed/posting-match.js'));
console.log('copied');
