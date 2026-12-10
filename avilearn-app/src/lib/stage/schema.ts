import { z } from 'zod';
import { STAGE } from './tokens';
import { countWords } from './html';

/**
 * The JSON slide spec. Claude writes this; code renders it.
 * Per-template `data` schemas live with each template in ./templates.
 */

export const TEMPLATE_IDS = [
  // course opening
  'course-title',
  'facilitator',
  'icebreaker',
  'day-overview',
  'course-materials',
  // module start and end
  'module-opener',
  'route-opener',
  'key-points',
  'break',
  'day-close',
  // structure
  'title-bumper',
  'section-divider',
  'agenda',
  'objectives',
  'questions',
  // evidence
  'assertion-image',
  'annotated-image',
  'hero-number',
  'split-contrast',
  'quote-reference',
  'card-row',
  'compare-columns',
  'cycle',
  'hierarchy',
  'staircase',
  // process
  'procedure-flow',
  'checklist',
  'timeline',
  'phase-of-flight',
  'flight-profile-scene',
  'fishbone-build',
  'cause-chain',
  // course tools (shared with the Portal through @avilearn/course-tools)
  'five-whys',
  'fault-tree',
  'flowchart',
  'card-sort',
  'data-chart',
  'action-plan',
  // interaction
  'knowledge-check',
  'exercise-launch',
  // medical pack
  'clinical-pathway',
  'sbar-handover',
  'dose-check',
  'anatomy-callout',
  'procedure-checklist',
  // hospitality pack
  'guest-journey',
  'service-recovery',
  'service-dialogue',
  'role-play-brief',
] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

const maxWords = (n: number, what: string) =>
  z.string().trim().min(1).refine((v) => countWords(v) <= n, { message: `${what} must be ${n} words or fewer` });

export const AssetSchema = z.object({
  id: z.string().min(1),
  /** Supabase Storage URL (or a /public path). data: URIs are allowed only for samples and tests. */
  url: z.string().min(1),
  /** Optional version for the dark theme, e.g. a 3D render with light lines. */
  urlDark: z.string().min(1).optional(),
  /** photo: fills its frame (crop). drawing: shown whole (renders, diagrams, logos). model: a glTF 3D model for motion scenes. */
  kind: z.enum(['photo', 'drawing', 'model']).default('drawing'),
  /** Source or licence line shown with the image, e.g. "Kestrel Pacific is fictional. AI image." */
  credit: z.string().max(90).optional(),
  alt: z.string().min(1, 'Every image needs alt text'),
  /** Dark line drawing on a clear background. It is inverted in the dark theme so it stays visible. */
  lineArt: z.boolean().optional(),
});

export const SourceRefSchema = z.object({
  file: z.string().min(1),
  slide: z.number().int().positive().optional(),
  page: z.number().int().positive().optional(),
});

/**
 * Two kinds of notes per step.
 *  - speakerNotes: the content. Always read in the automated narration (video).
 *  - facilitatorNotes: room instructions for a live session ("refer to your
 *    workbook", "you have 40 minutes"). Shown to the presenter. Left out of the
 *    narration unless the export asks for them (--facilitator).
 * A step needs at least one of the two.
 */
export const StepSchema = z
  .object({
    speakerNotes: z.string().trim().min(1).optional(),
    facilitatorNotes: z.string().trim().min(1).optional(),
    lowerThird: z.string().optional(),
  })
  .refine((st) => st.speakerNotes || st.facilitatorNotes, 'Every step needs speaker notes or facilitator lines');

export const SlideSpecSchema = z.object({
  id: z.string().min(1),
  templateId: z.enum(TEMPLATE_IDS),
  eyebrow: maxWords(4, 'Eyebrow').optional(),
  assertion: maxWords(STAGE.words.headline, 'Assertion headline').optional(),
  /** One line under the headline (scenario, setting). Counts toward the word limit. */
  subhead: maxWords(12, 'Subhead').optional(),
  /**
   * The reviewer approved more words than the slide limit, to keep the source
   * meaning (guided build). State why. The word-limit error becomes a warning.
   */
  wordsApproved: z.string().min(3).max(160).optional(),
  data: z.unknown(),
  steps: z.array(StepSchema).min(1).max(8),
  /** Name bar at the bottom: shows for 5 s when the slide opens (facilitator, guest speaker). */
  lowerThird: z.object({ name: maxWords(4, 'Lower third name'), role: maxWords(6, 'Lower third role').optional() }).optional(),
  sourceRefs: z.array(SourceRefSchema).default([]),
  /**
   * Where the slide plays. live: classroom only (workshops, breaks, room logistics).
   * self-study: the self-study player only (e.g. a scored check that replaces a group task).
   * both (default): everywhere.
   */
  delivery: z.enum(['both', 'live', 'self-study']).default('both'),
});

export const ReviewSchema = z.object({
  /** Organisation that owns the content and its accuracy. */
  owner: z.string().trim().min(2),
  /** The named person who checked the content. */
  reviewer: z.object({ name: z.string().trim().min(3), role: z.string().trim().min(2) }),
  /** ISO date of the sign-off. Leave out until the reviewer signs. */
  signedOffAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Use an ISO date, e.g. 2027-03-01').optional(),
  /** Spec hash or version the reviewer saw. */
  version: z.string().max(80).optional(),
});

export const SlideDeckSpecSchema = z.object({
  specVersion: z.literal('stage/1'),
  programme: z.string().min(1),
  course: z.string().min(1),
  module: z.object({ code: z.string().min(1), title: z.string().min(1) }),
  lesson: z.object({ title: z.string().min(1), objectives: z.array(z.string()).default([]) }),
  /** Theme pack id (brand): see ./packs/themes.ts. */
  theme: z.string().min(1).default('nav-chart'),
  /** Industry pack id: see ./packs/verticals.ts. */
  vertical: z.string().min(1).default('aviation'),
  tone: z.enum(['standard', 'sober']).default('standard'),
  /** Light or dark at start. Defaults to the theme pack's mode. */
  defaultTheme: z.enum(['light', 'dark']).optional(),
  assets: z.array(AssetSchema).default([]),
  /**
   * SAMPLE test deck: dummy text only. Every slide shows the pack's sample
   * notice, and the deck can never be released.
   */
  sample: z.boolean().default(false),
  /**
   * Content owner and sign-off. Required before release in packs whose content
   * comes from the customer's experts (see VerticalPack.reviewerRole).
   */
  review: ReviewSchema.optional(),
  slides: z.array(SlideSpecSchema).min(1),
});

export type SlideSpec = z.infer<typeof SlideSpecSchema>;
export type SlideDeckSpec = z.infer<typeof SlideDeckSpecSchema>;
export type SlideDeckSpecInput = z.input<typeof SlideDeckSpecSchema>;
export type StageAsset = z.infer<typeof AssetSchema>;

/** Short label: 1 to 4 words (spec section 5). */
export const label = (n: number = STAGE.words.label) => maxWords(n, 'Label');
