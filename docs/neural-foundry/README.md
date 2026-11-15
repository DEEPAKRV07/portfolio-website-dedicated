# Neural Foundry

Neural Foundry is the new, isolated 3D portfolio experience. It has its own architectural world, rover, monitor workstations, portfolio navigation, neural experiment and developer workspace. It does not mount the old dark-green neural graph or its renderer inside the new world.

## Open the current local experience

Run `npm run dev:foundry` from `D:\Portfolio-V3`. Open [the workshop](http://127.0.0.1:5175/portfolio-website-dedicated/) or [Foundry Content Studio](http://127.0.0.1:5175/portfolio-website-dedicated/foundry.html?studio). The Studio can save a local draft, preview it in the workshop, and return to the published portfolio. The separate `npm run dev` command still serves the original production entry.

## Implemented local slices

- **Phase 1:** procedural rover, safe route planning, docking, interruptions, Back, Overview and Skip travel; complete Kaatchi workstation; accessible reading and WebGL fallback.
- **Phase 2:** numerical 2–4–4–1 XOR model with worker-backed forward calculation, gradients, replay and opt-in training. Portfolio relationships remain separate from numerical weights and physical walkways.
- **Phase 3:** shared project workstation for all six published projects, full case-study records displayed on the PC screen, responsive preview states, and honest missing-media fallbacks; simulated developer scenarios.
- **Phase 4:** About, Skills, Experience, Education and Contact destinations within the same world. Experience and Education remain distinct sections; the neural lab is an optional side destination.
- **Content editing:** Foundry consumes the same published content data as the existing editor. Local editing/publication is browser-local. Shared secure editing is not enabled because no Supabase project was supplied.

Evidence and screenshots are kept in [Phase 1](phase1/RESULTS.md), [Phase 2](PHASE_2.md), [Phase 3](phase3/) and [Phase 4](phase4/). Phase 1 results are a historical handoff; later work continued under the owner's subsequent direction.

## Build and test

```powershell
npm test
npm run test:e2e -- --workers=1
npm run build
npm run build:foundry
npm run preview:foundry
```

The original application builds to `dist/`. The isolated Foundry preview builds to `dist-foundry/`. The Foundry build does not change hosting or the original entry. Vite currently reports large-chunk warnings for the Three.js world and existing GLTF/PDF loaders; these are build warnings, not proof of a measured runtime failure.

## Secure publishing boundary

No Supabase project exists. See [content and publishing setup](../DATA_AND_PUBLISHING.md) for the documented owner authentication, RLS, storage and cross-browser acceptance steps. Mocked integration tests do not verify a live backend. Do not describe the local Content Studio as shared or securely published until those live checks pass.

The original production app and deployment remain unchanged. No release has been published.
