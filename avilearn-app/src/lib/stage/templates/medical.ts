import { z } from 'zod';
import { creditHtml, mediaHtml, s } from '../html';
import { label } from '../schema';
import { STAGE } from '../tokens';
import { asset } from './evidence';
import { defineTemplate } from './types';

/**
 * Medical pack templates. They hold form only: the clinician's own source text
 * fills them, and the customer's clinical reviewer signs off the deck. Each
 * template asks for its parts by name, so the expert knows what goes where.
 */

const TICK = (step: number, m: (k: number, v: 'draw') => string) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><rect class="st-cb" x="2" y="2" width="36" height="36"/><path class="st-tk" pathLength="1" ${m(step, 'draw')} d="M10 21l7 7 13-15"/></svg>`;

/** A care pathway or algorithm: steps and yes/no decisions, left to right. */
export const clinicalPathway = defineTemplate({
  id: 'clinical-pathway',
  purpose:
    'Medical pack. A care pathway or algorithm from the source, 3 to 6 nodes left to right. kind: step (an action), decision (a yes/no question; "yes" goes on to the next node, `no` names where "no" goes) or end. One node per step.',
  schema: z.object({
    nodes: z
      .array(
        z.object({
          text: label(5),
          kind: z.enum(['step', 'decision', 'end']).default('step'),
          no: label(4).optional(),
        }),
      )
      .min(3)
      .max(6)
      .refine((n) => n.every((x) => x.kind === 'decision' || !x.no), { message: 'Only a decision node has a "no" branch' }),
  }),
  needsAssertion: true,
  parts: (d) => d.nodes.length,
  fullView: true,
  render: (d, ctx) => `
    <div class="st-cp" style="--n:${d.nodes.length}">
      ${d.nodes
        .map((n, i) => {
          const k = i + 1;
          const tag = n.kind === 'decision' ? 'Decision' : n.kind === 'end' ? 'End' : `Step ${i + 1}`;
          return `<div class="st-cp-node st-cp-${n.kind}" ${s(k)}>
            <div class="st-box st-cp-box"><span class="st-box-k">${ctx.log.t(k, tag)}</span><div class="st-box-t">${ctx.log.t(k, n.text)}</div></div>
            ${i < d.nodes.length - 1 ? `<span class="st-cp-yes">${n.kind === 'decision' ? ctx.log.t(k, 'Yes') : ''}</span>` : ''}
            ${n.no ? `<div class="st-cp-no" ${ctx.motion.m(k, 'draw')}><span class="st-cp-no-k">${ctx.log.t(k, 'No')}</span>${ctx.log.t(k, n.no)}</div>` : ''}
          </div>`;
        })
        .join('')}
    </div>`,
});

const SBAR = [
  ['S', 'Situation', 'situation'],
  ['B', 'Background', 'background'],
  ['A', 'Assessment', 'assessment'],
  ['R', 'Recommendation', 'recommendation'],
] as const;

/** SBAR handover: the template asks for each part by name. */
export const sbarHandover = defineTemplate({
  id: 'sbar-handover',
  purpose:
    'Medical pack. One SBAR handover example from the source: situation, background, assessment, recommendation (up to 6 words each on screen; the full handover goes in the speaker notes). patient is a placeholder such as "Patient A", never a real name. One part per step.',
  schema: z.object({
    patient: z.string().trim().min(1).max(20).default('Patient A'),
    situation: label(6),
    background: label(6),
    assessment: label(6),
    recommendation: label(6),
  }),
  needsAssertion: true,
  parts: () => 4,
  fullView: true,
  render: (d, ctx) => `
    <div class="st-sbar">
      <div class="st-sbar-who" ${s(1, true)}>${ctx.log.t(1, d.patient)}</div>
      ${SBAR.map(
        ([letter, name, key], i) => `
        <div class="st-sbar-row" ${s(i + 1)}>
          <span class="st-sbar-l" ${ctx.motion.m(i + 1, 'pin')}>${letter}</span>
          <span class="st-sbar-h">${ctx.log.t(i + 1, name)}</span>
          <span class="st-sbar-t">${ctx.log.t(i + 1, d[key])}</span>
        </div>`,
      ).join('')}
    </div>`,
});

const value = z.string().trim().min(1).max(24);

/**
 * A worked calculation, copied from the source: what was ordered, what is
 * available, the method, the result, and the independent check. The studio
 * never computes or changes a value.
 */
export const doseCheck = defineTemplate({
  id: 'dose-check',
  purpose:
    'Medical pack. A worked calculation exactly as the source gives it: ordered and available amounts with units, the method in words, the result, and the check the source requires (e.g. a second person checks). Never compute, round or change a value. 4 steps: amounts, method, result, check.',
  schema: z.object({
    ordered: z.object({ label: label(3).default('Ordered'), value }),
    available: z.object({ label: label(3).default('Available'), value }),
    method: label(10),
    result: z.object({ label: label(3).default('Result'), value }),
    check: label(8),
  }),
  needsAssertion: true,
  parts: () => 4,
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => `
    <div class="st-dose">
      <div class="st-dose-in" ${s(1)}>
        <div class="st-box"><span class="st-box-k">${ctx.log.t(1, d.ordered.label)}</span><span class="st-dose-v">${ctx.log.t(1, d.ordered.value)}</span></div>
        <div class="st-box"><span class="st-box-k">${ctx.log.t(1, d.available.label)}</span><span class="st-dose-v">${ctx.log.t(1, d.available.value)}</span></div>
      </div>
      <div class="st-dose-m" ${s(2)}><span class="st-box-k">${ctx.log.t(2, 'Method')}</span><span class="st-box-t">${ctx.log.t(2, d.method)}</span></div>
      <div class="st-box st-dose-r st-hot" ${s(3)}><span class="st-box-k">${ctx.log.t(3, d.result.label)}</span><span class="st-dose-v" ${ctx.motion.m(3, 'pin')}>${ctx.log.t(3, d.result.value)}</span></div>
      <div class="st-dose-c" ${s(4)}>${TICK(4, ctx.motion.m.bind(ctx.motion))}<span>${ctx.log.t(4, d.check)}</span></div>
    </div>`,
});

/**
 * A labelled anatomy or equipment image: numbered pins on the image, labels
 * in two columns. The image needs a credit (licence) from the customer or a
 * licensed library.
 */
export const anatomyCallout = defineTemplate({
  id: 'anatomy-callout',
  purpose:
    'Medical pack. A licensed anatomy or equipment image with 1 to 6 numbered labels. x and y are percent of the image. Labels sit in two columns beside the image. Never an image that shows a real patient. One label per step.',
  schema: z.object({
    image: z.string().min(1),
    callouts: z
      .array(z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), label: label(3) }))
      .min(1)
      .max(6),
  }),
  needsAssertion: true,
  parts: (d) => d.callouts.length,
  fullView: true,
  render: (d, ctx) => {
    const a = asset(ctx, d.image);
    const half = Math.ceil(d.callouts.length / 2);
    const list = (from: number, to: number) =>
      d.callouts
        .slice(from, to)
        .map((c, j) => {
          const i = from + j;
          return `<li ${s(i + 1)}><span class="st-ann-dot">${i + 1}</span>${ctx.log.t(i + 1, c.label)}</li>`;
        })
        .join('');
    return `
      <div class="st-anat">
        <ol class="st-ann-list st-anat-l">${list(0, half)}</ol>
        <figure class="st-ann-frame st-anat-f" ${s(1, true)}>
          ${mediaHtml(a)}
          ${d.callouts
            .map((c, i) => `<div class="st-ann-pin" style="left:${c.x}%;top:${c.y}%" ${s(i + 1)} ${ctx.motion.m(i + 1, 'pin')}><span class="st-ann-dot">${i + 1}</span></div>`)
            .join('')}
          ${creditHtml(a)}
        </figure>
        <ol class="st-ann-list st-anat-r" start="${half + 1}">${list(half, d.callouts.length)}</ol>
      </div>`;
  },
});

/** Before, during and after a procedure: one phase per step. */
export const procedureChecklist = defineTemplate({
  id: 'procedure-checklist',
  purpose:
    'Medical pack. The checks for a procedure, grouped in 2 or 3 phases (e.g. Before, During, After), 1 to 4 checks per phase, as the source lists them. One phase per step.',
  schema: z.object({
    phases: z
      .array(z.object({ name: label(3), items: z.array(label(5)).min(1).max(4) }))
      .min(2)
      .max(3),
  }),
  needsAssertion: true,
  parts: (d) => d.phases.length,
  fullView: true,
  render: (d, ctx) => `
    <div class="st-pc" style="--n:${d.phases.length}">
      ${d.phases
        .map(
          (p, i) => `
        <div class="st-box st-pc-col" ${s(i + 1)}>
          <div class="st-box-h">${ctx.log.t(i + 1, p.name)}</div>
          <ul>${p.items.map((t) => `<li>${TICK(i + 1, ctx.motion.m.bind(ctx.motion))}<span>${ctx.log.t(i + 1, t)}</span></li>`).join('')}</ul>
        </div>`,
        )
        .join('')}
    </div>`,
});

export const MEDICAL_TEMPLATES = [clinicalPathway, sbarHandover, doseCheck, anatomyCallout, procedureChecklist];

const B = STAGE.stroke.box;
const R = STAGE.radius.box;

export const MEDICAL_CSS = `
.st-cp{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:56px;align-items:start}
.st-cp-node{position:relative;display:flex;flex-direction:column;gap:22px}
.st-cp-box{min-height:300px}
.st-cp-decision .st-cp-box{border-style:dashed}
.st-cp-decision .st-box-k::before{content:"";display:inline-block;width:18px;height:18px;margin-right:12px;border:3px solid currentColor;transform:rotate(45deg) translateY(-2px)}
.st-cp-end .st-cp-box{border-color:var(--s-accent)}
.st-cp-node:not(:last-child)::after{content:"";position:absolute;right:-42px;top:150px;width:22px;height:22px;border-top:${B + 1}px solid var(--s-accent);border-right:${B + 1}px solid var(--s-accent);transform:rotate(45deg)}
.st-cp-yes{position:absolute;right:-54px;top:104px;font:600 22px/1 var(--s-font-mono);color:var(--s-accent);text-transform:uppercase;letter-spacing:.06em}
.st-cp-no{border-left:${B + 1}px solid var(--s-ink-muted);padding:6px 0 6px 20px;font:500 30px/1.15 var(--s-font-body);color:var(--s-ink-muted)}
.st-cp-no-k{display:block;font:600 22px/1.2 var(--s-font-mono);text-transform:uppercase;letter-spacing:.06em}
.st-sbar{display:flex;flex-direction:column;gap:22px}
.st-sbar-who{font:600 26px/1 var(--s-font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--s-ink-muted)}
.st-sbar-row{display:grid;grid-template-columns:96px 360px 1fr;align-items:center;gap:32px;border:${B}px solid var(--s-line);background:var(--s-card);border-radius:${R}px;padding:20px 32px}
.st-sbar-l{display:inline-flex;width:84px;height:84px;border-radius:50%;background:var(--s-accent-fill);color:var(--s-bg);align-items:center;justify-content:center;font:700 48px/1 var(--s-font-display)}
.st-sbar-h{font:600 calc(44px*var(--s-dscale))/1.05 var(--s-font-display);text-transform:var(--s-head-case)}
.st-sbar-t{font:500 36px/1.2 var(--s-font-body)}
.st-dose{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto;gap:32px 48px}
.st-dose-in{display:grid;grid-template-columns:1fr 1fr;gap:32px;grid-column:1}
.st-dose-v{font:700 calc(64px*var(--s-dscale))/1.05 var(--s-font-display)}
.st-dose-m{grid-column:2;display:flex;flex-direction:column;gap:14px;justify-content:center;border-left:${B + 1}px solid var(--s-line);padding-left:40px}
.st-dose-r{grid-column:1}
.st-dose-c{grid-column:2;display:flex;align-items:center;gap:28px;font:600 38px/1.15 var(--s-font-body)}
.st-dose-c svg{flex:none;width:64px;height:64px}
.st-anat{flex:1;min-height:0;display:grid;grid-template-columns:420px 1fr 420px;gap:48px;align-items:center}
.st-anat-f{margin:0;justify-self:center}
.st-anat-f .st-credit{position:static;display:block;margin-top:12px;line-height:1.2}
.st-anat-l li{flex-direction:row-reverse;text-align:right}
.st-pc{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:40px;align-items:stretch}
.st-pc-col ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:24px}
.st-pc-col li{display:flex;align-items:center;gap:20px;font:500 34px/1.15 var(--s-font-body)}
.st-pc-col svg{flex:none;width:48px;height:48px}
`;
