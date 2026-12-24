/* Maya chat box (SelfOperate): the same snippet the owner page gives, added on information pages only.
   Never on the Tailor, builder, checkout, account or login pages. On phones it loads only on the three pages
   with no Tailor or buy button, so the round chat button can never sit on one. */
(function () {
  var path = location.pathname;
  if (window.innerWidth <= 700 && !/^\/(how-it-works|about|contact)(\.html)?\/?$/.test(path)) return;
  /* leaves room under the footer, so the chat button never covers Terms */
  document.documentElement.classList.add('has-chat');
  var s = document.createElement('script');
  s.src = 'https://selfoperate.com/api/maya-chat/v1/widget.js';
  s.setAttribute('data-key', 'nB01kHSlH4CDBWfs8cV8FbvXhEIrRuso');
  s.async = true;
  document.body.appendChild(s);
})();
