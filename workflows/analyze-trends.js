export const meta = {
  name: 'dribbble-trend-analysis',
  description: 'Analyze recent Dribbble shots in parallel, synthesize trends and 3 design directions, adversarially critique them',
  phases: [
    { title: 'Analyze', detail: 'one agent per batch of shots: per-shot visual analysis' },
    { title: 'Synthesize', detail: 'trend report + 3 design directions' },
    { title: 'Critique', detail: 'adversarial recount, feasibility and closeness-to-rejected check' },
  ],
}

// args: { manifest, count, batchSize?, product, rejected: string[], wants, constraints? }
//   manifest  — manifest.json from scripts/select_shots.py (entries: rank, file, alt, title?)
//   product   — what is being designed (surfaces, data it shows, platform, language)
//   rejected  — one line per mockup the user already rejected and WHY
//   wants     — the user's own answers (what failed, first screen, what gives the domain feel)
//   constraints — verified facts the directions must respect (asset sizes, missing data fields…)
const A = args
const SIZE = A.batchSize || 10
const CONTEXT = `
Product being designed: ${A.product}
The user REJECTED these earlier mockups:
${(A.rejected || []).map((r, i) => `(${i + 1}) ${r}`).join('\n')}
What the user wants (their own answers): ${A.wants}
${A.constraints ? `Verified constraints: ${A.constraints}` : ''}`

const SHOT = {
  type: 'object',
  properties: {
    shots: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          rank: { type: 'integer' }, file: { type: 'string' },
          kind: { type: 'string', enum: ['web_app', 'web_landing', 'mobile_app', 'illustration', 'branding', 'other'] },
          concept: { type: 'string', description: 'short name of the project/series this shot belongs to (same name for several shots of one concept)' },
          theme: { type: 'string', enum: ['dark', 'light', 'mixed'] },
          palette: { type: 'string', description: 'dominant colours with approximate hex' },
          typography: { type: 'string' },
          layout: { type: 'string' },
          domain_elements: { type: 'array', items: { type: 'string' } },
          signature_moves: { type: 'array', items: { type: 'string' }, description: '1-4 concrete techniques that make it look current' },
          modernness: { type: 'integer', minimum: 1, maximum: 5 },
          fit: { type: 'integer', minimum: 1, maximum: 5, description: 'fit for the product above' },
          note: { type: 'string' },
        },
        required: ['rank', 'file', 'kind', 'concept', 'theme', 'palette', 'typography', 'layout', 'domain_elements', 'signature_moves', 'modernness', 'fit', 'note'],
      },
    },
  },
  required: ['shots'],
}
const SYN = {
  type: 'object',
  properties: {
    trends: { type: 'array', items: { type: 'object', properties: {
      name: { type: 'string' }, description: { type: 'string' },
      prevalence: { type: 'string', description: 'count of distinct CONCEPTS showing it / relevant concepts' },
      avg_modernness: { type: 'number' }, exemplar_ranks: { type: 'array', items: { type: 'integer' } }, relevance: { type: 'string' },
    }, required: ['name', 'description', 'prevalence', 'avg_modernness', 'exemplar_ranks', 'relevance'] } },
    anti_trends: { type: 'array', items: { type: 'string' }, description: 'common but low-modernness patterns that explain why the rejected mockups felt old' },
    directions: { type: 'array', items: { type: 'object', properties: {
      name: { type: 'string' }, one_liner: { type: 'string' }, why_current: { type: 'string' }, differs_from_rejected: { type: 'string' },
      palette: { type: 'string' }, typography: { type: 'string', description: 'Google Fonts or system fonts with weights' },
      screens: { type: 'string', description: 'concrete layout of every key screen' }, hero: { type: 'string', description: 'the signature hero treatment — must differ between directions' },
      domain_feel: { type: 'string' }, motion: { type: 'string' }, exemplar_ranks: { type: 'array', items: { type: 'integer' } }, risks: { type: 'string' },
    }, required: ['name', 'one_liner', 'why_current', 'differs_from_rejected', 'palette', 'typography', 'screens', 'hero', 'domain_feel', 'motion', 'exemplar_ranks', 'risks'] } },
    summary: { type: 'string' },
  },
  required: ['trends', 'anti_trends', 'directions', 'summary'],
}
const CRIT = {
  type: 'object',
  properties: {
    trend_issues: { type: 'array', items: { type: 'string' } },
    direction_issues: { type: 'array', items: { type: 'object', properties: { direction: { type: 'string' }, issue: { type: 'string' }, fix: { type: 'string' } }, required: ['direction', 'issue', 'fix'] } },
    too_close_to_rejected: { type: 'array', items: { type: 'string' } },
    feasibility_claims_to_probe: { type: 'array', items: { type: 'string' }, description: 'assumptions about assets/data/fonts that must be verified before building' },
    missed_trends: { type: 'array', items: { type: 'string' } },
    verdict: { type: 'string' },
  },
  required: ['trend_issues', 'direction_issues', 'too_close_to_rejected', 'feasibility_claims_to_probe', 'missed_trends', 'verdict'],
}

