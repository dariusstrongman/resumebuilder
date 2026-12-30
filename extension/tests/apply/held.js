// What a rebuilt form holds. window.truth() is what the site would send; every rebuilt form reports through this.
export const { shape, lists, siteGuess } = window.__form;
export const held = shape.fields.map(() => '');   // a value, or a function that reads it
window.truth = () => held.map((value) => typeof value === 'function' ? value() : value);
window.sent = 0;
export const ready = () => { document.documentElement.dataset.ready = '1'; };
