import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast } from '../src/lib/stage/tokens';
import { NAV_CHART, THEME_PACKS, ownerOf } from '../src/lib/stage/packs';
import { compileDeck, auditColors } from '../src/lib/stage/compiler';
import { TEMPLATES, stepCount } from '../src/lib/stage/templates';
import { SAMPLE_DECKS } from '../src/lib/stage/samples';
import type { SlideDeckSpecInput } from '../src/lib/stage/schema';
import { MotionLog, fitStagger, motionPlan } from '../src/lib/stage/motion';

test('text tokens meet WCAG AA (4.5:1) on the canvas in both modes of every theme pack', () => {
  for (const pack of THEME_PACKS.values()) {
    for (const name of ['light', 'dark'] as const) {
      const t = pack.modes[name];
      for (const key of ['ink', 'inkMuted', 'accent'] as const) {
        const ratio = contrast(t[key], t.bg);
        assert.ok(ratio >= 4.5, `${pack.id}.${name}.${key} is ${ratio.toFixed(2)}:1`);
      }
    }
  }
});

test('every sample deck compiles with no QA errors', () => {
  for (const [key, spec] of Object.entries(SAMPLE_DECKS)) {
    const out = compileDeck(spec);
    const errors = out.issues.filter((i) => i.level === 'error');
    assert.deepEqual(errors, [], `${key}: ${errors.map((e) => e.message).join('; ')}`);
    assert.ok(out.html.startsWith('<!doctype html>'));
  }
});

test('core templates are used by at least 2 sample courses, industry templates by 1', () => {
  const used = new Map<string, Set<string>>();
  for (const spec of Object.values(SAMPLE_DECKS)) {
    for (const s of spec.slides) {
      if (!used.has(s.templateId)) used.set(s.templateId, new Set());
      used.get(s.templateId)!.add(spec.course);
    }
  }
  for (const id of TEMPLATES.keys()) {
    const need = ownerOf(id) ? 1 : 2;
    assert.ok((used.get(id)?.size ?? 0) >= need, `${id} is used by fewer than ${need} course(s)`);
  }
});

const base = (slide: unknown): SlideDeckSpecInput => ({
  specVersion: 'stage/1',
  programme: 'test',
  course: 'Test course',
  module: { code: 'T 01', title: 'Test' },
  lesson: { title: 'Test' },
  slides: [slide as SlideDeckSpecInput['slides'][number]],
});

test('a headline over 12 words is rejected', () => {
  const out = compileDeck(base({
    id: 'a', templateId: 'hero-number',
    assertion: 'one two three four five six seven eight nine ten eleven twelve thirteen',
    data: { value: '4', label: 'Things' }, steps: [{ speakerNotes: 'x' }],
  }));
  assert.ok(out.issues.some((i) => i.level === 'error' && i.code === 'schema'));
});

test('a slide over the 30-word hard limit fails; over 20 only warns', () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => `Item ${i} has four`);
  const mk = (n: number) => compileDeck(base({
    id: 'c', templateId: 'checklist', assertion: 'This headline adds seven more words here',
    data: { items: items(n) }, steps: Array.from({ length: n + 1 }, () => ({ speakerNotes: 'x' })),
  }));
  assert.ok(mk(6).issues.some((i) => i.level === 'error' && i.code === 'words'));
  const five = mk(5).issues.filter((i) => i.code === 'words');
  assert.ok(five.every((i) => i.level === 'warn') && five.length === 1);
});

test('step count must match the template build plan', () => {
  const out = compileDeck(base({
    id: 'p', templateId: 'procedure-flow', assertion: 'Do it in order',
    data: { steps: ['One', 'Two', 'Three'] }, steps: [{ speakerNotes: 'only one' }],
  }));
  assert.ok(out.issues.some((i) => i.code === 'steps'));
  assert.equal(stepCount(TEMPLATES.get('procedure-flow')!, { steps: ['a', 'b', 'c'] }), 4);
});

test('content templates need an assertion headline', () => {
  const out = compileDeck(base({ id: 'h', templateId: 'hero-number', data: { value: '8', label: 'Disciplines' }, steps: [{ speakerNotes: 'x' }] }));
  assert.ok(out.issues.some((i) => i.code === 'assertion'));
});

test('colour audit flags literals that are not tokens', () => {
  assert.equal(auditColors('<div style="color:#ef4444"></div>', NAV_CHART).length, 1);
  assert.equal(auditColors(`<div style="color:${NAV_CHART.modes.light.ink}"></div>`, NAV_CHART).length, 0);
});

test('every step needs speaker notes', () => {
  const out = compileDeck(base({ id: 'q', templateId: 'questions', data: {}, steps: [{ speakerNotes: '' }] }));
  assert.ok(out.issues.some((i) => i.code === 'schema'));
});

