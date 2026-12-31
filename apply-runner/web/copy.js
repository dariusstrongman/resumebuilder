// What went out, for the person: every answer and every file, as they were sent. Kept 7 days here.
function copyButton(job) {
  const open = make('button', { type: 'button', className: 'plain', textContent: 'See what was sent', onclick: async () => {
    const said = await ask('GET', `jobs/${job.id}/copy`);
    if (!said.answers) { open.textContent = 'That did not work. Try again'; return; }
    const files = said.files.map((each) => make('a', { href: URL.createObjectURL(new Blob([Uint8Array.from(atob(each.base64), (letter) => letter.charCodeAt(0))], { type: each.type })), download: each.name, textContent: `Save ${each.name}` }));
    open.replaceWith(make('div', { className: 'copy' }, make('p', { className: 'hint', textContent: `${said.pressed?.sent ? `You pressed Apply on ${new Date(said.pressed.at).toLocaleString()}. ` : ''}${said.byPerson ? 'You finished this one on the page yourself. These are the answers we had put in.' : 'These answers and files went out.'}` }),
      make('dl', {}, ...said.answers.flatMap(([name, value]) => [make('dt', { textContent: name }), make('dd', { textContent: value })])), ...files));
  } });
  return open;
}
