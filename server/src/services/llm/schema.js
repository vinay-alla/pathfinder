// Response contracts for AI JSON. Every prompt ships an offline sample response; its shape
// *is* the schema, so the sample and the contract can never drift apart.
//
// Rules (deliberately forgiving where LLMs are sloppy, strict where the UI would break):
// - every key present in the sample is required, except keys whose sample value is null or []
// - types must match; numeric strings are coerced to numbers and numbers to strings
// - array items are checked against the sample's first item (an empty sample array = any items)
// - extra keys are allowed and kept

const kind = (v) => (v === null || v === undefined ? "null" : Array.isArray(v) ? "array" : typeof v);

export function schemaFrom(sample) {
  const t = kind(sample);
  if (t === "array") return { type: "array", items: sample.length ? schemaFrom(sample[0]) : null };
  if (t === "object") {
    const keys = {};
    for (const [k, v] of Object.entries(sample)) if (!k.startsWith("_")) keys[k] = { ...schemaFrom(v), optional: v === null || (Array.isArray(v) && v.length === 0) };
    return { type: "object", keys };
  }
  return { type: t };
}

/** Validates (and lightly coerces) value in place. Returns { ok, value, errors }. */
export function validate(value, schema, path = "$", errors = []) {
  const fail = (msg) => (errors.length < 12 && errors.push(`${path}: ${msg}`), value);
  if (!schema || schema.type === "null") return { ok: true, value, errors };
  const t = kind(value);
  let out = value;

  if (schema.type === "number") {
    if (t === "string" && value.trim() !== "" && Number.isFinite(Number(value))) out = Number(value);
    else if (t !== "number" || !Number.isFinite(value)) fail(`expected number, got ${t}`);
  } else if (schema.type === "string") {
    if (t === "number" || t === "boolean") out = String(value);
    else if (t !== "string") fail(`expected string, got ${t}`);
  } else if (schema.type === "boolean") {
    if (value === "true" || value === "false") out = value === "true";
    else if (t !== "boolean") fail(`expected boolean, got ${t}`);
  } else if (schema.type === "array") {
    if (t !== "array") fail(`expected array, got ${t}`);
    else if (schema.items) out = value.map((item, i) => validate(item, schema.items, `${path}[${i}]`, errors).value);
  } else if (schema.type === "object") {
    if (t !== "object") fail(`expected object, got ${t}`);
    else {
      out = { ...value };
      for (const [k, s] of Object.entries(schema.keys)) {
        if (out[k] === undefined || out[k] === null) {
          if (!s.optional) fail(`missing "${k}"`);
          continue;
        }
        out[k] = validate(out[k], s, `${path}.${k}`, errors).value;
      }
    }
  }
  return { ok: errors.length === 0, value: out, errors };
}
