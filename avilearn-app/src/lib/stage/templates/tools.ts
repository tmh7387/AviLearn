import { z } from 'zod';
import { esc, s } from '../html';
import { label } from '../schema';
import { STAGE } from '../tokens';
import { defineTemplate } from './types';
import type { MotionVerb } from '../motion';
import { minimalCutSets, type FtNode } from '@avilearn/course-tools/fault-tree';
import { chartSeries, type ChartValue } from '@avilearn/course-tools/chart-data';
import {
  capPlanToTeaching,
  cardSortToTeaching,
  chartToTeaching,
  faultTreeToTeaching,
  fiveWhysToTeaching,
  flowchartToTeaching,
} from '@avilearn/course-tools/teaching';

/**
 * Course tool slides: the instructor's worked example of each analysis tool
 * that participants use live in the Portal. Each reads the data shape of the
 * shared package @avilearn/course-tools (module `teaching`), so a team's saved
 * Portal answer can become a slide (the *From* functions at the end).
 *
 * five-whys    5 Whys tree, one level per step, then the root causes.
 * fault-tree   Fault tree with AND / OR gates, one level per step, then the smallest cut set.
 * flowchart    Process flow chart (start/end, steps, decisions), one shape per step.
 * card-sort    Cards sorted into 2 to 4 groups, one group per step.
 * data-chart   Pareto chart, histogram or bar chart.
 * action-plan  Corrective action plan: cause, action, owner, due date. One row per step.
 *
 * Layout is in slide pixels inside the content area (1690 wide). Colours come
 * from theme tokens only.
 */

const W = STAGE.canvas.width - 2 * STAGE.canvas.safe.x; // 1690
const H = 520;
/** Room under the drawing for the last step's key. */
const KEY = 56;
/** Chart: bar area height (the x labels take 110 px under it, the values 50 px over it). */
const PLOT = H - 170;
const r = (v: number) => Math.round(v);
const px = (v: number) => `${r(v)}px`;

/** Connector verb for a step: draw when the step stays inside the motion rule, else reveal. */
const lineVerb = (movers: number): MotionVerb => (movers <= 5 ? 'draw' : 'reveal');

/** Elbow path from (x1,y1) to (x2,y2), horizontal first. */
const elbowH = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${r(x1)} ${r(y1)} H${r(mx)} V${r(y2)} H${r(x2)}`;
};
/** Elbow path, vertical first (top-down trees). */
const elbowV = (x1: number, y1: number, x2: number, y2: number) => {
  const my = (y1 + y2) / 2;
  return `M${r(x1)} ${r(y1)} V${r(my)} H${r(x2)} V${r(y2)}`;
};

const svgOpen = `<svg class="st-tl-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;

// ---------------------------------------------------------------------------
// five-whys

interface Why {
  text: string;
  rootCause?: boolean;
  children?: Why[];
}
const whySchema: z.ZodType<Why> = z.lazy(() =>
  z.object({ text: label(5), rootCause: z.boolean().optional(), children: z.array(whySchema).max(3).optional() }),
);

const whyDepth = (ws: Why[]): number => (ws.length ? 1 + Math.max(...ws.map((w) => whyDepth(w.children ?? []))) : 0);
const whyLeaves = (ws: Why[]): number => ws.reduce((n, w) => n + (w.children?.length ? whyLeaves(w.children) : 1), 0);
const whyCount = (ws: Why[]): number => ws.reduce((n, w) => n + 1 + whyCount(w.children ?? []), 0);
const hasRoot = (ws: Why[]): boolean => ws.some((w) => w.rootCause || hasRoot(w.children ?? []));

