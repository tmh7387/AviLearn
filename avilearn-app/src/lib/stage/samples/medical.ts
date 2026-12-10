import type { SlideDeckSpecInput } from '../schema';

/**
 * SAMPLE test deck for the Medical framework. Dummy text only: it proves the
 * medical templates, the SAMPLE notice and the release rule. It is NOT
 * clinical guidance. Aviation Synergy writes no medical content (decision,
 * 12 Nov 2026); clinicians convert their own material with this framework.
 */
const n = (...notes: string[]) => notes.map((speakerNotes) => ({ speakerNotes: `SAMPLE. ${speakerNotes}` }));

/** Plain line drawing of a generic device, made for this test deck. */
const DEVICE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" fill="none" stroke="#1a1a1a" stroke-width="4">
<rect x="60" y="40" width="280" height="220" rx="18"/><rect x="90" y="70" width="220" height="90" rx="6"/>
<circle cx="120" cy="210" r="20"/><circle cx="200" cy="210" r="20"/><circle cx="280" cy="210" r="20"/>
<path d="M340 120h40v60"/><path d="M20 150h40"/></svg>`;

export const MEDICAL_SAMPLE: SlideDeckSpecInput = {
  specVersion: 'stage/1',
  programme: 'studio-sample-medical',
  course: 'Medical Framework Test (SAMPLE)',
  module: { code: 'SAMPLE MED', title: 'Template Test' },
  lesson: { title: 'Template Test', objectives: ['Show each medical template'] },
  theme: 'studio-neutral',
  vertical: 'medical',
  sample: true,
  review: { owner: 'Sample Hospital (fictional)', reviewer: { name: 'Sample Reviewer', role: 'Clinical reviewer' } },
  assets: [
    {
      id: 'device',
      url: `data:image/svg+xml;utf8,${encodeURIComponent(DEVICE_SVG)}`,
      kind: 'drawing',
      alt: 'Line drawing of a generic device with a screen, three buttons and two ports',
      credit: 'SAMPLE drawing made for this test deck.',
    },
  ],
  slides: [
    {
      id: 'title', templateId: 'course-title',
      data: { title: 'Medical Framework Test', subtitle: 'SAMPLE deck: dummy text, not clinical guidance', dates: 'Test only' },
      steps: n('Framework test. Every slide shows the SAMPLE notice in the footer.'),
    },
    {
      id: 'm1', templateId: 'module-opener',
      data: { number: '1', title: 'Template Test', objectives: ['Show a pathway with a decision', 'Show a handover in four parts', 'Show a worked calculation'] },
      steps: n('Module opener. The clinician writes the real objectives.'),
    },
    {
      id: 'path', templateId: 'clinical-pathway', eyebrow: 'Clinical Pathway', assertion: 'Sample Pathway With One Decision',
      data: {
        nodes: [
          { text: 'Source step one' },
          { text: 'Source check', kind: 'decision', no: 'Source branch' },
          { text: 'Source step three' },
          { text: 'Source end point', kind: 'end' },
        ],
      },
      steps: n('First step.', 'Decision. Yes goes on; no goes to the branch.', 'Third step.', 'End point.', 'Full pathway.'),
    },
    {
      id: 'sbar', templateId: 'sbar-handover', eyebrow: 'Handover', assertion: 'Sample Handover in Four Parts',
      data: {
        patient: 'Patient A',
        situation: 'Situation from the source',
        background: 'Background from the source',
        assessment: 'Assessment from the source',
        recommendation: 'Recommendation from the source',
      },
      steps: n('Situation.', 'Background.', 'Assessment.', 'Recommendation.', 'Full handover.'),
    },
    {
      id: 'dose', templateId: 'dose-check', eyebrow: 'Worked Calculation', assertion: 'Sample Calculation, Copied From Source',
      data: {
        ordered: { value: 'Amount X' },
        available: { value: 'Strength Y in Z' },
        method: 'Method in words, exactly as the source',
        result: { value: 'Result R' },
        check: 'Check from source, e.g. second person',
      },
      steps: n('Ordered and available amounts.', 'Method.', 'Result.', 'The check the source requires.'),
    },
    {
      id: 'anat', templateId: 'anatomy-callout', eyebrow: 'Labelled Image', assertion: 'Sample Labels on a Licensed Image',
      data: {
        image: 'device',
        callouts: [
          { x: 50, y: 38, label: 'Screen' },
          { x: 30, y: 70, label: 'Button one' },
          { x: 50, y: 70, label: 'Button two' },
          { x: 95, y: 60, label: 'Outlet port' },
        ],
      },
      steps: n('Label one.', 'Label two.', 'Label three.', 'Label four.', 'All labels.'),
    },
    {
      id: 'pc', templateId: 'procedure-checklist', eyebrow: 'Procedure', assertion: 'Sample Checks Before, During and After',
      data: {
        phases: [
          { name: 'Before', items: ['Check one from source', 'Check two from source'] },
          { name: 'During', items: ['Check three from source'] },
          { name: 'After', items: ['Check four from source', 'Check five from source'] },
        ],
      },
      steps: n('Before.', 'During.', 'After.', 'All phases.'),
    },
    {
      id: 'kc', templateId: 'knowledge-check',
      data: { question: 'SAMPLE: which option matches the source?', options: ['Option A', 'Option B', 'Option C'], answerIndex: 1 },
      steps: n('Question.', 'The answer comes from the source and the clinical reviewer.'),
    },
    {
      id: 'kp', templateId: 'key-points', assertion: 'Module 1 — Key Points',
      data: { lead: 'SAMPLE key points', points: [{ title: 'Point One', detail: 'From the source' }, { title: 'Point Two', detail: 'From the source' }, { title: 'Point Three' }] },
      steps: n('Point one.', 'Point two.', 'Point three.', 'Close.'),
    },
  ],
};
