/**
 * Personal and patient data checks for customer packs. It runs on every visible line and
 * every note (notes become narration). It finds text that looks like it
 * identifies a real person. A match is an error: the author replaces it with
 * "Patient A" or a range, and the clinical reviewer confirms.
 *
 * The check is a safety net, not proof. The customer still owns privacy.
 */
export interface DataRule {
  pattern: RegExp;
  why: string;
}

/** Personal data in any customer pack (guests, staff, patients). */
export const PERSONAL_DATA_RULES: DataRule[] = [
  { pattern: /\b(Mr|Mrs|Ms|Miss|Mx)\.?\s+[A-Z][a-z]+/, why: 'A personal name. Use a placeholder such as "Patient A" or "Guest A".' },
  { pattern: /[\w.+-]+@[\w-]+\.[\w.]+/, why: 'An email address. Remove it.' },
  { pattern: /\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/, why: 'A 10-digit number (record or phone number). Remove it.' },
  { pattern: /\b(?:\d{4}[ -]?){3}\d{4}\b/, why: 'A payment card number. Remove it.' },
];

export const PATIENT_DATA_RULES: DataRule[] = [
  ...PERSONAL_DATA_RULES,
  { pattern: /\b(DOB|D\.O\.B\.?|date of birth|born on)\b/i, why: 'Date of birth. Use an age or an age range.' },
  { pattern: /\b(MRN|NHS (no|number)|hospital (no|number)|record (no|number)|patient id|UR number)\b/i, why: 'Record number. Remove it.' },
  { pattern: /\b\d{1,2}[/.-]\d{1,2}[/.-](19|20)\d{2}\b/, why: 'A full calendar date can identify a person. Use "Day 1", "Day 2".' },
  { pattern: /\b(bed|room|ward)\s+\d+[A-Z]?\b.*\b(ward|hospital|unit)\b/i, why: 'Bed and ward together can identify a person. Remove one.' },
];

export type DataCheck = 'patient-data' | 'personal-data';
const RULES: Record<DataCheck, DataRule[]> = { 'patient-data': PATIENT_DATA_RULES, 'personal-data': PERSONAL_DATA_RULES };

export function dataProblems(text: string, checks: DataCheck[]): string[] {
  const t = text.trim();
  if (!t || !checks.length) return [];
  const rules = [...new Set(checks.flatMap((c) => RULES[c]))];
  return rules.filter((r) => r.pattern.test(t)).map((r) => `"${t.length > 60 ? `${t.slice(0, 57)}...` : t}": ${r.why}`);
}

export function patientDataProblems(text: string): string[] {
  return dataProblems(text, ['patient-data']);
}