export const fiveWhys = defineTemplate({
  id: 'five-whys',
  purpose:
    '5 Whys tree: the problem, then why after why, left to right, up to 5 levels. A why may branch (at most 4 branches in all, 8 whys). One level per step; a last step marks the root causes. Same data as the Portal FIVE_WHYS tool.',
  schema: z
    .object({
      problem: label(6),
      whys: z.array(whySchema).min(1).max(3),
      rootLabel: label(3).default('Root cause'),
    })
    .refine((d) => whyDepth(d.whys) <= 5, 'At most 5 levels of why')
    .refine((d) => whyLeaves(d.whys) <= 4, 'At most 4 branches')
    .refine((d) => whyCount(d.whys) <= 8, 'At most 8 whys'),
  needsAssertion: true,
  parts: (d) => 1 + whyDepth(d.whys) + (hasRoot(d.whys) ? 1 : 0),
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => {
    const depth = whyDepth(d.whys);
    const leaves = whyLeaves(d.whys);
    const cols = depth + 1;
    const colW = W / cols;
    const boxW = Math.min(300, colW - 56);
    const rowH = H / leaves;
    // Tidy layout: leaves take the next row; a parent sits level with its children.
    type Placed = { w: Why; depth: number; x: number; y: number; parent?: Placed };
    const placed: Placed[] = [];
    let row = 0;
    const place = (ws: Why[], dep: number, parent?: Placed): number[] =>
      ws.map((w) => {
        const p: Placed = { w, depth: dep, x: dep * colW + (colW - boxW) / 2, y: 0, parent };
        placed.push(p);
        const kids = w.children?.length ? place(w.children, dep + 1, p) : [];
        p.y = kids.length ? (Math.min(...kids) + Math.max(...kids)) / 2 : rowH * (row++ + 0.5);
        return p.y;
      });
    const topYs = place(d.whys, 1);
    const probY = (Math.min(...topYs) + Math.max(...topYs)) / 2;
    const probX = (colW - boxW) / 2;
    const last = 1 + depth + 1;

    const lines: string[] = [];
    for (let dep = 1; dep <= depth; dep++) {
      const at = placed.filter((p) => p.depth === dep);
      const st = dep + 1;
      const paths = at
        .map((p) => {
          const fx = p.parent ? p.parent.x + boxW : probX + boxW;
          const fy = p.parent ? p.parent.y : probY;
          return `<path d="${elbowH(fx, fy, p.x, p.y)}" pathLength="1"/>`;
        })
        .join('');
      lines.push(`<g class="st-tl-ln" ${s(st)} ${ctx.motion.m(st, lineVerb(at.length + 1))}>${paths}</g>`);
    }
    const nodes = placed
      .map((p) => {
        const st = p.depth + 1;
        return `<div class="st-tl-node st-wy-node${p.w.rootCause ? ' st-tl-flag' : ''}" style="left:${px(p.x)};top:${px(p.y)};width:${px(boxW)}" ${s(st)} ${ctx.motion.m(st, 'reveal')}>
          <span class="st-tl-k">Why ${p.depth}</span><span class="st-tl-t">${ctx.log.t(st, p.w.text)}</span></div>`;
      })
      .join('');
    const end = hasRoot(d.whys)
      ? `<div class="st-tl-end" ${s(last)}><span class="st-tl-key" ${ctx.motion.m(last, 'reveal')}><i></i>${ctx.log.t(last, d.rootLabel)}</span></div>`
      : '';
    return `<div class="st-tl st-wy" style="height:${H + KEY}px">
      ${svgOpen}${lines.join('')}</svg>
      <div class="st-tl-node st-tl-prob" style="left:${px(probX)};top:${px(probY)};width:${px(boxW)}" ${s(1, true)} ${ctx.motion.m(1, 'reveal')}>
        <span class="st-tl-k">Problem</span><span class="st-tl-t">${ctx.log.t(1, d.problem)}</span></div>
      ${nodes}${end}
    </div>`;
  },
});

// ---------------------------------------------------------------------------
// fault-tree

interface FaultEvent {
  id: string;
  label: string;
  gate?: 'AND' | 'OR';
  children?: FaultEvent[];
}
const faultSchema: z.ZodType<FaultEvent> = z.lazy(() =>
  z
    .object({ id: z.string().min(1), label: label(5), gate: z.enum(['AND', 'OR']).optional(), children: z.array(faultSchema).min(2).max(4).optional() })
    .refine((e) => !e.children || e.gate, 'An event with events under it needs a gate (AND or OR)'),
);
const ftDepth = (e: FaultEvent): number => (e.children?.length ? 1 + Math.max(...e.children.map(ftDepth)) : 1);
const ftLeaves = (e: FaultEvent): number => (e.children?.length ? e.children.reduce((n, c) => n + ftLeaves(c), 0) : 1);
const toFt = (e: FaultEvent): FtNode => ({ id: e.id, label: e.label, gate: e.gate, children: (e.children ?? []).map(toFt) });

/** Gate symbols, centred on (0,0), 64 wide and 56 high, output at the top. */
const GATE_PATH = {
  AND: 'M-32 28 V0 A32 28 0 0 1 32 0 V28 Z',
  OR: 'M-32 28 Q0 12 32 28 Q30 -8 0 -28 Q-30 -8 -32 28 Z',
};

