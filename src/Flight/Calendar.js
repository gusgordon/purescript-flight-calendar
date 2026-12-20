export const validId = value => /^[A-Za-z0-9-]{8,80}$/.test(value);
export const airport = value => /^[A-Z]{3}$/.test(value);

// Refuse invalid calendar dates before Date can silently carry them to the next month.
export function utc(value) {
  const parts = /^([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2})(?:\.0+)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!parts || parts[1].startsWith("0000")) return "";
  const wall = new Date(parts[1] + "Z");
  if (!Number.isFinite(wall.getTime()) || wall.toISOString().slice(0, 19) !== parts[1]) return "";
  const iso = new Date(parts[1] + parts[2]).toISOString();
  if (iso.length !== 24 || iso.startsWith("0000")) return "";
  return iso.slice(0, 19).replace(/[:-]/g, "") + "Z";
}

// RFC 5545 sections 3.1 and 3.3.11. A continuation's space counts as a byte.
export function summary(value) {
  const clean = value.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")
    .replace(/[\\,;]/g, "\\$&");
  let output = "SUMMARY:";
  let bytes = output.length;
  for (const char of clean) {
    const n = char.codePointAt(0);
    const size = n <= 127 ? 1 : n <= 2047 ? 2 : n <= 65535 ? 3 : 4;
    if (bytes + size > 75) {
      output += "\r\n ";
      bytes = 1;
    }
    output += char;
    bytes += size;
  }
  return output;
}
