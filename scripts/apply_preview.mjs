// apply_preview.mjs (12-30): applying from the dashboard, to click through. Invented person and jobs, a stand-in for our server: nothing is opened or sent.
//   sh scripts/apply-preview.sh [port]
import { applyWorld } from './job_feed/apply_world.mjs';
const port = +process.argv[2] || 4390, w = await applyWorld({ port }); console.log('\nready  ' + w.page + '\nStop it with Ctrl+C');