export const faultTree = defineTemplate({
  id: 'fault-tree',
  purpose:
    'Fault tree: the top event, the AND / OR gates under it, down to the basic events (3 levels, at most 6 basic events). One level per step; the last step marks the smallest set of basic events that causes the top event. Same data as the Portal fault tree.',
  schema: z
    .object({
      top: faultSchema,
      cutLabel: label(4).default('Smallest cut set'),
    })
    .refine((d) => ftDepth(d.top) <= 3, 'At most 3 levels')
    .refine((d) => ftLeaves(d.top) <= 6, 'At most 6 basic events'),
  needsAssertion: true,
  parts: (d) => ftDepth(d.top) + 1,
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => {
    const depth = ftDepth(d.top);
    const leaves = ftLeaves(d.top);
    const slotW = W / leaves;
    const boxW = Math.min(300, slotW - 30);
    const boxH = 104;
    const levelH = H / depth;
    type Placed = { e: FaultEvent; level: number; cx: number; y: number; parent?: Placed };
    const placed: Placed[] = [];
    let slot = 0;
    const place = (e: FaultEvent, level: number, parent?: Placed): number => {
      const p: Placed = { e, level, cx: 0, y: level * levelH + 10, parent };
      placed.push(p);
      if (e.children?.length) {
        const xs = e.children.map((c) => place(c, level + 1, p));
        p.cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      } else p.cx = slotW * (slot++ + 0.5);
      return p.cx;
    };
    place(d.top, 0);
    const cut = new Set(minimalCutSets(toFt(d.top))[0] ?? []);
    const last = depth + 1;
    const gateY = (p: Placed) => p.y + boxH + 32;

    const svg: string[] = [];
    // Gates appear with their event; connectors to the level below appear with that level.
    for (const p of placed.filter((q) => q.e.children?.length)) {
      const st = p.level + 1;
      svg.push(
        `<g class="st-ft-gate" ${s(st, p.level === 0)} transform="translate(${r(p.cx)} ${r(gateY(p))})"><line x1="0" y1="-32" x2="0" y2="-28"/><path d="${GATE_PATH[p.e.gate ?? 'OR']}"/><text y="14">${p.e.gate}</text></g>`,
      );
    }
    for (let level = 1; level < depth; level++) {
      const at = placed.filter((q) => q.level === level);
      const st = level + 1;
      const paths = at.map((q) => `<path d="${elbowV(q.parent!.cx, gateY(q.parent!) + 28, q.cx, q.y)}" pathLength="1"/>`).join('');
      svg.push(`<g class="st-tl-ln" ${s(st)} ${ctx.motion.m(st, lineVerb(at.length + 1))}>${paths}</g>`);
    }
    const nodes = placed
      .map((p) => {
        const st = p.level + 1;
        const basic = !p.e.children?.length;
        const cls = `st-tl-node st-ft-ev${basic ? ' st-ft-basic' : ''}${basic && cut.has(p.e.id) ? ' st-tl-flag' : ''}${p.level === 0 ? ' st-tl-prob' : ''}`;
        return `<div class="${cls}" style="left:${px(p.cx - boxW / 2)};top:${px(p.y)};width:${px(boxW)};height:${boxH}px" ${s(st, p.level === 0)} ${ctx.motion.m(st, 'reveal')}><span class="st-tl-t">${ctx.log.t(st, p.e.label)}</span></div>`;
      })
      .join('');
    return `<div class="st-tl st-ft" style="height:${H + KEY}px">
      ${svgOpen}${svg.join('')}</svg>
      ${nodes}
      <div class="st-tl-end" ${s(last)}><span class="st-tl-key" ${ctx.motion.m(last, 'reveal')}><i></i>${ctx.log.t(last, d.cutLabel)}</span></div>
    </div>`;
  },
});

// ---------------------------------------------------------------------------
// flowchart

const flowNode = z.object({
  id: z.string().min(1),
  type: z.enum(['terminal', 'process', 'decision']),
  text: label(5),
  row: z.number().int().min(0).max(1).default(0),
  col: z.number().int().min(0).max(5).optional(),
});
const flowLink = z.object({ from: z.string().min(1), to: z.string().min(1), label: label(1).optional() });

