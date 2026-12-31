// The scripts that go into an application page, in the order the extension puts them there (engineFiles in sites.js). Every test takes them from here.
const fs = require('fs'), path = require('path');
const APPLY = path.join(__dirname, '../../src-apply/apply');
const files = (id, ...more) => [...fs.readFileSync(path.join(APPLY, 'sites.js'), 'utf8').match(/const ENGINE = '([^']+)'/)[1].split(' ').flatMap((name) => name === '*' ? `sites/${id}` : name), ...more].map((name) => name + '.js');
const code = (id, ...more) => files(id, ...more).map((name) => fs.readFileSync(path.join(APPLY, name), 'utf8'));
module.exports = { APPLY, files, code };
