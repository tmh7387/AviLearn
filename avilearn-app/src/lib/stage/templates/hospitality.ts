import { z } from 'zod';
import { s } from '../html';
import { label } from '../schema';
import { STAGE } from '../tokens';
import { defineTemplate } from './types';

/**
 * Hospitality pack templates. They hold form only: the hotel's own training
 * text fills them, and the customer's training manager signs off the deck.
 * Room and shift inspections use the core `checklist` template.
 */

/** The guest journey: touchpoints left to right, with the moments that matter marked. */
export const guestJourney = defineTemplate({
  id: 'guest-journey',
  purpose:
    'Hospitality pack. The guest journey from the source, 3 to 6 stages left to right (e.g. Booking, Arrival, Stay, Departure). Each stage has a short touchpoint; set moment: true on the stages the source calls a moment that matters. One stage per step.',
  schema: z.object({
    stages: z
      .array(z.object({ stage: label(3), touch: label(6), moment: z.boolean().default(false) }))
      .min(3)
      .max(6),
  }),
  needsAssertion: true,
  parts: (d) => d.stages.length,
  fullView: true,
  render: (d, ctx) => `
    <div class="st-gj" style="--n:${d.stages.length}">
      <div class="st-gj-line" ${ctx.motion.m(1, 'draw')}></div>
      ${d.stages
        .map((g, i) => {
          const k = i + 1;
          return `<div class="st-gj-st${g.moment ? ' st-gj-moment' : ''}" ${s(k)}>
            <span class="st-gj-dot"></span>
            <div class="st-gj-h">${ctx.log.t(k, g.stage)}</div>
            <div class="st-gj-t">${ctx.log.t(k, g.touch)}</div>
            ${g.moment ? `<span class="st-gj-k">${ctx.log.t(k, 'Moment that matters')}</span>` : ''}
          </div>`;
        })
        .join('')}
    </div>`,
});

/** Service recovery: the hotel's own steps, each with an optional example line. */
export const serviceRecovery = defineTemplate({
  id: 'service-recovery',
  purpose:
    "Hospitality pack. The hotel's service recovery steps from the source, 3 to 6 in order (e.g. Listen, Apologise, Act, Follow up). Each step can carry one short example line the staff member says. One step per step.",
  schema: z.object({
    steps: z
      .array(z.object({ name: label(3), say: label(8).optional() }))
      .min(3)
      .max(6),
  }),
  needsAssertion: true,
  parts: (d) => d.steps.length,
  fullView: true,
  render: (d, ctx) => `
    <ol class="st-sr">
      ${d.steps
        .map((r, i) => {
          const k = i + 1;
          return `<li class="st-sr-row" ${s(k)}>
            <span class="st-sr-n">${k}</span>
            <span class="st-sr-h">${ctx.log.t(k, r.name)}</span>
            ${r.say ? `<span class="st-sr-say">“${ctx.log.t(k, r.say)}”</span>` : '<span></span>'}
          </li>`;
        })
        .join('')}
    </ol>`,
});

/** A short model exchange between a guest and a staff member. */
export const serviceDialogue = defineTemplate({
  id: 'service-dialogue',
  purpose:
    'Hospitality pack. A model exchange from the source (check-in, complaint, upsell), 2 to 5 lines, each said by the guest or the staff member. Keep each line short; the full script goes in the speaker notes. One line per step.',
  schema: z.object({
    lines: z
      .array(z.object({ who: z.enum(['guest', 'staff']), text: label(10) }))
      .min(2)
      .max(5),
  }),
  needsAssertion: true,
  parts: (d) => d.lines.length,
  fullView: false,
  render: (d, ctx) => `
    <div class="st-dl">
      ${d.lines
        .map((l, i) => {
          const k = i + 1;
          return `<div class="st-dl-line st-dl-${l.who}" ${s(k, true)}>
            <span class="st-dl-who">${ctx.log.t(k, l.who === 'guest' ? 'Guest' : 'Staff')}</span>
            <span class="st-dl-t">${ctx.log.t(k, l.text)}</span>
          </div>`;
        })
        .join('')}
    </div>`,
});