test('the voice check rejects stock AI phrases', () => {
  for (const assertion of ['Five Parts, One Risk Cycle', 'Three Things to Take Back', 'By the end you can run one risk cycle']) {
    const out = compileDeck(base({ id: 'v', templateId: 'hero-number', assertion, data: { value: '4', label: 'Things' }, steps: [{ speakerNotes: 'x' }] }));
    assert.ok(out.issues.some((i) => i.code === 'voice'), assertion);
  }
  const ok = compileDeck(base({ id: 'v', templateId: 'hero-number', assertion: 'Which ISM Edition Governs You', data: { value: '19', label: 'Edition from 2027' }, steps: [{ speakerNotes: 'x' }] }));
  assert.ok(!ok.issues.some((i) => i.code === 'voice'));
});

test('a domain template is rejected outside its industry pack', () => {
  const slide = { id: 't', templateId: 'phase-of-flight', assertion: 'Threats Arise in Every Phase', data: { phases: ['One', 'Two', 'Three', 'Four', 'Five'].map((value) => ({ value })) }, steps: [1, 2, 3, 4, 5, 6].map(() => ({ speakerNotes: 'x' })) };
  const general = compileDeck({ ...base(slide), theme: 'studio-neutral', vertical: 'general' });
  assert.ok(general.issues.some((i) => i.code === 'pack'));
  const aviation = compileDeck({ ...base(slide), vertical: 'aviation' });
  assert.ok(!aviation.issues.some((i) => i.code === 'pack'));
});

test('an unknown theme pack is a QA error', () => {
  const out = compileDeck({ ...base({ id: 'q', templateId: 'questions', data: {}, steps: [{ speakerNotes: 'x' }] }), theme: 'no-such-pack' });
  assert.ok(out.issues.some((i) => i.code === 'pack'));
  assert.equal(out.html, '');
});

test('the theme pack sets brand text, fonts and colours', () => {
  const slide = { id: 'c', templateId: 'course-title', data: { title: 'Giving Useful Feedback' }, steps: [{ speakerNotes: 'x' }] };
  const nav = compileDeck(base(slide));
  assert.ok(nav.html.includes('Aviation Synergy') && nav.html.includes('Barlow'));
  const neutral = compileDeck({ ...base(slide), theme: 'studio-neutral', vertical: 'general' });
  assert.ok(neutral.html.includes('Sample Organisation') && neutral.html.includes('Inter'));
  assert.ok(!neutral.html.includes('Aviation Synergy') && !neutral.html.includes('AviLearn'));
});

test('motion: stagger stays inside the 1200 ms rule', () => {
  assert.equal(fitStagger(1, 600), 120);
  assert.equal(fitStagger(4, 600), 120);
  assert.equal(fitStagger(7, 600), 100);
  const log = new MotionLog();
  log.m(1, 'draw');
  const [p] = motionPlan(1, [3], log);
  assert.ok(p.total <= 1200, `total ${p.total}`);
});

test('motion: templates carry their verbs and sequences', () => {
  const hero = compileDeck(base({ id: 'h', templateId: 'hero-number', assertion: 'Edition 19 Applies From 2027', data: { value: '19', label: 'Edition' }, steps: [{ speakerNotes: 'x' }] }));
  assert.ok(hero.html.includes('data-m="count"'));
  const title = compileDeck(base({ id: 'c', templateId: 'course-title', data: { title: 'Test' }, steps: [{ speakerNotes: 'x' }] }));
  assert.ok(title.html.includes('data-seq="intro"'));
  const l3 = compileDeck(base({ id: 'q', templateId: 'questions', lowerThird: { name: 'Sam Sample', role: 'Trainer' }, data: {}, steps: [{ speakerNotes: 'x' }] }));
  assert.ok(l3.html.includes('class="st-l3"') && l3.html.includes('Sam Sample'));
  assert.ok(!l3.issues.some((i) => i.code === 'motion'));
});

test('facilitator lines: stored apart from speaker notes; a step needs one of the two', () => {
  const base = SAMPLE_DECKS[Object.keys(SAMPLE_DECKS)[0]];
  const slide = { ...base.slides[0], steps: base.slides[0].steps.map(() => ({ facilitatorNotes: 'You have 40 minutes.' })) };
  const out = compileDeck({ ...base, slides: [slide] });
  assert.deepEqual(out.issues.filter((i) => i.level === 'error'), []);
  assert.ok(out.html.includes('You have 40 minutes.'));
  const empty = { ...slide, steps: slide.steps.map(() => ({})) };
  let failed = false;
  try {
    failed = compileDeck({ ...base, slides: [empty] }).issues.some((i) => i.level === 'error');
  } catch {
    failed = true;
  }
  assert.ok(failed, 'a step with no notes must fail');
});