export const flowchart = defineTemplate({
  id: 'flowchart',
  purpose:
    'Process flow chart: 3 to 7 shapes (start/end, step, decision) on one or two rows, left to right, linked by arrows. Decisions carry Yes / No labels. One shape per step. Without links, each shape links to the next. Same data as the Portal FLOWCHART tool.',
  schema: z
    .object({ nodes: z.array(flowNode).min(3).max(7), links: z.array(flowLink).max(10).optional() })
    .refine((d) => new Set(d.nodes.map((n) => n.id)).size === d.nodes.length, 'Node ids must be unique')
    .refine((d) => (d.links ?? []).every((l) => d.nodes.some((n) => n.id === l.from) && d.nodes.some((n) => n.id === l.to)), 'Every link must join two nodes'),
  needsAssertion: true,
  parts: (d) => d.nodes.length,
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => {
    // Grid: columns per row from col (or order within the row).
    const counters = [0, 0];
    const cells = d.nodes.map((n) => ({ n, row: n.row, col: n.col ?? counters[n.row]++ }));
    const cols = Math.max(...cells.map((c) => c.col)) + 1;
    const rows = Math.max(...cells.map((c) => c.row)) + 1;
    const colW = W / cols;
    const rowH = H / rows;
    const sz = (t: string) => (t === 'decision' ? { w: Math.min(280, colW - 40), h: 170 } : { w: Math.min(250, colW - 70), h: 120 });
    const geo = new Map(
      cells.map((c) => {
        const { w, h } = sz(c.n.type);
        const cx = colW * (c.col + 0.5);
        const cy = rowH * (c.row + 0.5);
        return [c.n.id, { cx, cy, w, h }];
      }),
    );
    const stepOf = new Map(d.nodes.map((n, i) => [n.id, i + 1]));
    const links = d.links ?? d.nodes.slice(1).map((n, i) => ({ from: d.nodes[i].id, to: n.id, label: undefined as string | undefined }));
    const arrows = links
      .map((l) => {
        const a = geo.get(l.from)!;
        const b = geo.get(l.to)!;
        const st = Math.max(stepOf.get(l.from)!, stepOf.get(l.to)!);
        let path: string;
        let lx: number;
        let ly: number;
        if (Math.abs(a.cy - b.cy) < 1) {
          const dir = b.cx > a.cx ? 1 : -1;
          const x1 = a.cx + (dir * a.w) / 2;
          const x2 = b.cx - (dir * b.w) / 2 - dir * 4;
          path = `M${r(x1)} ${r(a.cy)} H${r(x2)}`;
          lx = (x1 + x2) / 2;
          ly = a.cy - 30;
        } else {
          const dir = b.cy > a.cy ? 1 : -1;
          const y1 = a.cy + (dir * a.h) / 2;
          const y2 = b.cy - (dir * b.h) / 2 - dir * 4;
          path = Math.abs(a.cx - b.cx) < 1 ? `M${r(a.cx)} ${r(y1)} V${r(y2)}` : elbowV(a.cx, y1, b.cx, y2);
          lx = a.cx + 34;
          ly = a.cy + (dir * a.h) / 2 + 26;
        }
        const lab = l.label ? `<text class="st-fc-lab" x="${r(lx)}" y="${r(ly)}">${ctx.log.t(st, l.label)}</text>` : '';
        return `<g class="st-fc-link" ${s(st)}><path d="${path}" marker-end="url(#st-fc-arrow)"/>${lab}</g>`;
      })
      .join('');
    const shapes = d.nodes
      .map((n, i) => {
        const g = geo.get(n.id)!;
        const st = i + 1;
        const deco = n.type === 'decision' ? `<svg class="st-fc-dia" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,2 98,50 50,98 2,50"/></svg>` : '';
        return `<div class="st-fc-node st-fc-${n.type}" style="left:${px(g.cx - g.w / 2)};top:${px(g.cy - g.h / 2)};width:${px(g.w)};height:${px(g.h)}" ${s(st)} ${ctx.motion.m(st, 'reveal')}>${deco}<span class="st-tl-t">${ctx.log.t(st, n.text)}</span></div>`;
      })
      .join('');
    return `<div class="st-tl st-fc" style="height:${H}px">
      ${svgOpen}<defs><marker id="st-fc-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="12" markerHeight="12" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0 L12 6 L0 12 Z" fill="var(--s-ink)"/></marker></defs>${arrows}</svg>
      ${shapes}
    </div>`;
  },
});

// ---------------------------------------------------------------------------
// card-sort