/** A role-play brief: the scene, two roles with their goals, and what observers watch for. */
export const rolePlayBrief = defineTemplate({
  id: 'role-play-brief',
  purpose:
    'Hospitality pack. A role-play from the source: a one-line scene, two roles with a goal each, and 1 to 3 things observers watch for. Step 1 shows the scene, step 2 the roles, step 3 the watch list.',
  schema: z.object({
    scene: label(10),
    roles: z.array(z.object({ role: label(3), goal: label(6) })).length(2),
    watch: z.array(label(5)).min(1).max(3),
  }),
  needsAssertion: true,
  parts: () => 3,
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => `
    <div class="st-rp">
      <div class="st-rp-scene" ${s(1, true)}><span class="st-box-k">${ctx.log.t(1, 'Scene')}</span>${ctx.log.t(1, d.scene)}</div>
      <div class="st-rp-roles" ${s(2, true)}>
        ${d.roles.map((r) => `<div class="st-box"><span class="st-box-k">${ctx.log.t(2, r.role)}</span><div class="st-box-t">${ctx.log.t(2, r.goal)}</div></div>`).join('')}
      </div>
      <div class="st-rp-watch" ${s(3, true)}>
        <span class="st-box-k">${ctx.log.t(3, 'Observers watch for')}</span>
        <ul>${d.watch.map((w) => `<li>${ctx.log.t(3, w)}</li>`).join('')}</ul>
      </div>
    </div>`,
});

export const HOSPITALITY_TEMPLATES = [guestJourney, serviceRecovery, serviceDialogue, rolePlayBrief];

const B = STAGE.stroke.box;
const R = STAGE.radius.box;

export const HOSPITALITY_CSS = `
.st-gj{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:40px;padding-top:24px}
.st-gj-line{position:absolute;left:0;right:0;top:44px;border-top:${B + 1}px solid var(--s-line)}
.st-gj-st{position:relative;display:flex;flex-direction:column;gap:16px}
.st-gj-dot{width:40px;height:40px;border-radius:50%;background:var(--s-bg);border:${B + 1}px solid var(--s-ink-muted)}
.st-gj-moment .st-gj-dot{background:var(--s-accent-fill);border-color:var(--s-accent)}
.st-gj-h{font:600 calc(44px*var(--s-dscale))/1.05 var(--s-font-display);text-transform:var(--s-head-case)}
.st-gj-t{font:500 34px/1.2 var(--s-font-body)}
.st-gj-k{align-self:flex-start;font:600 22px/1 var(--s-font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--s-accent);border:${B}px solid var(--s-accent);border-radius:${R}px;padding:8px 12px}
.st-sr{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:20px}
.st-sr-row{display:grid;grid-template-columns:84px 340px 1fr;align-items:center;gap:32px;border:${B}px solid var(--s-line);background:var(--s-card);border-radius:${R}px;padding:18px 32px}
.st-sr-n{display:inline-flex;width:72px;height:72px;border-radius:50%;background:var(--s-accent-fill);color:var(--s-bg);align-items:center;justify-content:center;font:700 40px/1 var(--s-font-display)}
.st-sr-h{font:600 calc(44px*var(--s-dscale))/1.05 var(--s-font-display);text-transform:var(--s-head-case)}
.st-sr-say{font:italic 500 34px/1.2 var(--s-font-body);color:var(--s-ink-muted)}
.st-dl{display:flex;flex-direction:column;gap:24px;max-width:1400px}
.st-dl-line{display:flex;flex-direction:column;gap:8px;max-width:1000px;border:${B}px solid var(--s-line);border-radius:${R * 3}px;padding:22px 34px;background:var(--s-card)}
.st-dl-staff{align-self:flex-end;border-color:var(--s-accent)}
.st-dl-who{font:600 22px/1 var(--s-font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--s-ink-muted)}
.st-dl-staff .st-dl-who{color:var(--s-accent)}
.st-dl-t{font:500 40px/1.2 var(--s-font-body)}
.st-rp{display:grid;grid-template-columns:1fr 1fr;gap:32px 48px}
.st-rp-scene{grid-column:1/-1;display:flex;flex-direction:column;gap:10px;font:600 44px/1.15 var(--s-font-body);border-left:${B + 2}px solid var(--s-accent);padding-left:32px}
.st-rp-roles{display:grid;grid-template-columns:1fr 1fr;gap:32px}
.st-rp-watch{border-left:${B + 1}px solid var(--s-line);padding-left:40px;display:flex;flex-direction:column;gap:14px}
.st-rp-watch ul{margin:0;padding-left:1.1em;display:flex;flex-direction:column;gap:14px;font:500 34px/1.2 var(--s-font-body)}
`;
