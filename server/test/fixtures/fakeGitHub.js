// Just enough of GitHub's releases API to store and fetch files, kept in memory.
import http from "node:http";

export async function fakeGitHub({ isPrivate = true, token = "test-token", corrupt = false } = {}) {
  const state = { releases: [], tags: new Set(), files: new Map(), isPrivate, corrupt, next: 1 };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${server.address().port}`);
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const send = (status, data) => res.writeHead(status, { "Content-Type": "application/json" }).end(data === undefined ? "" : JSON.stringify(data));
    if (req.headers.authorization !== `Bearer ${token}`) return send(401, {});
    const p = url.pathname.replace("/repos/me/vault", "");
    const id = Number(p.split("/")[2]);
    if (p === "") return send(200, { private: state.isPrivate, permissions: { push: true } });
    if (p === "/releases" && req.method === "GET") return send(200, Number(url.searchParams.get("page")) > 1 ? [] : state.releases);
    if (p === "/releases" && req.method === "POST") {
      const r = { id: state.next++, assets: [], ...JSON.parse(body), upload_url: `${url.origin}/upload/${state.next - 1}{?name,label}` };
      state.releases.push(r);
      state.tags.add(r.tag_name);
      return send(201, r);
    }
    if (p.startsWith("/upload/")) {
      const file = { id: state.next++, name: url.searchParams.get("name"), size: body.length };
      file.url = `${url.origin}/file/${file.id}`;
      state.files.set(file.id, state.corrupt ? Buffer.concat([body, Buffer.from("x")]) : body);
      state.releases.find((r) => r.id === id).assets.push(file);
      return send(201, file);
    }
    if (p.startsWith("/file/")) return res.writeHead(200).end(state.files.get(id));
    if (req.method === "DELETE" && p.startsWith("/releases/")) {
      state.releases = state.releases.filter((r) => r.id !== id);
      return send(204);
    }
    if (req.method === "DELETE" && p.startsWith("/git/refs/tags/")) return send(state.tags.delete(p.split("/").pop()) ? 204 : 422);
    send(404, {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { state, api: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
