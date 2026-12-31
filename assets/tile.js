/* assets/tile.js (12-30): the letter tile of a company, one list for the whole dashboard: the Applications board, Jobs, Autopilot and the panel. The same company has the same
 * letter and colour everywhere. A letter, never a made-up logo. White on each colour reads (4.5 : 1 or more). */
(function (root) {
  'use strict';
  var INK = ['#28548F', '#2B7550', '#A65A33', '#6A4C93', '#8A3B4A', '#1F6F78', '#5B6320', '#3F4A6B'];
  root.ATSTile = {
    letter: function (name) { var m = /[\p{L}\p{N}]/u.exec(String(name || '')); return m ? m[0].toUpperCase() : ''; },
    colour: function (name) { var s = String(name || '').trim(), k = 0; for (var i = 0; i < s.length; i++) k = (k * 31 + s.charCodeAt(i)) >>> 0; return INK[k % INK.length]; }
  };
})(window);
