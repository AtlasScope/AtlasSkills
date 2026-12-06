// A stand-in for the hosted service: just enough of the HTTP contract for connect and the hook.
import { createServer } from "node:http";

export async function fakeService() {
  const state = { sessions: [], projects: [{ id: "p0", name: "existing", repos: ["github.com/acme/old"] }], starts: [], polls: 0, keys: 0 };
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const send = (status, value) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const auth = req.headers.authorization ?? "";
    if (req.url === "/api/v1/device/start") {
      state.starts.push(body);
      return send(200, { device_code: `dc-${body.tool}`, user_code: `CODE-${state.starts.length}`, verify_url: `http://${req.headers.host}/verify?code=${state.starts.length}`, interval: 0.02, expires_in: 5 });
    }
    if (req.url === "/api/v1/device/poll") {
      state.polls++;
      if (state.polls % 2) return send(202, { status: "pending" });
      state.keys++;
      return send(200, { key: `lk_${body.device_code}`, workspace: { id: "w1" } });
    }
    if (!auth.startsWith("Bearer lk_")) return send(401, { error: "unauthorized" });
    if (req.url === "/api/v1/sessions") {
      state.sessions.push({ auth, body });
      return send(200, { session: { id: `s${state.sessions.length}`, project_id: null, task_id: null, live: body.event !== "end" } });
    }
    if (req.url === "/api/v1/projects" && req.method === "GET") return send(200, { projects: state.projects });
    if (req.url === "/api/v1/projects" && req.method === "POST") {
      const project = { id: `p${state.projects.length}`, ...body };
      state.projects.push(project);
      return send(200, { project });
    }
    send(404, { error: "not found" });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { state, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => server.close(done)) };
}

/** Waits until check() is truthy, for work a detached process does. */
export async function until(check, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((done) => setTimeout(done, 25));
  }
  return false;
}

/** The test process's environment without anything that would change the code's behaviour (running inside an agent). */
export function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (/^(ATLASSCOPE_|CLAUDE_|GEMINI_|CODEX_)/.test(name)) delete env[name];
  return { ...env, ...extra };
}
