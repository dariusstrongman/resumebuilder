// Who is asking for a grade (12-29). The server gives a signed-in person their own daily count, so people on one shared connection
// (a school, an office, a phone carrier) do not use up each other's. It checks the sign-in itself; an id from the page is never believed.
const KEY = 'atshack_grade_browser', SESSION = 'sb-jjiizicwjldusuteffnb-auth-token';

function browserId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!/^[A-Za-z0-9-]{16,64}$/.test(id || '')) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch (_) { return ''; } // private mode: the count of the connection applies
}

async function signInToken() {
  try {
    if (window.__sb && window.__sb.auth) {
      const { data } = await window.__sb.auth.getSession(); // refreshes an expired one
      return (data && data.session && data.session.access_token) || '';
    }
    const saved = JSON.parse(localStorage.getItem(SESSION) || 'null'), session = (saved && saved.currentSession) || saved;
    return session && session.access_token && session.expires_at * 1000 > Date.now() + 30000 ? session.access_token : '';
  } catch (_) { return ''; }
}

export async function gradeWho() {
  const slow = new Promise((done) => setTimeout(() => done(''), 4000)); // a stuck sign-in check never holds up the grade
  const token = await Promise.race([signInToken(), slow]), id = browserId();
  return { ...(id ? { browser_id: id } : {}), ...(token ? { access_token: token } : {}) };
}

// A signed-in person got a real score: note it once on their own account, so the dashboard's first step can say so (12-30).
export async function noteGrade() {
  try {
    const auth = window.__sb && window.__sb.auth, { data } = auth ? await auth.getSession() : {};
    const user = data && data.session && data.session.user;
    if (user && !(user.user_metadata && user.user_metadata.graded_at)) await auth.updateUser({ data: { graded_at: new Date().toISOString() } });
  } catch (_) { /* the grade itself is never affected */ }
}
