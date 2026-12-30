// Fingerprints of what the person approved. The dashboard and the extension both load this same file, so they always agree.
// They are made with a random key that goes from the dashboard to the extension and never to our server. Without it nobody, and not we either,
// can try out "yes" and "no" until a fingerprint fits. All the server can say is: the same as approved, or not the same.
globalThis.applyPrints = (() => {
  const PROFILE = ['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'country', 'linkedin', 'github', 'website'];
  const hex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const newKey = () => hex(crypto.getRandomValues(new Uint8Array(32)));
  // packet: the `application` of HANDOVER-DASHBOARD.md, or the packet the extension makes of it. Both give the same fingerprints
  async function of(packet, printKey) {
    if (!/^[0-9a-f]{64}$/.test(printKey || '')) throw new Error('no print key');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(printKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sign = async (what) => hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(JSON.stringify(what))));
    const profile = PROFILE.map((name) => typeof packet.profile?.[name] === 'string' && packet.profile[name].length <= 200 ? packet.profile[name].trim() : '');
    const given = (packet.given || packet.answers || []).map(({ ask, answer }) => [ask, answer]);
    return {
      answers: await sign(['answers', packet.id, given, packet.text ?? packet.resumeText ?? '', profile]),
      files: await sign(['files', packet.id, packet.resume?.base64 || '', packet.letter?.base64 || ''])
    };
  }
  return { newKey, of };
})();
