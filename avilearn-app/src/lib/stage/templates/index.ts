import type { TemplateId } from '../schema';
import type { TemplateDef } from './types';
import { agenda, objectives, questions, sectionDivider, titleBumper } from './structure';
import { breakSlide, courseMaterials, courseTitle, dayClose, dayOverview, facilitator, icebreaker, keyPoints, moduleOpener } from './opening';
import { annotatedImage, assertionImage, heroNumber, quoteReference, splitContrast } from './evidence';
import { causeChain, checklist, phaseOfFlight, procedureFlow, timeline } from './process';
import { cardRow, compareColumns } from './compare';
import { cycle, hierarchy, staircase } from './diagram';
import { exerciseLaunch, knowledgeCheck } from './interaction';
import { flightProfileScene, routeOpener } from './scene';
import { fishboneBuild } from './fishbone';
import { MEDICAL_CSS, MEDICAL_TEMPLATES } from './medical';
import { HOSPITALITY_CSS, HOSPITALITY_TEMPLATES } from './hospitality';

/** Extra CSS for each industry pack's domain templates, keyed by pack id. */
export const PACK_CSS: Record<string, string> = { medical: MEDICAL_CSS, hospitality: HOSPITALITY_CSS };
import { actionPlan, cardSort, dataChart, faultTree, fiveWhys, flowchart } from './tools';

/**
 * Registry of platform templates. Most are core templates for every industry;
 * domain templates belong to one industry pack (./packs/verticals.ts).
 * Analysis tools shared with the Portal read their data shapes from the
 * @avilearn/course-tools package. Its COURSE_TOOLS list names the Engine
 * template for each tool (test/stage.test.ts checks them).
 * fishbone-build, phase-of-flight and the slides in ./tools are the
 * instructor's presentation views of those tools.
 */
const ALL = [
  courseTitle,
  facilitator,
  icebreaker,
  dayOverview,
  courseMaterials,
  moduleOpener,
  routeOpener,
  flightProfileScene,
  fishboneBuild,
  fiveWhys,
  faultTree,
  flowchart,
  cardSort,
  dataChart,
  actionPlan,
  keyPoints,
  breakSlide,
  dayClose,
  titleBumper,
  sectionDivider,
  agenda,
  objectives,
  questions,
  assertionImage,
  annotatedImage,
  heroNumber,
  splitContrast,
  quoteReference,
  cardRow,
  compareColumns,
  cycle,
  hierarchy,
  staircase,
  procedureFlow,
  checklist,
  timeline,
  phaseOfFlight,
  causeChain,
  knowledgeCheck,
  exerciseLaunch,
  ...MEDICAL_TEMPLATES,
  ...HOSPITALITY_TEMPLATES,
] as TemplateDef<unknown>[];

export const TEMPLATES: ReadonlyMap<TemplateId, TemplateDef<unknown>> = new Map(ALL.map((t) => [t.id, t]));

export function getTemplate(id: TemplateId): TemplateDef<unknown> {
  const t = TEMPLATES.get(id);
  if (!t) throw new Error(`No template "${id}"`);
  return t;
}

export { stepCount } from './types';
export type { TemplateDef, RenderContext } from './types';
