# Neural Foundry — Phase 1 handoff

The user approved Revision 2 and authorized **Phase 1 only**. Independent post-implementation review is complete: **12 PASS, 3 PARTIAL, 0 FAIL**, ready for final owner acceptance. Read the [updated results and evidence](phase1/RESULTS.md), the preserved [15 acceptance criteria](PHASE_1.md), and the [implementation contract](SPECIFICATION.md). Phase 2 is not started and requires explicit approval after review.

## Run locally

From `D:\Portfolio-V3`, run `npm run dev -- --host 127.0.0.1 --port 5173` and open:

- [Neural Foundry development entry](http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/overview)
- [Phase 1 evidence board](http://127.0.0.1:5173/portfolio-website-dedicated/docs/neural-foundry/phase1/index.html)
- [Existing production application](http://127.0.0.1:5173/portfolio-website-dedicated/)

`npm run build` still builds the original application and legacy entry. Opt in to the separate Foundry validation build with `npx vite build --config vite.foundry.config.js`. It writes `dist/foundry-phase1`; preview it with `npx vite preview --config vite.foundry.config.js --port 4175`. It has not been deployed. Build the ordinary app before the isolated build if running both: the normal build empties `dist`.

## Current slice

The original procedural rover navigates safe routes through arrival, the Kaatchi workstation and a neural-lab architectural blockout. The Kaatchi PC exposes the published case study and real website with honest preview states. One data-driven system powers desktop, tablet, mobile and reading mode. A separate test fixture demonstrates a second workstation without renderer edits.

The four lab frames are architectural only. XOR computations belong to Phase 2; developer scenarios and six projects to Phase 3; dedicated Experience and separate Education to Phase 4; authenticated Studio to Phase 5. The supplied project has no walkthrough, screenshots or source repository URL. No such media or backend capability is fabricated.

## Architecture and provenance

- `src/foundry/data.js`: adapter over published records; places, docks, walkways, content relationships and preview capabilities.
- `navigation.js`: validated routes, swept clearance, deterministic planning and journey events.
- `geometry.js` / `world.js`: procedural factories, batched rendering, measured bounds, camera ownership and resource lifecycle.
- `app.js` / `preview.js`: accessible navigation, panels, screen activation and constrained third-party preview.
- `tests/foundry-fixtures/`: clearly labelled test content, excluded from the public seed and build.

The unchanged production baseline is `b24b577`; the approved specification baseline is `9e4c0b7`. Earlier [audit](AUDIT.md), [Revision 2 response](REVISION_2.md), [Phase 0 review board](review.html) and [concept image](spatial-concept.png) are historical planning material, not Phase 1 runtime evidence.

The user reattached [this visual reference](reference-context-2026-11-02.png) on 2 November 2026 for continuity: architectural warmth, layered workstations, clear computation bench and an original rover. It is concept context, not a screenshot of the current runtime or authorization to implement later phases. Its SHA-256 is `7cb5fce4c1d028ca15776404591f252504d769ac5231fd2c365266de0ec1c061`.
