// What these systems asked for (pages that no longer name the job, receipts in a frame) is in the shared engine now. The tests read it as it is.
const fs = require('fs'), path = require('path');
const read = (file) => fs.readFileSync(path.join(__dirname, '../../../src-apply/apply', file), 'utf8');
module.exports = { read, plain: read, files: [] };
