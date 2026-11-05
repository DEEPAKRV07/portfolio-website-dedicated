# Neural Foundry — Phase 1 evidence and handoff

5 November 2026. Post-Phase 1 independent review and acceptance closure. The original production application, content records, build entries and hosting configuration are unchanged. No deployment was performed. Phase 2 has not started.

Implementation commit: **`c749e558ab8442bc1fb5d31e6f358abd01164705`** on `codex/neural-foundry-phase1`, based on the approved Revision 2 specification at `9e4c0b7611fb46ab2ce3167d02437b72bc72811f`. The initial evidence handoff is `28bf0a5`; this review is committed separately after it. Open [the working slice](http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/overview) or [the evidence board](index.html). The runtime is genuine Three.js geometry with UI-driven navigation; these screenshots are captures of that runtime.

## Results against all 15 approved checks

**12 PASS, 3 PARTIAL, 0 FAIL.** Independent revalidation confirms the Phase 1 slice is ready for final owner acceptance. The remaining PARTIALs are cross-origin preview confirmation, owner-supplied media/source links, and the untested physical-phone performance gate. This is not a production-release certification.

| Check | Result | Application evidence and practical limits |
| --- | --- | --- |
| P1-01 — Isolation | PASS | New `foundry.html`, `src/foundry/` and opt-in build configuration only. The old main/legacy entries, production config, dependencies, public files, content and deployment workflows have an empty diff against the approved baseline. Both builds pass; old behavior regressions pass. |
| P1-02 — Rover and routes | PASS | Real arrival → Kaatchi → lab → arrival movement and exact final docking poses: [journeys](journeys.json), [video](interaction-tour.webm). Swept-route tests cover every movement step. [Geometry clearance](geometry-clearance.json) verifies actual station bounds inside exclusions and a 0.56 m navigation radius enclosing the measured 0.545 m turning envelope. Unreachable routes produce the direct-content error state without moving through furniture. |
| P1-03 — Interrupted journeys | PASS | [Interruption/history/orientation evidence](interruptions.json), [real background-tab pause](tab-background.json), and [tour steps](interaction-tour.json). Rapid changes invalidate the previous journey; reselecting is idempotent; Skip arrives once; Back restores the previous destination. Visibility plus focus-loss handling freezes the real rover and prevents elapsed-time jumps. |
| P1-04 — Camera ownership | PASS | Browser tests exercise real canvas picking, drag/orbit, zoom, reset and keyboard camera input; [additional controls evidence](extra-controls.json) verifies right-drag pan and actual two-finger pinch. Manual input releases follow-camera control. Station frames use measured geometry; phone overview fits the interactive station cluster. Dragging does not select a station; active-screen input suspends camera controls. |
| P1-05 — Mouse, keyboard and touch | PASS | All destinations exercised with pointer, keyboard and touch. Touch gesture events verify orbit, drag rejection and actual page scrolling after leaving camera mode. Controls have visible states and 48 px minimum targets. Travel has Skip and destination exits. Axe checks pass at the tested sizes; this does not certify every assistive technology/browser. |
| P1-06 — Kaatchi activation | PASS | Docking opens the published record. Screen activation/exit, responsive shell, actual technology stack and independent case-study scrolling pass. [Actual remote link inspection](live-preview.json) verifies the supplied website opens and exiting removes the frame. No portfolio record was rewritten. |
| P1-07 — Preview states | PARTIAL | **Application state handling and fallback PASS.** Real cross-origin fixtures exercise loading, trusted ready, unconfirmed, blocked, timeout, retry, offline and teardown, with at most one iframe. A forged readiness message is rejected; a delayed real iframe load times out without overwriting the timeout on late arrival. The actual Kaatchi page renders but supplies no cooperative readiness handshake, so its state remains honestly unconfirmed. Browser security deliberately hides some cross-origin failure details; the parent cannot reliably distinguish network failure from an embed policy block. See [MDN's iframe documentation](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe). The supplied external website action and readable project fallback work. |
| P1-08 — Media honesty | PARTIAL | **Missing-media behavior PASS.** No supplied walkthrough, project screenshot set or source-repository URL exists in the record. No fake Play/source control or successful-media claim was added. Remote-page QA screenshots in this folder are evidence, not invented project media. |
| P1-09 — Portfolio pathways | PASS | Real journey IDs produce destination-selected → portfolio-pathways-changed → travel-started → station-arrived → station-activated. Kaatchi highlights only its published Frontend Developer engagement and JavaScript relation; Overview clears them. Walkways, semantic relations and the unimplemented numerical system are distinct. No loss, probability, training or neuron-value fiction is displayed. |
| P1-10 — Data-only extension | PASS | [Fixture evidence](fixture-extension.json) and [screenshot](fixture-desktop.png). One data function adds a record, workstation preset, dock, split walkway and semantic edge. The shared renderer navigates, docks and opens its screen/fallback without a fixture branch. Invalid references, collisions, widths, unreachable docks and unsupported actions are rejected. The fixture is excluded from the public seed and isolated build inputs. |
| P1-11 — Fallback and motion | PASS | System reduced motion and manual motion-off finish travel immediately. Forced WebGL failure exposes the same record/destinations in [reading mode](webgl-fallback.png). The lab is explicitly architectural Phase 1 work; the numerical experiment is labelled Phase 2. |
| P1-12 — Responsive visuals | PASS | Latest screenshots inspected at 1440×960, 768×1024, 390×844, 320×720 and 844×390; no page overflow or clipped reading controls in those views. The 320 px overview was corrected after inspection. [Native Edge 200% zoom](browser-zoom-200.png) was verified on 30 October; the final 720×480 reflow suite was rerun on 5 November. Native zoom and viewport emulation are identified separately. |
| P1-13 — Resources/performance | PARTIAL | The corrected three-run CPU/network-throttled phone-emulation capture meets the 33.3 ms p95 frame reference and transfer/geometry budgets; no optimization that sacrifices quality was justified. [Renderer recreation](resource-lifecycle.json) remains bounded. A physical Android/iPhone was unavailable, so the physical-device criterion is unverified and remains PARTIAL. These emulated results are not real-device FPS. |
| P1-14 — Runtime quality | PASS | 44 unit tests, 21 Foundry browser tests, 17 existing public-app/Studio regressions and both builds pass. The browser tests exercise the live rover, screens, iframes and controls. Required assets load; deliberately blocked remote fixtures are isolated from runtime-error checks. Existing and Foundry large-chunk warnings are documented below. |
| P1-15 — Reviewable handoff | PASS | Implementation and review commits, changed-file summary, actual screenshots, UI-driven interaction video, machine-readable traces, measurement conditions and remaining owner inputs are supplied. Work stops at Phase 1 for final owner review. |

## Screenshots and interaction evidence

| Viewport | Overview | Kaatchi | Lab |
| --- | --- | --- | --- |
| Desktop 1440×960 | [Capture](desktop-overview.png) | [Capture](desktop-kaatchi.png) | [Capture](desktop-lab.png) |
| Tablet 768×1024 | [Capture](tablet-overview.png) | [Capture](tablet-kaatchi.png) | [Capture](tablet-lab.png) |
| Phone 390×844 | [Capture](mobile-overview.png) | [Capture](mobile-kaatchi.png) | [Capture](mobile-lab.png) |
| Small phone 320×720 | [Capture](small-mobile-overview.png) | [Capture](small-mobile-kaatchi.png) | [Capture](small-mobile-lab.png) |
| Landscape 844×390 | [Capture](landscape-overview.png) | [Capture](landscape-kaatchi.png) | [Capture](landscape-lab.png) |
| 720×480 reflow | [Capture](zoom-equivalent-overview.png) | [Capture](zoom-equivalent-kaatchi.png) | [Capture](zoom-equivalent-lab.png) |

Full-page captures include content below the viewport; the corresponding `*-world.png` files isolate the actual canvas region. [Interaction recording](interaction-tour.webm) shows travel, docking, screen activation, interruption, Skip and Back using ordinary UI controls. [Actual Kaatchi frame](kaatchi-real-frame.png) and [preview shell](kaatchi-preview-shell.png) document the external-site inspection, separately from controlled fixtures.

## Measured performance and test conditions

Windows, Ryzen 5 6600H; Edge 156.0.4314.58, headless, actual renderer **AMD Radeon via ANGLE/D3D11**. The host also has an RTX 3050, but these runs did not use it. Three cold browser contexts per profile, HTTP cache disabled; OS/shader caches can be warm on repeats.

| Measurement | Desktop: 1440×960, DPR 1, 10 Mbps / 100 ms | Phone emulation: 390×844, device DPR 2 capped at 1.25, 4 Mbps / 150 ms, 4× CPU throttle |
| --- | --- | --- |
| DOM content mark / first contentful paint | 0.295–0.300 / 0.368–0.556 s | 0.538–0.608 / 0.856–1.064 s |
| WebGL world ready / fonts ready | 0.802–0.825 / 0.983–1.684 s | 2.059–2.543 / 2.439–3.496 s |
| Initial encoded transfer | 244,434 bytes (0.244 MB) | 244,434 bytes (0.244 MB) |
| Visible draw calls | 53 | 27 |
| Triangles submitted | 62,874 including shadow pass | 31,324 |
| Estimated textures including desktop shadow allocation | 17 MiB | 9 MiB |
| p95 observed frame interval across three travel samples | 6.2–16.6 ms | 12.3–17.6 ms |
| Frame samples retained per run | 600 each | 356–394 each |
| Application exceptions / failed required asset responses | 0 | 0 |

The corrected runs meet the 33.3 ms frame reference in both profiles, and first contentful paint is below 1.1 seconds in the phone-emulated profile. The earlier phone p95 of 36.5–54.6 ms and 2.823–3.668-second heading observation were produced by the prior harness repeatedly polling an expensive scene snapshot while measuring the same main thread; the heading value also included Playwright scheduling rather than actual paint. The pre-correction values remain in [the preserved record](performance-pre-review-method-fix.json), not silently discarded. The revised harness records browser paint timing and in-page marks, waits for travel to dock, lets the camera settle, and samples the runtime once. No implementation performance change was needed based on this corrected capture. The physical-phone gate remains untested, so P1-13 stays PARTIAL. Emulation values must not be advertised as Android FPS or production-device certification.

The raw [final measurements](performance.json) include viewport, device scale, network/CPU throttling, browser version, paint timings, actual renderer string, frame samples, resource counts and HTTP response status. These are local laboratory runs, not a physical-phone or cross-browser certification.

Earlier measurements are retained: [before font optimization](performance-before-font-optimization.json), [first final-build run](performance-first-final-run.json), and [before adaptive resolution](performance-before-adaptive.json). One cold phone-emulation run observed content at 4.15 s, beyond the 3.5 s target. Repeated phone frame times also varied beyond the 33.3 ms reference threshold. No outlier was silently removed to claim a clean performance pass.

The fonts now total 68 KB, down from 279 KB, using unmodified official Latin WOFF2 files with bundled licenses. Static geometry is batched by material. Desktop shadows use one 1024² map; phone shadows are disabled. DPR is capped at 1.5/1.25 and reduces toward 1 under sustained frame pressure. Only one external preview loads after an explicit request. Renderer disposal/recreation preserved geometry and texture counts; this is bounded lifecycle evidence, not a long-duration browser-heap proof.

`npm run build` reports the existing shared GLTF/Three chunk above Vite's 500 KB warning threshold. The opt-in Foundry build also reports its approximately 579 KB raw / 147 KB gzip Three.js world chunk. The initial observed transfer remains below the 1.5 MB budget; warnings were not suppressed.

## Changed-file map and reproduction

### Post-Phase 1 review changes

- `src/foundry/preview.js`: classify only verifiable iframe states. A loaded cross-origin page without the trusted readiness protocol remains unconfirmed; no unreliable iframe error handler claims to detect a remote network or policy failure. Timed-out loads remain timed out if the frame arrives late.
- `tests/foundry.spec.js`: exercise a delayed cross-origin fixture, and verify the real background-tab pause/resume by measuring foreground movement against elapsed time rather than a fragile browser-focus-event ordering assumption.
- `tests/foundry-measure.mjs`: remove repeated geometry snapshots during frame sampling; record browser paint, DOM, WebGL and font-ready timings; sample camera once after settle; label camera error in world units.
- `tests/foundry-live-preview.mjs`, `tests/foundry-tour.mjs`: inspect the supplied live Kaatchi destination and record the actual iframe state with the honest fallback.
- `docs/neural-foundry/phase1/RESULTS.md`, `index.html`, `browser-tests.*`, `regression-tests.*`, `performance*`, `live-preview.json`, `tab-background.json`, `extra-controls.json`, other viewport/resource/journey evidence, and `docs/screenshots/*`: refreshed review results, measures, traces, board and runtime captures.

- `foundry.html`, `vite.foundry.config.js`: separate development entry and validation build, including font-license output.
- `src/foundry/data.js`, `navigation.js`: published-content adapter, independent data contracts, validation, route planning, rover movement and typed events.
- `src/foundry/geometry.js`, `world.js`: original procedural rover/workstation/lab/room, material batching, measured bounds, camera controls, picking, responsive quality and cleanup.
- `src/foundry/app.js`, `preview.js`, `dom.js`, `main.js`, `style.css`, `assets/`: one accessible responsive application, constrained preview states, fonts and licensing.
- `tests/foundry.test.js`, `foundry.spec.js`, `foundry-fixtures/`: numerical geometry/route checks, actual browser interactions and isolated fixtures.
- `tests/foundry-measure.mjs`, `foundry-live-preview.mjs`, `foundry-tour.mjs`: reproducible measurement, actual external-site inspection and interaction recording.
- `tests/foundry-extra-controls.mjs`: real pan/pinch, adaptive-DPR stress, evidence-link and video-playback checks. Under 12× CPU stress, the phone renderer actually reduced its DPR to 1; this stress run is separate from the baseline performance measurements.
- `docs/neural-foundry/`: approval-status updates and this evidence packet. Historical Phase 0 concept assets remain historical; no production source or record is changed.

From `D:\Portfolio-V3`:

```powershell
npm test
npm run build
npx vite build --config vite.foundry.config.js
npm run dev -- --host 127.0.0.1 --port 5173
# In another terminal, with the dev server running:
$env:TEST_BASE_URL='http://127.0.0.1:5173/portfolio-website-dedicated/'
npx playwright test tests/foundry.spec.js
node tests/foundry-live-preview.mjs
# One-time video dependency, kept on D with the project:
$env:PLAYWRIGHT_BROWSERS_PATH='D:\Portfolio-V3\node_modules\.cache\ms-playwright'
npx playwright install ffmpeg
node tests/foundry-tour.mjs
node tests/foundry-extra-controls.mjs
# Run a separate built preview on 4175 before measurement:
# npx vite preview --config vite.foundry.config.js --port 4175
node tests/foundry-measure.mjs
```

Run browser suites and measurements sequentially. Concurrent Playwright runners share the repository's test-output directory and invalidate orderly evidence collection. Logs and structured reports in this folder record the actual executed subset and results.

Evidence logs: [unit tests](unit-tests.txt), [Foundry browser tests](browser-tests.txt), [old-app/editor regressions](regression-tests.txt), [production build](production-build.txt), [isolated build](isolated-build.txt). The 17-case regression suite covers Home cancellation, delayed deep links, desktop/laptop/tablet/mobile layouts, search/keyboard/reading/resume, WebGL fallback/legacy routes, touch navigation, Studio graph editing, project-skill relationships, keyboard accessibility, and saved graph-layer persistence. It uses isolated browser test storage; it is not proof of a configured secure backend.

## Remaining owner inputs and approval boundary

- A real midrange Android and/or iPhone test is still needed to close P1-13; Safari/Firefox and physical touch hardware are not certified by these Edge runs.
- Kaatchi's embed policy/availability is externally controlled. A cooperative readiness message from the website would be required for a trusted automatic ready state; the original website action and project-reading fallback already work.
- The owner can provide (1) genuine Kaatchi project screenshots with captions/alt text, (2) an actual walkthrough/demo video or hosted media URL, and (3) the public source repository URL if it may be shared. These are absent from the published record, and no substitutes were invented. The unrelated verification screenshot is not presented as Kaatchi media.
- The current scene is the approved Phase 1 spatial slice. Numerical computation, developer actors, the other five complete workstations, dedicated Experience and separate Education views, and the secure Studio are not implemented in it. The existing portfolio still retains its full content.
- The [concept image reattached on 2 November](../reference-context-2026-11-02.png) is retained as visual context. Phase 1's surrounding architecture is a blockout; it does not claim the final material, lighting, landscaping or image fidelity of that concept. Those visual details remain part of later world completion/polish.
- Phase 5 shared editing requires a real backend and verified authentication/authorization. The user previously chose to document setup rather than provide a Supabase project. No mock CMS is advertised as secure.
- [Polyfork was assessed on a need basis](ASSET_DECISIONS.md). No asset dependency was justified for this slice, so none was imported.

After explicit approval, **Phase 2 only** would add the reviewed 2–4–4–1 XOR model, deterministic forward/backward traces, finite-difference gradient checks, bounded worker training, truthful parameter/activation displays and accessible inspection. That work has not begun. This handoff requests review of Phase 1; it grants no deployment or later-phase authorization.
