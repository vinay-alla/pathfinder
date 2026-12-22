// Lets a route answer either as plain JSON or, when the browser asks for text/event-stream, as a
// live stream. The handler stays the same: it passes `req.ai("field", ...)` to generateJSON and
// finishes with res.json(). Streamed requests then get:
//   partial  the named fields as they are being written (never scores)
//   done     exactly what the JSON response would have been
//   error    { error }
// Closing the connection (the Stop button) cancels the AI call before anything is saved.
export function streamable(req, res, next) {
  if (!req.get("accept")?.includes("text/event-stream")) {
    req.ai = () => ({});
    return next();
  }
  const cancel = new AbortController();
  let beat;
  let last = 0;
  res.on("close", () => {
    clearInterval(beat);
    if (!res.writableEnded) cancel.abort();
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const open = () => {
    if (res.headersSent) return;
    // no-transform also keeps the compression middleware from holding text back
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
    beat = setInterval(() => res.write(": waiting\n\n"), 15_000);
  };
  req.ai = (...fields) => ({
    signal: cancel.signal,
    onPartial: (reply) => {
      const now = Date.now();
      if (reply && now - last < 40) return; // about as fast as a screen can show it
      last = now;
      open();
      send("partial", Object.fromEntries(fields.filter((f) => reply?.[f] !== undefined).map((f) => [f, reply[f]])));
    },
  });
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.destroyed) return res;
    if (res.statusCode >= 400 && !res.headersSent) return json(body);
    const failed = res.statusCode >= 400;
    open();
    send(failed ? "error" : "done", body);
    return res.end();
  };
  next();
}
