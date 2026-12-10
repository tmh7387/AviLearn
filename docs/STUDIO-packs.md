# AviLearn Studio: theme packs and industry packs

Stage code: `avilearn-app/src/lib/stage/packs/`.
Roadmap: "AviLearn Studio — Strategy and Roadmap", phase A.

A deck sets two packs:

```json
{ "theme": "nav-chart", "vertical": "aviation" }
```

- The **theme pack** is the brand. It sets colours, fonts, heading case and the org, product and portal names.
- The **industry pack** (vertical) sets which domain templates a deck can use and adds voice rules for that industry.
- Core templates work with every pack.

## Packs today

| Pack | Kind | Use |
|---|---|---|
| `nav-chart` | Theme | Aviation Synergy courses. Default |
| `studio-neutral` | Theme | Test theme. Proves that the brand is a setting |
| `aviation` | Industry | Owns `phase-of-flight` (the 5 Portal phases, A to B, any topic). Default |
| `general` | Industry | Core templates only |
| `medical` | Industry | `clinical-pathway`, `sbar-handover`, `dose-check`, `anatomy-callout`, `procedure-checklist`. Patient data check. Clinical reviewer signs off |
| `hospitality` | Industry | `guest-journey`, `service-recovery`, `service-dialogue`, `role-play-brief`. Room inspections use the core `checklist`. Personal data check. Training manager signs off |

## Add a theme pack

1. Copy `STUDIO_NEUTRAL` in `packs/themes.ts`. Give it a new `id`.
2. Set `modes.light` and `modes.dark`. Each text colour (`ink`, `inkMuted`, `accent`) must reach 4.5:1 on `bg`. The test checks this.
3. Set `fonts` and one Google Fonts `googleHref`.
4. Set `displayScale` below 1 when the display font is wider than Barlow Condensed. `studio-neutral` uses 0.72.
5. Set `org`, `product`, `portal`, `markIcon`, `headingCase` and `ornament`.
6. Add it to `THEME_PACKS`.
7. Run `npm run test:stage`, `npm run stage:build` and `npm run stage:check`.

## Add an industry pack

1. Add a `VerticalPack` in `packs/verticals.ts`: `id`, `name`, `contentBy`, `templates`, `voice`, `sampleNotice`, `brief`.
2. Domain templates go in `templates/<pack>.ts`, with their CSS in `<PACK>_CSS`. Add the ids to `TEMPLATE_IDS` in `schema.ts`, the templates to `ALL` and the CSS to `PACK_CSS` in `templates/index.ts`. The compiler rejects a domain template in any other pack.
3. Add voice rules only for words that are wrong in that industry. Add `terms` for the industry's own words that the core rules would flag (hospitality: "guest journey").
4. Set `reviewerRole` (the customer's sign-off role) and `dataChecks` (`patient-data` or `personal-data`).
5. Write the `brief`: the conversion rules the AI content developer follows for this industry (what never to change, how to map source material to templates, image licences, who owns accuracy).
6. Add the pack to `VERTICAL_PACKS`.
7. Make one test deck with SAMPLE text only (`sample: true`) in `samples/<pack>.ts` and add it to `SAMPLE_DECKS`.

## Framework rules (customer-expert packs)

The compiler checks these for every pack with `contentBy: 'customer-expert'`:

| Rule | Level | What it checks |
|---|---|---|
| `privacy` | Error | On-screen text and notes against the pack's `dataChecks`: names with a title, emails, phone and card numbers; for `patient-data` also dates of birth, record numbers, full dates and bed or ward |
| `licence` | Error | Every image used has a `credit` |
| `review` | Release blocker | `sample: true` decks never release. Packs with a `reviewerRole` need `review.signedOffAt` |
| SAMPLE notice | Display | `sample: true` shows the pack's `sampleNotice` in every slide footer |

`canRelease(compiled)` in `compiler.ts` returns `{ ok, blockers }`. The package, video and publish scripts do not call it yet.

## Content rule outside aviation (Anthony, 12 Nov 2026)

- Aviation Synergy writes aviation content only.
- For medical, hospitality and other industries, we build the framework only: packs, templates, checks and a test deck.
- Customer experts write or convert their own content. Set `contentBy: 'customer-expert'`.
- Test decks for these industries use SAMPLE dummy text. They teach nothing.
