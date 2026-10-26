export const meta = {
  name: 'dribbble-trend-flash',
  description: 'Flash: analyze ~40 recent Dribbble shots, synthesize 2 directions, one critique, build 2 prototypes with a screenshot self-check',
  whenToUse: 'After select_shots.py wrote a manifest of ~40 shots and a shared data file exists',
  phases: [
    { title: 'Analyze', detail: '4 agents × 10 shots' },
    { title: 'Synthesize', detail: 'trends + 2 directions' },
    { title: 'Critique', detail: 'one adversarial pass' },
    { title: 'Build', detail: 'one prototype per direction, screenshot self-check' },
  ],
}

// args: { manifest, count, product, rejected: [..], wants, constraints?, dataFile,
//         outDir, shotsDir, shotScript, repo (folder with playwright), states: ["home","detail",...] }
const A = args
const CONTEXT = `Product: ${A.product}
The user REJECTED: ${(A.rejected || []).map((r, i) => `(${i + 1}) ${r}`).join(' ')}
The user wants: ${A.wants}
${A.constraints ? `Verified constraints: ${A.constraints}` : ''}`

const SHOTS = { type: 'object', properties: { shots: { type: 'array', items: { type: 'object', properties: {
  rank: { type: 'integer' }, concept: { type: 'string', description: 'same name for shots of the same project' },
  kind: { type: 'string', enum: ['web_app', 'web_landing', 'mobile_app', 'illustration', 'other'] },
  palette: { type: 'string' }, typography: { type: 'string' }, layout: { type: 'string' },
  signature_moves: { type: 'array', items: { type: 'string' } },
  modernness: { type: 'integer', minimum: 1, maximum: 5 }, fit: { type: 'integer', minimum: 1, maximum: 5 } },
  required: ['rank', 'concept', 'kind', 'palette', 'typography', 'layout', 'signature_moves', 'modernness', 'fit'] } } }, required: ['shots'] }
const SYN = { type: 'object', properties: {
  trends: { type: 'array', items: { type: 'string' }, description: '4-6 trends, each "name — n/N concepts — exemplar ranks"' },
  anti_trends: { type: 'array', items: { type: 'string' } },
  directions: { type: 'array', items: { type: 'object', properties: {
    key: { type: 'string', description: 'kebab-case file key' }, name: { type: 'string' }, brief: { type: 'string', description: 'buildable brief: hex palette, Google Fonts + weights, layout of each state, hero element, domain feel, motion' },
    refs: { type: 'array', items: { type: 'integer' } } }, required: ['key', 'name', 'brief', 'refs'] } } },
  required: ['trends', 'anti_trends', 'directions'] }
const CRIT = { type: 'object', properties: {
  fixes: { type: 'array', items: { type: 'object', properties: { direction: { type: 'string' }, fix: { type: 'string' } }, required: ['direction', 'fix'] } },
  too_close_to_rejected: { type: 'array', items: { type: 'string' } }, verdict: { type: 'string' } },
  required: ['fixes', 'too_close_to_rejected', 'verdict'] }
const BUILT = { type: 'object', properties: { file: { type: 'string' }, screenshots: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' }, known_issues: { type: 'array', items: { type: 'string' } } },
  required: ['file', 'screenshots', 'summary', 'known_issues'] }

phase('Analyze')
const SIZE = 10
const batches = Array.from({ length: Math.ceil(A.count / SIZE) }, (_, i) => ({ from: i * SIZE + 1, to: Math.min(A.count, (i + 1) * SIZE) }))
const parts = await parallel(batches.map((b) => () => agent(
  `${CONTEXT}\nVisual trend research. Read ${A.manifest}; take ranks ${b.from}..${b.to}; open EACH image with Read and fill one object per shot. Be concrete (hex, type style). modernness 5 = this year's best.`,
  { label: `analyze ${b.from}-${b.to}`, phase: 'Analyze', schema: SHOTS, effort: 'low' })))
const shots = parts.filter(Boolean).flatMap((p) => p.shots)
log(`${shots.length}/${A.count} shots analyzed`)

phase('Synthesize')
const syn = await agent(
  `${CONTEXT}\nPer-shot analysis of ${shots.length} recent Dribbble shots (manifest ${A.manifest}; open 4-6 exemplar images with Read before deciding).
Count trends by distinct concept, not by shot; a shot is either a trend exemplar or an anti-trend example, never both. Do not copy one reference's exact hex values or copy text: adapt. Then exactly 2 DIRECTIONS, clearly different from each other and from every rejected mockup, each with a different hero element, buildable in HTML/CSS with Google Fonts, respecting the verified constraints. States to design: ${A.states.join(', ')}.
${JSON.stringify(shots)}`,
  { label: 'synthesize', phase: 'Synthesize', schema: SYN })

phase('Critique')
const crit = await agent(
  `${CONTEXT}\nAdversarial critic. Recount the trends by concept against the data, then for each direction give concrete fixes: vague or unbuildable parts, bad fit for the product, anything that would feel like a rejected mockup, contrast and language/typography issues. Default to skepticism.
Report: ${JSON.stringify(syn)}\nData: ${JSON.stringify(shots)}`,
  { label: 'critique', phase: 'Critique', schema: CRIT })

phase('Build')
const built = await parallel(syn.directions.map((d) => () => agent(
  `${CONTEXT}
Build ONE self-contained interactive HTML prototype at ${A.outDir}/${d.key}.html (vanilla JS + CSS, Google Fonts allowed). States by URL hash: ${A.states.map((s) => '#' + s).join(', ')}; listen to hashchange. Content from ${A.dataFile} (real values exact, illustrative values labelled). Desktop 1440×900 first, must not break at 1024. Respect prefers-reduced-motion; AA contrast. Implement the motion in the brief.
Direction "${d.name}":
${d.brief}
Apply the critique fixes that concern this direction: ${JSON.stringify(crit)}
Must not resemble: ${(A.rejected || []).join(' | ')}
Open reference images ranks ${d.refs.join(', ')} from ${A.manifest} with Read before designing.
Then from ${A.repo} (mkdir -p ${A.shotsDir}) screenshot every state:
${A.states.map((s) => `node ${A.shotScript} "${A.outDir}/${d.key}.html#${s}" ${A.shotsDir}/${d.key}-${s}.png 1440 900`).join('\n')}
Open each screenshot with Read, fix visible defects once, re-shoot, and report.`,
  { label: `build ${d.key}`, phase: 'Build', schema: BUILT })))

return { analyzed: shots.length, trends: syn.trends, anti_trends: syn.anti_trends, critique: crit, prototypes: built.filter(Boolean) }
