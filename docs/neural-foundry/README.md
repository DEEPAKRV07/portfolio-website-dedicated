# Neural Foundry — Phase 2 local preview

Phase 1 is closed with **12 PASS, 3 PARTIAL, 0 FAIL** in its [preserved handoff](phase1/RESULTS.md). The owner later authorized **Phase 2 only**. The real XOR neural experiment is implemented in the isolated development entry; unit tests (52/52), full browser regression (68/68) and both builds pass. See [Phase 2 scope and evidence](PHASE_2.md). Phase 3 and later work remain outside the authorization pending the owner's visual review.

## Run locally

From `D:\Portfolio-V3`, run `npm run dev -- --host 127.0.0.1 --port 5173` and open:

- [Neural Foundry development entry](http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/overview)
- [Phase 1 evidence board](http://127.0.0.1:5173/portfolio-website-dedicated/docs/neural-foundry/phase1/index.html)
- [Existing production application](http://127.0.0.1:5173/portfolio-website-dedicated/)

`npm run build` still builds the original application and legacy entry. `npm run build:foundry` builds only `foundry.html` into `dist/foundry-phase2`; `npm run preview:foundry` serves that isolated build on port 4175. Neither build changes hosting, and nothing has been deployed.

## Current slice

The original procedural rover navigates safe routes through arrival, the Kaatchi workstation and a neural-lab architectural blockout. The Kaatchi PC exposes the published case study and real website with honest preview states. One data-driven system powers desktop, tablet, mobile and reading mode. A separate test fixture demonstrates a second workstation without renderer edits.

The 2–4–4–1 XOR experiment is Phase 2 and is powered by a real numerical Worker. The remaining developer scenarios and all six project stations are Phase 3; dedicated Experience and separate Education are Phase 4; authenticated Studio is Phase 5. The supplied project has no walkthrough, screenshots or source repository URL. No such media or backend capability is fabricated.

## Architecture and provenance

- `src/foundry/data.js`: adapter over published records; places, docks, walkways, content relationships and preview capabilities.
- `navigation.js`: validated routes, swept clearance, deterministic planning and journey events.
- `geometry.js` / `world.js`: procedural factories, batched rendering, measured bounds, camera ownership and resource lifecycle.
- `app.js` / `preview.js`: accessible navigation, panels, screen activation and constrained third-party preview.
- `tests/foundry-fixtures/`: clearly labelled test content, excluded from the public seed and build.

The unchanged production baseline is `b24b577`; the approved specification baseline is `9e4c0b7`. Earlier [audit](AUDIT.md), [Revision 2 response](REVISION_2.md), [Phase 0 review board](review.html) and [concept image](spatial-concept.png) are historical planning material, not Phase 1 runtime evidence.

The user reattached [this visual reference](reference-context-2026-11-02.png) on 2 November 2026 for continuity: architectural warmth, layered workstations, clear computation bench and an original rover. It is concept context, not a screenshot of the current runtime or authorization to implement later phases. Its SHA-256 is `7cb5fce4c1d028ca15776404591f252504d769ac5231fd2c365266de0ec1c061`.