export const cardSort = defineTemplate({
  id: 'card-sort',
  purpose:
    'Card sort: 2 to 4 labelled groups and 4 to 10 short cards (3 words max). Step 1 shows the groups and the unsorted pile; each next step moves one group\'s cards into place. Same data as the Portal CARD_SORT tool (answer key or a team\'s board).',
  schema: z
    .object({
      groups: z.array(z.object({ label: label(3), cards: z.array(label(3)).min(1).max(4) })).min(2).max(4),
      pileLabel: label(3).default('Cards to sort'),
    })
    .refine((d) => d.groups.reduce((n, g) => n + g.cards.length, 0) <= 10, 'At most 10 cards'),
  needsAssertion: true,
  parts: (d) => 1 + d.groups.length,
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => {
    // Pile order: a fixed interleave, so the pile does not read as the answer.
    const pile: { text: string; g: number }[] = [];
    const maxLen = Math.max(...d.groups.map((g) => g.cards.length));
    for (let k = 0; k < maxLen; k++) d.groups.forEach((g, gi) => g.cards[k] && pile.push({ text: g.cards[k], g: gi + 1 }));
    // The pile repeats the cards' words, so its text is left out of the word count.
    const pileHtml = pile.map((c) => `<span class="st-cs-card" data-g="${c.g}">${esc(c.text)}</span>`).join('');
    const cols = d.groups
      .map((g, i) => {
        const st = i + 2;
        return `<div class="st-cs-col">
          <div class="st-cs-h" ${s(1, true)}>${ctx.log.t(1, g.label)}</div>
          <div class="st-cs-stack" data-g="${i + 1}"${i === d.groups.length - 1 ? ' data-last' : ''} ${s(st)}>${g.cards.map((c) => `<span class="st-cs-card" ${ctx.motion.m(st, 'reveal')}>${ctx.log.t(st, c)}</span>`).join('')}</div>
        </div>`;
      })
      .join('');
    return `<div class="st-cs" style="--n:${d.groups.length}">
      <div class="st-cs-cols">${cols}</div>
      <div class="st-cs-pile" ${s(1, true)}><span class="st-cs-pl">${ctx.log.t(1, d.pileLabel)}</span><div class="st-cs-pc">${pileHtml}</div></div>
    </div>`;
  },
});

// ---------------------------------------------------------------------------
// data-chart

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

export const dataChart = defineTemplate({
  id: 'data-chart',
  purpose:
    'Data chart: a Pareto chart, histogram or bar chart with 3 to 8 bars. Pareto: bars, then the running total and the 80 % line, then the vital few. Bar and histogram: bars, then an optional highlighted bar. Same data as the Portal CHART tool.',
  schema: z.object({
    chartType: z.enum(['PARETO', 'HISTOGRAM', 'BAR']),
    yLabel: label(3).optional(),
    bars: z.array(z.object({ label: label(3), value: z.number().min(0) })).min(3).max(8),
    /** Bar or histogram: index of the bar to mark on the last step. */
    highlight: z.number().int().min(0).optional(),
    /** Pareto: the line for the last step. Default: "Vital few". */
    vitalLabel: label(3).default('Vital few'),
  }),
  needsAssertion: true,
  parts: (d) => (d.chartType === 'PARETO' ? 3 : d.highlight !== undefined ? 2 : 1),
  fullView: false,
  lastIsFull: true,
  render: (d, ctx) => {
    const pareto = d.chartType === 'PARETO';
    const value: ChartValue = { chartType: d.chartType, title: '', xLabel: '', yLabel: d.yLabel ?? '', mode: 'CATEGORIES', rows: d.bars, raw: [] };
    // Pareto order and shares from the shared package, as in the Portal.
    const series = pareto ? chartSeries(value) : { bars: d.bars.map((b) => ({ ...b, cumPct: 0, vital: false })), total: 0 };
    const bars = series.bars;
    const max = Math.max(1, ...bars.map((b) => b.value));
    const n = bars.length;
    const plotH = PLOT;
    const cols = bars
      .map((b, i) => {
        const hot = pareto ? b.vital : d.highlight === i;
        return `<div class="st-ch-col${hot ? ' st-tl-flag' : ''}">
          <span class="st-ch-v">${esc(fmt(b.value))}</span>
          <i class="st-ch-bar" style="height:${px((b.value / max) * plotH)}"></i></div>`;
      })
      .join('');
    const xs = bars.map((b) => `<span class="st-ch-x">${ctx.log.t(1, b.label)}</span>`).join('');
    let overlay = '';
    let markStep = 2;
    if (pareto) {
      const pts = bars.map((b, i) => `${r(((i + 0.5) / n) * W)} ${r(H - 110 - (b.cumPct / 100) * plotH)}`).join(' L');
      const y80 = r(H - 110 - 0.8 * plotH);
      overlay = `<g class="st-ch-cum" ${s(2)}><line class="st-ch-80" x1="0" y1="${y80}" x2="${W}" y2="${y80}"/><path d="M${pts}" pathLength="1" ${ctx.motion.m(2, 'draw')}/></g>`;
      markStep = 3;
    }
    const vital = pareto ? (series as ReturnType<typeof chartSeries>).vitalCount ?? 0 : 0;
    const mark =
      pareto || d.highlight !== undefined
        ? `<div class="st-tl-end" ${s(markStep)}><span class="st-tl-key" ${ctx.motion.m(markStep, 'reveal')}><i></i>${pareto ? ctx.log.t(markStep, `${d.vitalLabel}: ${vital} of ${n}`) : ctx.log.t(markStep, bars[d.highlight!]?.label ?? '')}</span></div>`
        : '';
    return `<div class="st-tl st-ch" style="height:${H + KEY}px;--n:${n}">
      ${d.yLabel ? `<span class="st-ch-y" ${s(1, true)}>${ctx.log.t(1, d.yLabel)}</span>` : ''}
      ${pareto ? `<span class="st-ch-80l" ${s(2)} style="top:${px(H - 110 - 0.8 * plotH - 40)}">80 %</span>` : ''}
      <div class="st-ch-plot" ${s(1, true)} ${ctx.motion.m(1, 'grow')}>${cols}</div>
      <div class="st-ch-xs" ${s(1, true)}>${xs}</div>
      ${svgOpen}${overlay}</svg>
      ${mark}
    </div>`;
  },
});

