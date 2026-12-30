import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

// Everything about a person is locked before it touches the disk. One master key (in production: a key service, never a file next to the data)
// -> one key per person -> one key per job. Deleting a job deletes its key, so a forgotten copy of the row can't be read either.
export class Box {
  constructor(master) {
    this.master = Buffer.isBuffer(master) ? master : Buffer.from(master || '', 'hex');
    if (this.master.length !== 32) throw new Error('RUNNER_KEY needs 32 bytes as hex');
  }
  key(use, person = '') { return Buffer.from(hkdfSync('sha256', this.master, person, use, 32)); }
  // what: goes into the seal. A blob moved to another person or job does not open
  seal(key, what, value) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(what));
    const body = Buffer.concat([cipher.update(Buffer.isBuffer(value) ? value : JSON.stringify(value)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }
  open(key, what, blob, raw = false) {
    const all = Buffer.from(blob), plain = createDecipheriv('aes-256-gcm', key, all.subarray(0, 12)).setAAD(Buffer.from(what)).setAuthTag(all.subarray(12, 28));
    const body = Buffer.concat([plain.update(all.subarray(28)), plain.final()]);
    return raw ? body : JSON.parse(body);
  }
  newJob(person, id) { const key = randomBytes(32); return { key, wrapped: this.seal(this.key('person', person), 'key|' + id, key) }; }
  jobKey(person, id, wrapped) { return this.open(this.key('person', person), 'key|' + id, wrapped, true); }
  // a name nobody can read back, for "was this sent before?" and for limits. Different for every person
  mark(person, text) { return createHmac('sha256', this.key('marks', person)).update(String(text)).digest('hex').slice(0, 40); }
}
