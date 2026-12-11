// A small app with planted faults for the shakedown tests. Run alone with: node server.mjs 3200
import http from 'node:http';

const shell = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>
<nav aria-label="Main"><a href="/">Home</a> <a href="/reports">Reports</a> <a href="/contact">Contact</a> <a href="/settings">Settings</a> <a href="/signup">Sign up</a> <a href="/pricing-old">Pricing</a> <a href="/feedback">Feedback</a> <a href="/admin">Admin</a></nav>
<main><h1>${title}</h1>${body}</main></body></html>`;

const PAGES = {
  '/': shell('Home', `
<img src="/logo-missing.png" alt="Logo">
<button id="export">Export</button>
<button id="refresh">Refresh stats</button>
<button id="help">Help</button>
<button id="details" aria-expanded="false">Show details</button><div id="more" hidden>More</div>
<button id="del">Delete account</button>
<button id="pay">Pay now</button>
<button id="away" onclick="location.href='https://example.com/'">Visit partner</button>
<button id="trash" style="width:24px;height:24px"><svg width="16" height="16" aria-hidden="true"></svg></button>
<script>
document.getElementById('export').onclick = () => { const rows = undefined; rows.map((r) => r); };
document.getElementById('refresh').onclick = () => fetch('/api/stats');
document.getElementById('details').onclick = (e) => { const m = document.getElementById('more'); m.hidden = !m.hidden; e.target.setAttribute('aria-expanded', String(!m.hidden)); };
document.getElementById('del').onclick = () => fetch('/api/delete-account', { method: 'POST' });
document.getElementById('pay').onclick = () => fetch('/api/charge', { method: 'POST' });
document.getElementById('trash').onclick = () => fetch('/api/items/1', { method: 'POST' });
navigator.sendBeacon('/_vercel/insights/view', 'x');
</script>`),
  '/reports': shell('Reports', '<a href="/reports/1">Report 1</a> <a href="/reports/2">Report 2</a> <a href="/reports/3">Report 3</a>'),
  '/reports/1': shell('Report 1', '<button id="star">Star</button><script>document.getElementById("star").onclick=(e)=>e.target.classList.toggle("on")</script>'),
  '/reports/2': shell('Report 2', '<button id="star">Star</button><script>document.getElementById("star").onclick=(e)=>e.target.classList.toggle("on")</script>'),
  '/reports/3': shell('Report 3', '<button id="star">Star</button><script>document.getElementById("star").onclick=(e)=>e.target.classList.toggle("on")</script>'),
  '/contact': shell('Contact us', `
<form id="contact" aria-label="Contact">
  <label>Name <input name="name" required></label>
  <label>Email <input name="email" type="email" required></label>
  <label>Message <textarea name="message" required></textarea></label>
  <button type="submit">Submit</button>
</form><p id="done" hidden>Thanks</p>
<script>
document.getElementById('contact').onsubmit = (e) => {
  e.preventDefault();
  fetch('/api/contact', { method: 'POST', body: new FormData(e.target) }).then((r) => r.json()).then(() => { document.getElementById('done').hidden = false; });
};
</script>`),
  '/settings': shell('Settings', `
<form id="profile" aria-label="Profile">
  <label>Display name <input name="display"></label>
  <button type="submit">Save</button>
</form>
<script>document.getElementById('profile').onsubmit = (e) => { e.preventDefault(); };</script>`),
  '/feedback': shell('Feedback', '<form method="post" action="/feedback-submit"><label>Your feedback <input name="text" required></label><button>Submit feedback</button></form>'),
  '/signup': shell('Sign up', `<form method="post" action="/api/signup"><label>Email <input type="email" name="email"></label><label>Password <input type="password" name="pw"></label><button>Create account</button></form>`),
};

export function start(port = 0) {
  const hits = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method !== 'GET' && req.method !== 'HEAD') hits.push(`${req.method} ${u.pathname}`);
    if (u.pathname === '/admin') { res.writeHead(403, { 'content-type': 'text/html' }); return res.end(shell('Forbidden', '')); }
    if (u.pathname === '/feedback-submit') { res.writeHead(500, { 'content-type': 'text/html' }); return res.end(shell('Something went wrong', '')); }
    if (u.pathname === '/api/stats') { res.writeHead(500, { 'content-type': 'application/json' }); return res.end('{"error":"boom"}'); }
    if (u.pathname === '/api/contact') { res.writeHead(500, { 'content-type': 'application/json' }); return res.end('{"error":"mail down"}'); }
    if (u.pathname.startsWith('/api/')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{}'); }
    const body = PAGES[u.pathname];
    if (!body) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end(shell('Page not found', '')); }
    res.writeHead(200, { 'content-type': 'text/html' }); res.end(body);
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done({ server, hits, base: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) start(Number(process.argv[2] || 3200)).then((s) => console.log(s.base));
