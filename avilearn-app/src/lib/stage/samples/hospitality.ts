import type { SlideDeckSpecInput } from '../schema';

/**
 * SAMPLE test deck for the Hospitality framework. Dummy text only: it proves
 * the hospitality templates, the SAMPLE notice and the release rule.
 * Aviation Synergy writes no hospitality content (decision, 12 Nov 2026);
 * hotel teams convert their own standards with this framework.
 */
const n = (...notes: string[]) => notes.map((speakerNotes) => ({ speakerNotes: `SAMPLE. ${speakerNotes}` }));

export const HOSPITALITY_SAMPLE: SlideDeckSpecInput = {
  specVersion: 'stage/1',
  programme: 'studio-sample-hospitality',
  course: 'Hospitality Framework Test (SAMPLE)',
  module: { code: 'SAMPLE HOS', title: 'Template Test' },
  lesson: { title: 'Template Test', objectives: ['Show each hospitality template'] },
  theme: 'studio-neutral',
  vertical: 'hospitality',
  sample: true,
  review: { owner: 'Sample Hotel (fictional)', reviewer: { name: 'Sample Reviewer', role: 'Training manager' } },
  slides: [
    {
      id: 'title', templateId: 'course-title',
      data: { title: 'Hospitality Framework Test', subtitle: 'SAMPLE deck: dummy text from no real hotel', dates: 'Test only' },
      steps: n('Framework test. Every slide shows the SAMPLE notice in the footer.'),
    },
    {
      id: 'm1', templateId: 'module-opener',
      data: { number: '1', title: 'Template Test', objectives: ['Show a guest journey', 'Show recovery steps', 'Show a model exchange'] },
      steps: n('Module opener. The hotel writes the real objectives.'),
    },
    {
      id: 'journey', templateId: 'guest-journey', eyebrow: 'Guest Journey', assertion: 'Sample Guest Journey With Two Key Moments',
      data: {
        stages: [
          { stage: 'Stage one', touch: 'From source' },
          { stage: 'Stage two', touch: 'From source', moment: true },
          { stage: 'Stage three', touch: 'From source' },
          { stage: 'Stage four', touch: 'From source', moment: true },
        ],
      },
      steps: n('Stage one.', 'Stage two, a moment that matters.', 'Stage three.', 'Stage four, a moment that matters.', 'Full journey.'),
    },
    {
      id: 'recovery', templateId: 'service-recovery', eyebrow: 'Service Recovery', assertion: 'Sample Recovery in Four Steps',
      data: {
        steps: [
          { name: 'Step one', say: 'Example line from source' },
          { name: 'Step two', say: 'Example line from source' },
          { name: 'Step three' },
          { name: 'Step four' },
        ],
      },
      steps: n('Step one.', 'Step two.', 'Step three.', 'Step four.', 'All steps.'),
    },
    {
      id: 'dialogue', templateId: 'service-dialogue', eyebrow: 'Model Exchange', assertion: 'Sample Exchange at the Desk',
      data: {
        lines: [
          { who: 'guest', text: 'Guest A line from source' },
          { who: 'staff', text: 'Staff reply from source' },
          { who: 'guest', text: 'Guest A follow-up' },
          { who: 'staff', text: 'Staff close from source' },
        ],
      },
      steps: n('Guest line.', 'Staff reply.', 'Guest follow-up.', 'Staff close.'),
    },
    {
      id: 'roleplay', templateId: 'role-play-brief', eyebrow: 'Role-Play', assertion: 'Sample Role-Play Brief',
      data: {
        scene: 'Scene from the source in one line',
        roles: [{ role: 'Guest A', goal: 'Goal from source' }, { role: 'Staff', goal: 'Goal from source' }],
        watch: ['First behaviour', 'Second behaviour'],
      },
      steps: n('Scene.', 'Roles and goals.', 'What observers watch for.'),
    },
    {
      id: 'inspect', templateId: 'checklist', eyebrow: 'Room Inspection', assertion: 'Sample Room Checks',
      data: { items: ['Check one from source', 'Check two from source', 'Check three from source', 'Check four from source'] },
      steps: n('Check one.', 'Check two.', 'Check three.', 'Check four.', 'All checks.'),
    },
    {
      id: 'kc', templateId: 'knowledge-check',
      data: { question: 'SAMPLE: which option matches the standard?', options: ['Option A', 'Option B', 'Option C'], answerIndex: 0 },
      steps: n('Question.', 'The answer comes from the hotel standard and the training manager.'),
    },
    {
      id: 'kp', templateId: 'key-points', assertion: 'Module 1 — Key Points',
      data: { lead: 'SAMPLE key points', points: [{ title: 'Point One', detail: 'From the source' }, { title: 'Point Two', detail: 'From the source' }, { title: 'Point Three' }] },
      steps: n('Point one.', 'Point two.', 'Point three.', 'Close.'),
    },
  ],
};
