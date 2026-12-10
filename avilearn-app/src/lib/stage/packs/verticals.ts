import type { TemplateId } from '../schema';
import type { VoiceRule } from '../voice';
import type { DataCheck } from '../privacy';

/**
 * Industry packs (verticals). A pack holds tools, not content: domain
 * templates, extra voice rules and the review rule for its industry.
 *
 * Core templates (every template not listed in any pack) work in every pack.
 * A domain template works only in the pack that lists it.
 *
 * Rule (Anthony, 12 Nov 2026): Aviation Synergy writes aviation content only.
 * Other packs are frameworks; experts in that field convert their own
 * content, and a named reviewer from the customer signs it off.
 */
export interface VerticalPack {
  id: string;
  name: string;
  /** Who writes the content in courses that use this pack. */
  contentBy: 'aviation-synergy' | 'customer-expert';
  /** Domain templates that only this pack may use. */
  templates: TemplateId[];
  /** Extra banned phrases on top of the core voice rules. */
  voice: VoiceRule[];
  /**
   * Release rule for customer content. A deck in this pack must carry a
   * sign-off by a named reviewer with this role before it is released.
   */
  reviewerRole?: string;
  /** Industry terms of art that the core voice rules must not flag. */
  terms?: RegExp[];
  /** Text checks run on every visible line and every note (see ../privacy.ts). */
  dataChecks?: DataCheck[];
  /** Notice shown on every slide of a SAMPLE deck in this pack. */
  sampleNotice: string;
  /**
   * Conversion brief for the AI content developer: which source parts map to
   * which templates, and what it must never do. It shapes form only; the
   * expert's own source text stays the content.
   */
  brief: string[];
}

export const AVIATION: VerticalPack = {
  id: 'aviation',
  name: 'Aviation',
  contentBy: 'aviation-synergy',
  templates: ['phase-of-flight', 'route-opener', 'flight-profile-scene'],
  voice: [],
  sampleNotice: 'SAMPLE',
  brief: ['Aviation Synergy writes and checks the content. Follow docs/VOICE-avilearn.md.'],
};

/** No domain templates: core templates only. For test decks and new customers. */
export const GENERAL: VerticalPack = {
  id: 'general',
  name: 'General',
  contentBy: 'customer-expert',
  templates: [],
  voice: [],
  reviewerRole: 'Content reviewer',
  sampleNotice: 'SAMPLE',
  brief: ['Keep the expert source meaning. Use core templates only.'],
};

/**
 * Medical framework. Clinicians and medical educators convert their own
 * material; a named clinical reviewer from the customer signs off each deck.
 * The studio checks form (words, structure, licences, no patient data),
 * never clinical facts.
 */
export const MEDICAL: VerticalPack = {
  id: 'medical',
  name: 'Medical',
  contentBy: 'customer-expert',
  templates: ['clinical-pathway', 'sbar-handover', 'dose-check', 'anatomy-callout', 'procedure-checklist'],
  voice: [
    { pattern: /\b(guarantee[sd]?|100% safe|risk[- ]free|always safe|never fails|miracle|cure[sd]? all)\b/i, why: 'Absolute clinical claim. State what the source says, with its limits.' },
    { pattern: /\b(the patient|patients) (will|always) (recover|improve)\b/i, why: 'Outcome promise. Clinical outcomes are not certain.' },
  ],
  reviewerRole: 'Clinical reviewer',
  dataChecks: ['patient-data'],
  sampleNotice: 'SAMPLE: not clinical guidance',
  brief: [
    'Content comes only from the expert source. Never add, change or round a drug name, dose, route, unit, threshold or step.',
    'If a source value is unclear, keep it as written and flag it for the clinical reviewer. Do not guess.',
    'Use "Patient A", "Patient B" in cases. No real names, dates of birth, record numbers, addresses or images that show a patient.',
    'Map: care pathways and algorithms -> clinical-pathway; handover examples -> sbar-handover; worked calculations -> dose-check; labelled anatomy or equipment images -> anatomy-callout; before / during / after checks -> procedure-checklist.',
    'Every image needs a credit and a licence the customer holds. Anatomy images come from the customer or a licensed library.',
    'Each module ends with Key Points. The clinical reviewer, not the studio, owns accuracy.',
  ],
};

/**
 * Hospitality: hotel teams convert their own service standards. Aviation
 * Synergy writes no hospitality content; the training manager signs off.
 */
export const HOSPITALITY: VerticalPack = {
  id: 'hospitality',
  name: 'Hospitality',
  contentBy: 'customer-expert',
  templates: ['guest-journey', 'service-recovery', 'service-dialogue', 'role-play-brief'],
  voice: [
    { pattern: /\b(world[- ]class|best[- ]in[- ]class|unforgettable|luxurious|exceptional experience|wow (the|every) guest)\b/i, why: 'Marketing claim. Training states the standard and the behaviour, not the brochure.' },
    { pattern: /\b(always|never) (complain|wrong)\b|\bthe guest is always right\b/i, why: 'Absolute rule. Use the standard from the source.' },
  ],
  terms: [/\bguest journey\b/i],
  reviewerRole: 'Training manager',
  dataChecks: ['personal-data'],
  sampleNotice: 'SAMPLE',
  brief: [
    "Content comes only from the hotel's own standards. Never invent a policy, price, time, refund rule or brand promise.",
    'If a source value is unclear, keep it as written and flag it for the training manager.',
    'Use "Guest A", "Guest B" and role names in examples. No real guest names, room numbers with names, emails, phone or card numbers.',
    'Map: guest journeys -> guest-journey; recovery or complaint steps -> service-recovery; model scripts -> service-dialogue; role-plays -> role-play-brief; room or shift inspections -> checklist.',
    'Every photo needs a credit and a licence the customer holds. Photos of staff or guests need their consent.',
    'Each module ends with Key Points. The training manager, not the studio, owns accuracy.',
  ],
};

export const VERTICAL_PACKS: ReadonlyMap<string, VerticalPack> = new Map([AVIATION, GENERAL, MEDICAL, HOSPITALITY].map((p) => [p.id, p]));
export const DEFAULT_VERTICAL = AVIATION.id;

export function getVertical(id: string): VerticalPack | undefined {
  return VERTICAL_PACKS.get(id);
}

/** The pack that owns a domain template, or undefined for a core template. */
export function ownerOf(templateId: TemplateId): VerticalPack | undefined {
  for (const p of VERTICAL_PACKS.values()) if (p.templates.includes(templateId)) return p;
  return undefined;
}

/** True when a deck in this vertical may use the template. */
export function templateAllowed(vertical: VerticalPack, templateId: TemplateId): boolean {
  const owner = ownerOf(templateId);
  return !owner || owner.id === vertical.id;
}
