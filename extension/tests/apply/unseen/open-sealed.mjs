// Reads the sealed forms: SEALED_KEY=<passphrase>. Look inside only to score; once details are read, those forms are no longer unseen.
import fs from 'fs'; import crypto from 'crypto'; import zlib from 'zlib';
export function openSealed(pass) {
  const b = fs.readFileSync(new URL('./sealed.bin', import.meta.url)), d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(pass, b.subarray(0, 16), 32), b.subarray(16, 28));
  d.setAuthTag(b.subarray(-16)); return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(b.subarray(28, -16)), d.final()])));
}