// ---------------------------------------------------------------------------
// action-plan

export const actionPlan = defineTemplate({
  id: 'action-plan',
  purpose:
    'Corrective action plan: 2 to 4 rows of root cause, corrective action, owner and due date (short). One row per step, then the full plan. Same data as the Portal CAP plan.',
  schema: z.object({
    rows: z
      .array(z.object({ cause: label(4), action: label(5), owner: label(2).optional(), due: label(2).optional() }))
      .min(2)
      .max(4),
    heads: z
      .object({ cause: label(2), action: label(2), owner: label(1), due: label(1) })
      .default({ cause: 'Root cause', action: 'Corrective action', owner: 'Owner', due: 'Due' }),
  }),
  needsAssertion: true,
  parts: (d) => d.rows.length,
  fullView: true,
  render: (d, ctx) => {
    const owner = d.rows.some((x) => x.owner);
    const due = d.rows.some((x) => x.due);
    const head = `<div class="st-ap-row st-ap-head" ${s(1, true)}><span>${ctx.log.t(1, d.heads.cause)}</span><span></span><span>${ctx.log.t(1, d.heads.action)}</span>${owner ? `<span>${ctx.log.t(1, d.heads.owner)}</span>` : ''}${due ? `<span>${ctx.log.t(1, d.heads.due)}</span>` : ''}</div>`;
    const rows = d.rows
      .map((row, i) => {
        const st = i + 1;
        return `<div class="st-ap-row" ${s(st)}>
          <span class="st-ap-c" ${ctx.motion.m(st, 'reveal')}>${ctx.log.t(st, row.cause)}</span>
          <i class="st-ap-arr" ${ctx.motion.m(st, 'draw')}></i>
          <span class="st-ap-a" ${ctx.motion.m(st, 'reveal')}>${ctx.log.t(st, row.action)}</span>
          ${owner ? `<span class="st-ap-o">${row.owner ? ctx.log.t(st, row.owner) : ''}</span>` : ''}${due ? `<span class="st-ap-d">${row.due ? ctx.log.t(st, row.due) : ''}</span>` : ''}
        </div>`;
      })
      .join('');
    const cols = ['1fr', '70px', '1.25fr', owner ? '250px' : '', due ? '190px' : ''].filter(Boolean).join(' ');
    return `<div class="st-ap" style="--cols:${cols}">${head}${rows}</div>`;
  },
});

// ---------------------------------------------------------------------------
// From Portal answers to slide data (limits match the schemas above)

export const fiveWhysFrom = (...a: Parameters<typeof fiveWhysToTeaching>) => {
  const t = fiveWhysToTeaching(a[0], { maxDepth: 5, maxNodes: 8, maxBranches: 3, ...a[1] });
  return { problem: t.problem, whys: t.whys };
};
export const faultTreeFrom = (root: FtNode) => ({ top: faultTreeToTeaching(root, { maxDepth: 3 }).top });
export const flowchartFrom = (...a: Parameters<typeof flowchartToTeaching>) => flowchartToTeaching(a[0], { maxNodes: 7, maxRows: 2, ...a[1] });
export const cardSortFrom = (...a: Parameters<typeof cardSortToTeaching>) => cardSortToTeaching(a[0], a[1], { maxGroups: 4, maxCards: 4, ...a[2] });
export const dataChartFrom = (...a: Parameters<typeof chartToTeaching>) => chartToTeaching(a[0], { maxBars: 8, ...a[1] });
export const actionPlanFrom = (...a: Parameters<typeof capPlanToTeaching>) => capPlanToTeaching(a[0], a[1], { maxRows: 4, ...a[2] });


