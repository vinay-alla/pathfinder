// Reading streamed AI replies: server-sent events in, JSON-so-far out.

/** Yields the JSON payload of each `data:` line in a fetch response. */
export async function* sseData(res) {
  const decoder = new TextDecoder();
  let buffer = "";
  const parse = (line) => {
    const data = line.startsWith("data:") ? line.slice(5).trim() : "";
    return data && data !== "[DONE]" ? JSON.parse(data) : null;
  };
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    for (const line of lines) {
      const d = parse(line);
      if (d) yield d;
    }
  }
  const last = parse(buffer);
  if (last) yield last;
}

const END = Symbol("end of text");

/** Parses as much as possible of JSON that is still arriving. Returns undefined before the first bracket. */
export function partialJSON(text) {
  let i = text.search(/[{[]/);
  if (i < 0) return undefined;
  const space = () => {
    while (/\s/.test(text[i] ?? "")) i++;
  };
  // [value, finished]
  const string = () => {
    let raw = "";
    for (i++; i < text.length; i++) {
      if (text[i] === '"') return i++, [JSON.parse(`"${raw}"`), true];
      if (text[i] === "\\") {
        const size = text[i + 1] === "u" ? 6 : 2;
        if (i + size > text.length) break; // half an escape: wait for the rest
        raw += text.slice(i, i + size);
        i += size - 1;
      } else raw += text[i];
    }
    i = text.length;
    return [JSON.parse(`"${raw}"`), false];
  };
  const value = () => {
    space();
    const c = text[i];
    if (c === undefined) return END;
    if (c === '"') return string()[0];
    if (c === "[") {
      const out = [];
      for (i++; ; ) {
        space();
        if (text[i] === "]") return i++, out;
        if (text[i] === ",") i++;
        const v = value();
        if (v === END) return out;
        out.push(v);
      }
    }
    if (c === "{") {
      const out = {};
      for (i++; ; ) {
        space();
        if (text[i] === "}") return i++, out;
        if (text[i] === ",") i++, space();
        if (text[i] !== '"') return (i = text.length), out;
        const [key, finished] = string();
        space();
        if (!finished || text[i] !== ":") return (i = text.length), out;
        i++;
        const v = value();
        if (v === END) return out;
        out[key] = v;
      }
    }
    // Numbers and literals only count once something follows them (12 could still become 120)
    const word = /^[^\s,\]}]+/.exec(text.slice(i))?.[0];
    if (!word || i + word.length >= text.length) return (i = text.length), END;
    i += word.length;
    return JSON.parse(word);
  };
  try {
    const v = value();
    return v === END ? undefined : v;
  } catch {
    return undefined; // not JSON after all; the full reply gets the real check
  }
}