test('self-study mode: delivery filter, audio per step, scored checks', () => {
  const base = SAMPLE_DECKS[Object.keys(SAMPLE_DECKS)[0]];
  const [a, b] = base.slides;
  const kc = { id: 'kc-t', templateId: 'knowledge-check' as const, delivery: 'self-study' as const, data: { question: 'Which is a hazard?', options: ['Wet runway', 'Injury'], answerIndex: 0 }, steps: [{ speakerNotes: 'Pick one.' }, { speakerNotes: 'Wet runway.' }] };
  const spec = { ...base, slides: [a, { ...b, delivery: 'live' as const }, kc] };
  const live = compileDeck(spec);
  assert.deepEqual(live.slides.map((s) => s.id), [a.id, b.id]);
  const self = compileDeck(spec, { mode: 'self-study', audio: { 'kc-t': ['audio/1.mp3', ''] } });
  assert.deepEqual(self.issues.filter((i) => i.level === 'error'), []);
  assert.deepEqual(self.slides.map((s) => s.id), [a.id, 'kc-t']);
  assert.ok(self.html.includes('class="st-self"') && self.html.includes('data-kc-a="0"') && self.html.includes('audio/1.mp3'));
  assert.ok(!live.html.includes('st-start"'));
});

test('medical pack: templates, SAMPLE notice, patient data, licence and release rules', async () => {
  const { MEDICAL_SAMPLE } = await import('../src/lib/stage/samples/medical');
  const { canRelease } = await import('../src/lib/stage/compiler');
  const base = structuredClone(MEDICAL_SAMPLE) as SlideDeckSpecInput & { review?: unknown; sample?: boolean };

  const out = compileDeck(base);
  assert.equal(out.issues.filter((i) => i.level === 'error').length, 0);
  assert.ok(out.html.includes('SAMPLE: not clinical guidance'), 'sample notice on slides');
  const rel = canRelease(out);
  assert.equal(rel.ok, false, 'a SAMPLE deck never releases');
  assert.ok(rel.blockers.some((b) => /cannot be released/.test(b.message)));
  assert.ok(rel.blockers.some((b) => /clinical reviewer/.test(b.message)));

  // Signed off and not a sample: release is clear.
  const signed = { ...structuredClone(base), sample: false, review: { owner: 'Sample Hospital', reviewer: { name: 'Dr Sample Reviewer', role: 'Clinical reviewer' }, signedOffAt: '2027-03-01' } };
  assert.equal(canRelease(compileDeck(signed)).ok, true);

  // Patient data in notes or on screen is an error.
  const leak = structuredClone(base);
  leak.slides[3].steps[0] = { speakerNotes: 'Mrs Jones, DOB 03/04/1956, MRN 123 456 7890.' };
  const leakIssues = compileDeck(leak).issues.filter((i) => i.code === 'privacy');
  assert.ok(leakIssues.length >= 3, `privacy issues: ${leakIssues.map((i) => i.message).join(' | ')}`);

  // An image with no credit is a licence error.
  const noCredit = structuredClone(base);
  delete (noCredit.assets![0] as { credit?: string }).credit;
  assert.ok(compileDeck(noCredit).issues.some((i) => i.code === 'licence' && i.level === 'error'));

  // Medical templates belong to the medical pack only.
  const inAviation = { ...structuredClone(base), vertical: 'aviation' };
  assert.ok(compileDeck(inAviation).issues.some((i) => i.code === 'pack' && /Medical pack/.test(i.message)));

  // Absolute clinical claims fail the voice check.
  const claim = structuredClone(base);
  claim.slides[2].assertion = 'This Pathway Is 100% Safe';
  assert.ok(compileDeck(claim).issues.some((i) => i.code === 'voice'));
});

test('aviation decks need no reviewer sign-off to release', () => {
  const out = compileDeck(SAMPLE_DECKS.sms);
  assert.equal(out.issues.filter((i) => i.code === 'review').length, 0);
});

