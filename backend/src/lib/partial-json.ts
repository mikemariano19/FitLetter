/**
 * NFR-1: the letter streams in while Claude writes it. Claude returns
 * structured JSON ({"letter": "...", "sourcesUsed": [...], ...}), so the
 * letter arrives as a JSON string that grows token by token. This decodes as
 * much of one string field as has arrived so far.
 *
 * Returns null until the field's opening quote has arrived. Stops before an
 * escape sequence that is still incomplete, so the result only ever grows.
 */
export function partialStringField(json: string, field: string): string | null {
  const key = json.indexOf(`"${field}"`);
  if (key < 0) return null;
  let i = key + field.length + 2;
  while (i < json.length && /\s/.test(json[i])) i++;
  if (json[i] !== ":") return null;
  i++;
  while (i < json.length && /\s/.test(json[i])) i++;
  if (json[i] !== '"') return null;
  i++;

  let out = "";
  while (i < json.length) {
    const c = json[i];
    if (c === '"') return out; // the string is complete
    if (c !== "\\") {
      out += c;
      i++;
      continue;
    }
    const next = json[i + 1];
    if (next === undefined) break;
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 6;
      continue;
    }
    const simple: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", '"': '"', "\\": "\\", "/": "/" };
    out += simple[next] ?? next;
    i += 2;
  }
  return out;
}
