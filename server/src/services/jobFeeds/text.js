// Turning what job sites send into plain, safe values.
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", bull: "•", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", euro: "€", pound: "£" };
const decode = (s) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    if (name) return ENTITIES[name] ?? all;
    const code = parseInt(dec || hex, dec ? 10 : 16);
    return code > 31 && code < 0x110000 ? String.fromCodePoint(code) : " ";
  });

export const plain = (html) =>
  decode(String(html || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, "") // soft hyphens and other invisible characters
    .replace(/\s+/g, " ")
    .trim();

export const line = (v, max) => plain(typeof v === "string" ? v : "").slice(0, max);

/** Only links to the site itself, over HTTPS. Anything else drops the listing. */
export function linkTo(host, url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === host || u.hostname.endsWith(`.${host}`)) ? u.href : null;
  } catch {
    return null;
  }
}

const GERMAN = /\b(und|der|die|das|mit|für|wir|du|ihr|oder|bei|von|eine?|auf|zu|sind|deine?|unser)\b/gi;
const ENGLISH = /\b(and|the|with|for|we|you|your|or|at|of|an?|on|to|are|our|is)\b/gi;
export const languageOf = (text) => ((text.match(GERMAN) || []).length > (text.match(ENGLISH) || []).length ? "de" : "en");

export function jobType(words) {
  const s = [].concat(words).join(" ").toLowerCase().replace(/_/g, " ");
  if (/intern(ship)?\b|praktik/.test(s)) return "Internship";
  if (/part[- ]?time|teilzeit|werkstudent|working student/.test(s)) return "Part-time";
  if (/full[- ]?time|vollzeit|unbefristet|permanent/.test(s)) return "Full-time";
  if (/contract|freelance/.test(s)) return "Contract";
  return "";
}

const CURRENCY = { $: "USD", "€": "EUR", "£": "GBP", "₹": "INR" };
/** "$57K - $67K" → { min: 57000, max: 67000, ... }. Null unless both ends are clearly given. */
export function salaryRange(text) {
  const m = /([$€£₹])\s*([\d.,]+)\s*(k)?\s*(?:-|–|—|to)\s*[$€£₹]?\s*([\d.,]+)\s*(k)?/i.exec(text || "");
  if (!m) return null;
  const num = (s, k) => Number(s.replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".")) * (k ? 1000 : 1);
  const max = num(m[4], m[5]);
  let min = num(m[2], m[3]);
  if (!m[3] && m[5] && min < 1000) min *= 1000; // "$35 - 45k"
  if (!(min > 0 && max >= min)) return null;
  const period = /hour|\/\s*h\b|hr\b/i.test(text) ? "hour" : /month|\bmo\b/i.test(text) ? "month" : max >= 10_000 ? "year" : null;
  return period && { min, max, currency: CURRENCY[m[1]], period };
}
