# Example: flash run for a recipe app

This is the output of the flash skill's first end-to-end test (2026-10-26). The test product is **Tarifçe**, a Turkish recipe-sharing web app. All data is sample data (`data.json`).

## Input
- **Rejected work:** a white card grid with a filter sidebar, and a dark food-delivery look.
- **Wish:** warm, appetizing, search-first, one focus per screen.
- **Constraint:** no food photography.

## Pipeline
4 Dribbble searches → 40 newest shots → 4 analysis agents → synthesis → critique → 2 prototypes with a screenshot self-check. 8 agents, about 15 minutes.

## Prototypes
Open the HTML files in a browser. Switch states with `#home`, `#results` and `#detail`.

| File | Direction |
|---|---|
| `sicak-tezgah-cumle.html` | **Sıcak Tezgah:** tomato field. Search is a sentence with highlighted ingredients. Tilted recipe card, cook mode. |
| `sofra-tabak-glyph.html` | **Sofra Haritası:** cream paper. Each recipe gets a plate glyph drawn from its ingredients instead of a photo. |

Screenshots of each state at 1440×900 are in `shots/`.

## Known limits
- The data has a detail page for only one recipe.
- Search returns the same 6 results for any query.
