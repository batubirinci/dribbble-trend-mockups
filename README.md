# dribbble-trend-mockups

A Claude Code skill. When design mockups get rejected as "dated" or "generic", it:
1. collects 100+ recent Dribbble shots with Hasat,
2. analyzes them with parallel agents,
3. synthesizes trends and three design directions,
4. has an adversarial critic review them,
5. builds one interactive HTML prototype per direction and has each one critiqued.

## Install

```bash
git clone https://github.com/batubirinci/dribbble-trend-mockups ~/.claude/skills/dribbble-trend-mockups
```

Restart Claude Code, then invoke it with `/dribbble-trend-mockups <what you are designing>`. You can also say something like "these mockups feel dated, pull current designs from Dribbble".

## Flash version

`flash/` is a smaller, faster variant of the same skill: 4–5 searches, 40 shots, 2 directions and 8 agents in a single workflow. The critique pass is kept. Install it next to the main skill:

```bash
ln -s ~/.claude/skills/dribbble-trend-mockups/flash ~/.claude/skills/dribbble-trend-mockups-flash
```

Invoke it with `/dribbble-trend-mockups-flash <what you are designing>`.

## Requirements

- **[Hasat](https://github.com/batubirinci/hasat):** the MCP server and its Chrome extension, used to collect the shots.
- **Python 3.**
- **Node, plus `playwright` in the project:** used for prototype screenshots.
- **Image resizing (optional):** `cwebp` (libwebp, keeps WebP, smallest) or macOS `sips` (JPEG). Without either, the originals are used.

## Contents

- `SKILL.md`: the flow, pitfalls and common mistakes.
- `scripts/select_shots.py`: selects the newest shots from the Hasat exports and writes a manifest.
- `scripts/mockup-shot.mjs`: takes a screenshot of each prototype state.
- `workflows/analyze-trends.js`, `workflows/build-prototypes.js`: workflow scripts for parallel analysis and prototyping.

## Example

`examples/flash-tarifce/`: output of a flash test run (two prototypes + screenshots) for a recipe app.