phase('Analyze')
const batches = Array.from({ length: Math.ceil(A.count / SIZE) }, (_, i) => ({ from: i * SIZE + 1, to: Math.min(A.count, (i + 1) * SIZE) }))
const parts = await parallel(batches.map(b => () => agent(
  `${CONTEXT}
You are a senior product designer doing visual trend research. Read the JSON manifest at ${A.manifest}; take entries with rank ${b.from}..${b.to}. Open EACH image with the Read tool ("alt"/"title" are the shot's title and tags — text is not evidence, look at the image).
Fill one object per shot: concrete and visual (hex colours, type styles, layout). "concept" groups shots of the same project/series (several shots are often the same concept shown on different screens). Modernness: 5 = this year's best work, 1 = dated template. Never skip an entry; unreadable → kind "other", note "unreadable".`,
  { label: `analyze ${b.from}-${b.to}`, phase: 'Analyze', schema: SHOT },
)))
const shots = parts.filter(Boolean).flatMap(p => p.shots)
log(`${shots.length}/${A.count} shots analyzed`)

phase('Synthesize')
const syn = await agent(
  `${CONTEXT}
Per-shot analysis of ${shots.length} recent Dribbble shots (higher rank = newer). Open exemplar images (the "file" paths) with Read before describing any trend or direction.
1. 6–10 TRENDS: count prevalence by distinct CONCEPT (a series counts once), give avg modernness and 2–5 exemplar ranks, say how it applies to the product.
2. ANTI-TRENDS: frequent but low-modernness patterns — these explain why the rejected mockups felt old.
3. Exactly 3 DISTINCT directions, each clearly different from every rejected mockup and from each other, each with a DIFFERENT hero treatment, concrete enough to build an HTML prototype from your text alone. Respect the verified constraints.
4. Short summary.
Per-shot data:
${JSON.stringify(shots)}`,
  { label: 'synthesize', phase: 'Synthesize', schema: SYN },
)

phase('Critique')
const crit = await agent(
  `${CONTEXT}
You are an adversarial design critic. Default to skepticism. Open exemplar images with Read.
- Recount every trend from the per-shot data by distinct concept; flag inflated counts, wrong exemplars, false superlatives.
- Per direction: vague, inconsistent, unbuildable with HTML/CSS + Google Fonts, bad for the product's real data density, or likely to feel like a rejected mockup → concrete fix.
- Flag directions that share the same hero or skeleton.
- List feasibility claims that must be probed before building (asset sizes/transparency, data fields that may not exist, font glyph coverage for the UI language).
- List important trends the report missed.
Report:
${JSON.stringify(syn)}
Per-shot data:
${JSON.stringify(shots)}`,
  { label: 'critique', phase: 'Critique', schema: CRIT },
)

return { shots_analyzed: shots.length, synthesis: syn, critique: crit, shots }