// ---------------------------------------------------------------------------

export const TOOLS_CSS = `
/* course tool slides (templates/tools.ts) */
.st-tl{position:relative;width:${W}px;flex:none}
.st-tl-svg{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:visible}
.st-tl-ln{fill:none;stroke:var(--s-ink);stroke-width:${STAGE.stroke.branch}px;stroke-linecap:round;stroke-linejoin:round}
.st-tl-node{position:absolute;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:14px 20px;
  border:${STAGE.stroke.box}px solid var(--s-line);background:var(--s-card);border-radius:${STAGE.radius.box}px;
  transition:background-color ${STAGE.motion.enter}ms,border-color ${STAGE.motion.enter}ms,color ${STAGE.motion.enter}ms}
.st-wy-node{transform:translateY(-50%)}
.st-slide .st-wy-node.st-fut{transform:translateY(calc(-50% + ${STAGE.motion.rise}px))}
.st-still .st-slide .st-wy-node.st-fut{transform:translateY(-50%)}
.st-tl-k{font:600 22px/1 var(--s-font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--s-ink-muted)}
.st-tl-t{font:600 28px/1.15 var(--s-font-body)}
.st-tl-prob{background:var(--s-accent-fill);border-color:var(--s-accent-fill);color:var(--s-bg)}
.st-tl-prob .st-tl-k{color:var(--s-bg);opacity:.85}
.st-wy .st-tl-prob{transform:translateY(-50%)}
.st-slide .st-wy .st-tl-prob.st-fut{transform:translateY(calc(-50% + ${STAGE.motion.rise}px))}
.st-tl-end{position:absolute;left:0;right:0;bottom:0;height:${KEY - 16}px;align-items:flex-end;display:flex;justify-content:center}
.st-tl-key{display:flex;align-items:center;gap:14px;font:600 26px/1 var(--s-font-body);color:var(--s-ink)}
.st-tl-key i{display:block;width:36px;height:24px;border-radius:5px;background:var(--s-accent-fill)}
/* last step: flagged items fill, the rest step back */
.st-tl:has(.st-tl-end.st-act) .st-tl-node:not(.st-tl-flag):not(.st-tl-prob),
.st-tl:has(.st-tl-end.st-act) .st-ch-col:not(.st-tl-flag){opacity:${STAGE.steps.past}}
.st-tl:has(.st-tl-end.st-act) .st-tl-node.st-tl-flag{background:var(--s-accent-fill);border-color:var(--s-accent-fill);color:var(--s-bg)}
.st-tl:has(.st-tl-end.st-act) .st-tl-flag .st-tl-k{color:var(--s-bg)}
.st-tl:has(.st-tl-end.st-act) .st-ch-col.st-tl-flag .st-ch-bar{background:var(--s-accent-fill)}
/* fault tree */
.st-ft-ev{align-items:center;text-align:center;padding:10px 16px}
.st-ft-ev .st-tl-t{font-size:25px}
.st-ft-basic{border-radius:48px}
.st-ft-gate line{stroke:var(--s-ink);stroke-width:${STAGE.stroke.branch}px}
.st-ft-gate path{fill:var(--s-card);stroke:var(--s-ink);stroke-width:${STAGE.stroke.branch}px;stroke-linejoin:round}
.st-ft-gate text{font:600 18px var(--s-font-mono);fill:var(--s-ink);text-anchor:middle}
/* flow chart */
.st-fc-link path{fill:none;stroke:var(--s-ink);stroke-width:${STAGE.stroke.branch}px;stroke-linejoin:round}
.st-fc-lab{font:600 24px var(--s-font-body);fill:var(--s-accent)}
.st-fc-node{position:absolute;isolation:isolate;display:flex;align-items:center;justify-content:center;text-align:center;padding:12px 22px;
  border:${STAGE.stroke.box}px solid var(--s-ink);background:var(--s-card);border-radius:${STAGE.radius.box}px}
.st-fc-terminal{border-radius:999px;background:var(--s-accent-tint);border-color:var(--s-accent)}
.st-fc-decision{border:0;background:none;padding:28px 46px}
.st-fc-dia{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
.st-fc-dia polygon{fill:var(--s-card);stroke:var(--s-ink);stroke-width:${STAGE.stroke.box}px;vector-effect:non-scaling-stroke}
.st-fc-node .st-tl-t{font-size:27px}
.st-fc-decision .st-tl-t{font-size:25px}
/* card sort */
.st-cs{display:flex;flex-direction:column;gap:40px}
.st-cs-cols{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:28px;align-items:stretch}
.st-cs-col{display:flex;flex-direction:column;gap:14px;min-height:300px;border:${STAGE.stroke.box}px dashed var(--s-line);border-radius:${STAGE.radius.box}px;padding:18px}
.st-cs-h{font:600 calc(36px*var(--s-dscale))/1.05 var(--s-font-display);text-transform:var(--s-head-case);color:var(--s-accent);padding-bottom:10px;border-bottom:3px solid var(--s-accent-fill)}
.st-cs-stack{display:flex;flex-direction:column;gap:12px}
.st-cs-card{display:block;font:600 30px/1.15 var(--s-font-body);padding:12px 16px;background:var(--s-card);border:${STAGE.stroke.box}px solid var(--s-line);border-radius:${STAGE.radius.box}px;
  box-shadow:0 3px 0 var(--s-line);transition:opacity ${STAGE.motion.dim}ms,transform ${STAGE.motion.dim}ms}
.st-cs-pile{display:flex;align-items:center;gap:22px}
.st-cs-pl{font:600 22px/1.1 var(--s-font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--s-ink-muted);flex:none;width:150px}
.st-cs-pc{display:flex;flex-wrap:wrap;gap:12px}
.st-cs-pc .st-cs-card{font-size:24px;padding:8px 14px}
/* when the last group is placed, the empty pile steps back */
.st-cs:has(.st-cs-stack[data-last].st-act) .st-cs-pile{opacity:0}
${[1, 2, 3, 4].map((g) => `.st-cs:has(.st-cs-stack[data-g="${g}"]:is(.st-act,.st-past)) .st-cs-pc [data-g="${g}"]{opacity:0;transform:scale(.85)}`).join('\n')}
/* chart */
.st-ch-plot{position:absolute;left:0;right:0;top:${H - 110 - PLOT - 50}px;height:${PLOT + 50}px;display:grid;grid-template-columns:repeat(var(--n),1fr);align-items:end}
.st-ch-xs{position:absolute;left:0;right:0;top:${H - 110}px;height:110px;display:grid;grid-template-columns:repeat(var(--n),1fr);border-top:${STAGE.stroke.main}px solid var(--s-ink)}
.st-ch-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;padding:0 14px;transition:opacity ${STAGE.motion.dim}ms}
.st-ch-v{font:600 26px/1 var(--s-font-mono);margin-bottom:10px}
.st-ch-bar{display:block;width:100%;max-width:150px;background:var(--s-ink-muted);border-radius:${STAGE.radius.box}px ${STAGE.radius.box}px 0 0;transition:background-color ${STAGE.motion.enter}ms}
.st-ch-x{display:flex;align-items:flex-start;justify-content:center;text-align:center;padding:14px 8px 0;font:600 24px/1.1 var(--s-font-body)}
.st-ch-y{position:absolute;left:0;top:-14px;font:600 22px/1 var(--s-font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--s-ink-muted)}
.st-ch-cum path{fill:none;stroke:var(--s-accent);stroke-width:${STAGE.stroke.main}px;stroke-linejoin:round}
.st-ch-80{stroke:var(--s-accent);stroke-width:2px;stroke-dasharray:10 8;opacity:.8}
.st-ch-80l{position:absolute;right:0;font:600 24px/1 var(--s-font-mono);color:var(--s-accent)}
/* action plan */
.st-ap{display:flex;flex-direction:column;gap:18px}
.st-ap-row{display:grid;grid-template-columns:var(--cols);align-items:center;gap:0 20px}
.st-ap-head span{font:600 22px/1 var(--s-font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--s-ink-muted);padding:0 4px}
.st-ap-c,.st-ap-a{font:600 30px/1.15 var(--s-font-body);padding:20px 22px;border:${STAGE.stroke.box}px solid var(--s-line);background:var(--s-card);border-radius:${STAGE.radius.box}px}
.st-ap-a{border-color:var(--s-accent);background:var(--s-accent-tint)}
.st-ap-arr{display:block;height:${STAGE.stroke.main}px;background:var(--s-ink);position:relative}
.st-ap-arr::after{content:'';position:absolute;right:-2px;top:50%;border:10px solid transparent;border-left:14px solid var(--s-ink);border-right:0;transform:translateY(-50%)}
.st-ap-o,.st-ap-d{font:500 28px/1.15 var(--s-font-body);padding:0 6px}
.st-ap-d{font-family:var(--s-font-mono);font-size:26px}
`;
