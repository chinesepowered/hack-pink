/**
 * Deterministic first pass of personal-info removal (defense in depth before the AI pass).
 * Intersections ("16th & Mission") are public places and kept; house numbers, units, plates,
 * phone numbers and emails are removed.
 */
const RULES: { kind: string; re: RegExp; replace: string }[] = [
  { kind: 'email', re: /[\w.+-]+@[\w-]+\.[\w.-]+/g, replace: '[email]' },
  { kind: 'phone number', re: /(?:\+?1[-.\s]?)?\(?\b\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, replace: '[phone]' },
  {
    kind: 'street address',
    re: /\b\d{1,5}[A-Z]?\s+(?:[A-Z0-9][\w'.-]*\s){0,3}(?:St|Street|Ave|Avenue|Blvd|Boulevard|Rd|Road|Dr|Drive|Ln|Lane|Way|Ct|Court|Pl|Place|Ter|Terrace|Alley|Aly|Hwy|Highway)\b\.?/gi,
    replace: '[address]',
  },
  { kind: 'unit number', re: /\b(?:apt|apartment|unit|suite|ste)\.?\s*#?\s*\w{1,5}\b|#\s?\d{1,4}[A-Z]?\b/gi, replace: '[unit]' },
  { kind: 'license plate', re: /\b(?:plates?|license|lic\.?)\s*(?:#|no\.?|number)?\s*:?\s*[A-Z0-9]{2,3}[-\s]?[A-Z0-9]{3,5}\b/gi, replace: '[plate]' },
  { kind: 'license plate', re: /\b\d[A-Z]{3}\d{3}\b/g, replace: '[plate]' },
];

export function scrubRegex(text: string) {
  let out = text;
  const removed = new Set<string>();
  for (const r of RULES) {
    out = out.replace(r.re, () => {
      removed.add(r.kind);
      return r.replace;
    });
  }
  return { text: out.replace(/\s{2,}/g, ' ').trim(), removed: [...removed] };
}
