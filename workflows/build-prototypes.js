export const meta = {
  name: 'trend-direction-prototypes',
  description: 'Build one HTML prototype per design direction in parallel, self-check with screenshots, critique independently, fix',
  phases: [
    { title: 'Build', detail: 'one agent per direction writes a multi-state HTML prototype' },
    { title: 'Self-check', detail: 'screenshot every state, fix visible defects' },
    { title: 'Critique', detail: 'independent design director vs brief, rejected mockups, references' },
    { title: 'Fix', detail: 'apply must-fix items, final screenshots' },
  ],
}

// args: { repo, outDir, dataFile, refsDir, shotScript, shotsDir, product, rejected: string[], wants,
//         states: string[], interactions, requirements, directions: [{ key, file, refs, brief }] }
//   repo        — cwd for the screenshot script (must resolve playwright)
//   states      — hash states every prototype must render, e.g. ["home","results","detail"]
//   interactions— how states connect (Enter → #results, click → #detail …)
//   requirements— product-specific hard rules (UI language, asset facts, data rules)
//   directions  — revised after the analysis critique; refs = "ranks 3, 40, 112"
const A = args
const COMMON = (d) => `
You are building a high-fidelity, interactive HTML design prototype.
Product: ${A.product}
HARD REQUIREMENTS
- ONE self-contained HTML file at ${A.outDir}/${d.file}. Vanilla JS + CSS; Google Fonts <link> allowed; no other external JS/CSS.
- States by URL hash: ${A.states.map(s => '#' + s).join(', ')} (default #${A.states[0]}). Listen to hashchange so a direct load of file#state renders it. Interactions: ${A.interactions}
- Data: read ${A.dataFile} and inline what you need. Real values stay exact; illustrative values are labelled subtly.
- ${A.requirements}
- Desktop 1440×900 primary; must not break at 1024 wide. prefers-reduced-motion respected. Body text WCAG AA.
- Single clear focus per screen. Motion as described in the brief, tasteful not gimmicky.
- Must NOT resemble any rejected mockup:
${A.rejected.map((r, i) => `  (${i + 1}) ${r}`).join('\n')}
- What the user wants: ${A.wants}
- Quality bar: a current top Dribbble shot built for real, not a template. Alignment, spacing rhythm, type scale, tabular numerals.
DIRECTION BRIEF
${d.brief}
Reference images — open each with Read before designing: ${d.refs} (files in ${A.refsDir}, named NNN-<id>.webp or .jpg, NNN = zero-padded rank).`

const shots = (d, suffix) => A.states.map(s =>
  `node ${A.shotScript} "${A.outDir}/${d.file}#${s}" ${A.shotsDir}/${d.key}-${s}${suffix}.png 1440 900`).join('\n')

const REPORT = { type: 'object', properties: {
  file: { type: 'string' }, screenshots: { type: 'array', items: { type: 'string' } },
  summary: { type: 'string' }, known_issues: { type: 'array', items: { type: 'string' } },
}, required: ['file', 'screenshots', 'summary', 'known_issues'] }
const CRIT = { type: 'object', properties: {
  must_fix: { type: 'array', items: { type: 'string' } }, should_fix: { type: 'array', items: { type: 'string' } },
  resembles_rejected: { type: 'string' }, wow: { type: 'integer', minimum: 1, maximum: 5 }, fit: { type: 'integer', minimum: 1, maximum: 5 },
  verdict: { type: 'string' },
}, required: ['must_fix', 'should_fix', 'resembles_rejected', 'wow', 'fit', 'verdict'] }

return await pipeline(
  A.directions,
  d => agent(`${COMMON(d)}\nWrite the file, then report briefly (empty screenshots array).`,
    { label: `build ${d.key}`, phase: 'Build', schema: REPORT }),
  (built, d) => agent(`${COMMON(d)}
The prototype exists. Verify and polish it. From ${A.repo} (mkdir -p ${A.shotsDir} first):
${shots(d, '')}
Each command prints page errors as JSON. Open every screenshot with Read: overlaps, clipped text, broken images, empty states, low contrast, misalignment, template look, brief violations. Fix, re-shoot, repeat until all states look finished. Also shoot the busiest state at 1024 768 and fix breakage.
Previous notes: ${JSON.stringify(built)}`,
    { label: `self-check ${d.key}`, phase: 'Self-check', schema: REPORT }),
  (checked, d) => agent(`You are a demanding design director. Product: ${A.product}
The user rejected: ${A.rejected.join(' | ')}. The user wants: ${A.wants}
Brief: ${d.brief}
Open with Read: the screenshots ${(checked && checked.screenshots || []).join(', ') || `${A.shotsDir}/${d.key}-*.png`} and the references ${d.refs} in ${A.refsDir}. You may read ${A.outDir}/${d.file}.
Be adversarial: MUST-FIX (bugs, brief violations, resemblance to rejected mockups, weak hierarchy, cheap details, language typos, wrong data) and SHOULD-FIX polish. Score wow and fit honestly.`,
    { label: `critique ${d.key}`, phase: 'Critique', schema: CRIT }),
  (crit, d) => agent(`${COMMON(d)}
A design director reviewed ${A.outDir}/${d.file}. Apply ALL must-fix items and the should-fix items that improve it without bloat:
${JSON.stringify(crit)}
Then from ${A.repo}:
${shots(d, '-final')}
Open them with Read and fix anything still wrong. Return the final screenshot paths.`,
    { label: `fix ${d.key}`, phase: 'Fix', schema: REPORT }).then(r => ({ key: d.key, file: d.file, critique: crit, final: r })),
)