test('hospitality pack: templates, SAMPLE notice, guest data and release rules', async () => {
  const { HOSPITALITY_SAMPLE } = await import('../src/lib/stage/samples/hospitality');
  const { canRelease } = await import('../src/lib/stage/compiler');
  const base = structuredClone(HOSPITALITY_SAMPLE) as SlideDeckSpecInput & { review?: unknown; sample?: boolean };

  const out = compileDeck(base);
  assert.deepEqual(out.issues.filter((i) => i.level === 'error').map((i) => i.message), []);
  assert.ok(out.html.includes('st-sample'), 'sample notice on slides');
  const rel = canRelease(out);
  assert.equal(rel.ok, false);
  assert.ok(rel.blockers.some((b) => /Training manager|training manager/.test(b.message)));

  const signed = { ...structuredClone(base), sample: false, review: { owner: 'Sample Hotel', reviewer: { name: 'Sample Manager', role: 'Training manager' }, signedOffAt: '2027-03-01' } };
  assert.equal(canRelease(compileDeck(signed)).ok, true);

  // Guest personal data is an error.
  const leak = structuredClone(base);
  leak.slides[4].steps[0] = { speakerNotes: 'Mr Smith in 412, email smith@example.com, card 4111 1111 1111 1111.' };
  assert.ok(compileDeck(leak).issues.filter((i) => i.code === 'privacy').length >= 2);

  // Marketing claims fail the voice check.
  const claim = structuredClone(base);
  claim.slides[2].assertion = 'A World-Class Guest Journey';
  assert.ok(compileDeck(claim).issues.some((i) => i.code === 'voice'));

  // Hospitality templates belong to the hospitality pack only.
  const inMedical = { ...structuredClone(base), vertical: 'medical' };
  assert.ok(compileDeck(inMedical).issues.some((i) => i.code === 'pack' && /Hospitality pack/.test(i.message)));
});

test('every Engine template named in the shared course tools registry exists', async () => {
  const { COURSE_TOOLS } = await import('@avilearn/course-tools/tools');
  for (const tool of COURSE_TOOLS) {
    if (tool.engine) assert.ok(TEMPLATES.has(tool.engine as never), `${tool.id}: no Engine template "${tool.engine}"`);
  }
});

test('a Portal cause diagram becomes a valid fishbone-build slide', async () => {
  const { fishboneFromCauseDiagram } = await import('../src/lib/stage/templates/fishbone');
  const cause = (id: string, text: string, isSystemic = false) => ({ id, text, level: 1, isSystemic });
  const data = fishboneFromCauseDiagram({
    problem: 'Runway excursion',
    categories: [
      { id: 'c0', name: 'People', color: '#000', causes: [cause('a', 'Fatigue'), cause('b', 'No CRM refresher', true)] },
      { id: 'c1', name: 'Process', color: '#000', causes: [cause('c', 'Late briefing')] },
      { id: 'c2', name: 'Equipment', color: '#000', causes: [cause('d', 'Worn brakes'), cause('e', '')] },
      { id: 'c3', name: 'Environment', color: '#000', causes: [] },
    ],
  });
  assert.equal(data.categories.length, 3);
  const parsed = TEMPLATES.get('fishbone-build' as never)!.schema.safeParse(data);
  assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
});

test('Portal answers become valid slides for every course tool template', async () => {
  const t = await import('../src/lib/stage/templates/tools');
  const { FT_EXAMPLES } = await import('@avilearn/course-tools/fault-tree');
  const valid = (id: string, data: unknown) => {
    const r = TEMPLATES.get(id as never)!.schema.safeParse(data);
    assert.ok(r.success, `${id}: ${JSON.stringify(r.error?.issues)}`);
  };
  const why = (text: string, children: { id: string; text: string; isRootCause: boolean; children: never[] }[] = [], isRootCause = false) => ({ id: text, text, isRootCause, children });
  valid('five-whys', t.fiveWhysFrom({ problem: 'Cowling unlatched', nodes: [why('Check not done', [why('No step on card', [], true) as never])] }));
  valid('fault-tree', t.faultTreeFrom({ ...FT_EXAMPLES[1].tree, label: 'Departs with defect' , children: FT_EXAMPLES[1].tree.children.map((c) => ({ ...c, label: c.label.split(' ').slice(0, 5).join(' '), children: c.children.map((b) => ({ ...b, label: b.label.split(' ').slice(0, 5).join(' ') })) })) }));
  const node = (id: string, type: 'terminal' | 'process' | 'decision', x: number, y: number) => ({ id, type, x, y, w: 120, h: 50, text: id });
  valid('flowchart', t.flowchartFrom({ nodes: [node('Start', 'terminal', 0, 0), node('Check', 'process', 200, 0), node('OK', 'decision', 400, 0), node('End', 'terminal', 600, 0)], edges: [{ id: 'e1', from: 'Start', to: 'Check', label: '' }] }));
  valid('card-sort', t.cardSortFrom([{ id: 'a', label: 'Threat' }, { id: 'b', label: 'Error' }], [{ id: '1', text: 'Weather', correctContainerId: 'a' }, { id: '2', text: 'Slip', correctContainerId: 'b' }]));
  valid('data-chart', t.dataChartFrom({ chartType: 'PARETO', title: '', xLabel: '', yLabel: 'Reports', mode: 'CATEGORIES', rows: [{ label: 'A', value: 5 }, { label: 'B', value: 3 }, { label: 'C', value: 1 }], raw: [] }));
  valid('action-plan', t.actionPlanFrom({ header: {}, rows: [{ c: 'No check', a: 'Add step' }, { c: 'No owner', a: 'Name owner' }] }, { cause: 'c', action: 'a' }));
});
