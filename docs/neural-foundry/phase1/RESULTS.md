# Neural Foundry — Phase 1 evidence and handoff

2 November 2026. Phase 1 implementation only. The original production application, content records, build entries and hosting configuration are unchanged. No deployment was performed. Phase 2 has not started.

Implementation commit: **`c749e558ab8442bc1fb5d31e6f358abd01164705`** on `codex/neural-foundry-phase1`, based on the approved Revision 2 specification at `9e4c0b7611fb46ab2ce3167d02437b72bc72811f`. The handoff commit adds this report and the captured evidence on top of that implementation.

Open [the working slice](http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/overview) or [the evidence board](index.html). The runtime is genuine Three.js geometry with UI-driven navigation; these screenshots are captures of that runtime.

## Results against all 15 approved checks

**12 PASS, 3 PARTIAL, 0 FAIL.** The functional slice is ready for review. Optional media, cooperative live-embed confirmation and physical-phone performance remain incomplete; this is not a production-release certification.

| Check | Result | Application evidence and practical limits |
| --- | --- | --- |
| P1-01 — Isolation | PASS | New `foundry.html`, `src/foundry/` and opt-in build configuration only. The old main/legacy entries, production config, dependencies, public files, content and deployment workflows have an empty diff against the approved baseline. Both builds pass; old behavior regressions pass. |
| P1-02 — Rover and routes | PASS | Real arrival → Kaatchi → lab → arrival movement and exact final docking poses: [journeys](journeys.json), [video](interaction-tour.webm). Swept-route tests cover every movement step. [Geometry clearance](geometry-clearance.json) verifies actual station bounds inside exclusions and a 0.56 m navigation radius enclosing the measured 0.545 m turning envelope. Unreachable routes produce the direct-content error state without moving through furniture. |
| P1-03 — Interrupted journeys | PASS | [Interruption/history/orientation evidence](interruptions.json), [real background-tab pause](tab-background.json), and [tour steps](interaction-tour.json). Rapid changes invalidate the previous journey; reselecting is idempotent; Skip arrives once; Back restores the previous destination. Visibility plus focus-loss handling freezes the real rover and prevents elapsed-time jumps. |
| P1-04 — Camera ownership | PASS | Browser tests exercise real canvas picking, drag/orbit, zoom, reset and keyboard camera input; [additional controls evidence](extra-controls.json) verifies right-drag pan and actual two-finger pinch. Manual input releases follow-camera control. Station frames use measured geometry; phone overview fits the interactive station cluster. Dragging does not select a station; active-screen input suspends camera controls. |
| P1-05 — Mouse, keyboard and touch | PASS | All destinations exercised with pointer, keyboard and touch. Touch gesture events verify orbit, drag rejection and actual page scrolling after leaving camera mode. Controls have visible states and 48 px minimum targets. Travel has Skip and destination exits. Axe checks pass at the tested sizes; this does not certify every assistive technology/browser. |
| P1-06 — Kaatchi activation | PASS | Docking opens the published record. Screen activation/exit, responsive shell, actual technology stack and independent case-study scrolling pass. [Actual remote link inspection](live-preview.json) verifies the supplied website opens and exiting removes the frame. No portfolio record was rewritten. |
| P1-07 — Preview states | PARTIAL | **State handling and fallback PASS.** Real cross-origin fixtures exercise loading, trusted ready, unconfirmed, blocked, timeout, retry, offline and teardown, with at most one iframe. A forged readiness message is rejected. The actual Kaatchi page was inspected separately and rendered, but supplies no cooperative readiness handshake; the application accurately retains an unconfirmed/timeout state. Future third-party policy/availability cannot be guaranteed. |
| P1-08 — Media honesty | PARTIAL | **Missing-media behavior PASS.** No supplied walkthrough, project screenshot set or source-repository URL exists in the record. No fake Play/source control or successful-media claim was added. Remote-page QA screenshots in this folder are evidence, not invented project media. |
| P1-09 — Portfolio pathways | PASS | Real journey IDs produce destination-selected → portfolio-pathways-changed → travel-started → station-arrived → station-activated. Kaatchi highlights only its published Frontend Developer engagement and JavaScript relation; Overview clears them. Walkways, semantic relations and the unimplemented numerical system are distinct. No loss, probability, training or neuron-value fiction is displayed. |
| P1-10 — Data-only extension | PASS | [Fixture evidence](fixture-extension.json) and [screenshot](fixture-desktop.png). One data function adds a record, workstation preset, dock, split walkway and semantic edge. The shared renderer navigates, docks and opens its screen/fallback without a fixture branch. Invalid references, collisions, widths, unreachable docks and unsupported actions are rejected. The fixture is excluded from the public seed and isolated build inputs. |
| P1-11 — Fallback and motion | PASS | System reduced motion and manual motion-off finish travel immediately. Forced WebGL failure exposes the same record/destinations in [reading mode](webgl-fallback.png). The lab is explicitly architectural Phase 1 work; the numerical experiment is labelled Phase 2. |
| P1-12 — Responsive visuals | PASS | Latest screenshots inspected at 1440×960, 768×1024, 390×844, 320×720 and 844×390; no page overflow or clipped reading controls in those views. The 320 px overview was corrected after inspection. [Native Edge 200% zoom](browser-zoom-200.png) was verified on 30 October; the final 720×480 reflow suite was rerun on 2 November. Native zoom and viewport emulation are identified separately. |
| P1-13 — Resources/performance | PARTIAL | Calls, triangles, transfer and estimated textures are within the recorded budgets. [Repeated visits and renderer recreation](resource-lifecycle.json) retain bounded resource counts. Desktop measurements and CPU-throttled phone-emulation measurements are preserved below. Phone performance is variable; no physical midrange Android/iPhone test was available. Do not claim the physical-phone FPS gate passed. |
| P1-14 — Runtime quality | PASS | 44 unit tests, 20 Foundry browser tests, 8 selected existing-app/editor regressions and both builds pass. The tests exercise live controllers/iframes, not mock interactions. Required built assets return successfully. Deliberately blocked remote fixtures are isolated from application-error checks. Existing and Foundry large-chunk warnings are documented below. |
| P1-15 — Reviewable handoff | PASS | Exact source commit, changed-file map, actual screenshots, UI-driven interaction video, machine-readable traces, measurement conditions and all partial dependencies are supplied. Work stops at Phase 1 for user review. |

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
| Observed usable content | 0.389–0.440 s | 2.823–3.668 s |
| World and fonts available | 1.020–1.747 s | 2.883–3.745 s |
| Initial encoded transfer | 244,413 bytes (0.244 MB) | 244,413 bytes (0.244 MB) |
| Visible draw calls | 53 | 27 |
| Triangles submitted | 62,874 including shadow pass | 31,324 |
| Estimated textures including desktop shadow allocation | 17 MiB | 9 MiB |
| p95 observed frame interval across each travel sample | 13.0 / 6.3 / 16.2 ms | 54.6 / 37.0 / 36.5 ms |
| Frame samples retained per run | 600 | 356 / 394 / 384 |
| Application exceptions / failed required asset responses | 0 | 0 |

Resource budgets and the desktop frame target pass. **The final phone-emulated frame samples exceed 33.3 ms, and one content observation exceeds 3.5 s.** Earlier runs were faster, so further profiling under controlled load is required; the favorable runs are not a substitute for these results. P1-13 remains PARTIAL, and the physical-phone gate is also untested. These figures must not be advertised as actual Android FPS or production performance acceptance.

The raw [final measurements](performance.json) include viewport, device scale, network/CPU throttling, browser version, paint timings, actual renderer string, frame samples, resource counts and HTTP response status. These are local laboratory runs, not a physical-phone or cross-browser certification. Conservative heading-observation time includes automation scheduling; browser paint timestamps are also preserved instead of substituting a more favorable metric.

Earlier measurements are retained: [before font optimization](performance-before-font-optimization.json), [first final-build run](performance-first-final-run.json), and [before adaptive resolution](performance-before-adaptive.json). One cold phone-emulation run observed content at 4.15 s, beyond the 3.5 s target. Repeated phone frame times also varied beyond the 33.3 ms reference threshold. No outlier was silently removed to claim a clean performance pass.

The fonts now total 68 KB, down from 279 KB, using unmodified official Latin WOFF2 files with bundled licenses. Static geometry is batched by material. Desktop shadows use one 1024² map; phone shadows are disabled. DPR is capped at 1.5/1.25 and reduces toward 1 under sustained frame pressure. Only one external preview loads after an explicit request. Renderer disposal/recreation preserved geometry and texture counts; this is bounded lifecycle evidence, not a long-duration browser-heap proof.

`npm run build` reports the existing shared GLTF/Three chunk above Vite's 500 KB warning threshold. The opt-in Foundry build also reports its approximately 579 KB raw / 147 KB gzip Three.js world chunk. The initial observed transfer remains below the 1.5 MB budget; warnings were not suppressed.

## Changed-file map and reproduction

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

Evidence logs: [unit tests](unit-tests.txt), [Foundry browser tests](browser-tests.txt), [old-app/editor regressions](regression-tests.txt), [production build](production-build.txt), [isolated build](isolated-build.txt). The eight regression checks cover Home cancellation, delayed deep links, search/keyboard/reading/resume, WebGL fallback/legacy routes, Studio skill relationships, keyboard accessibility, and saved graph-layer persistence/export. They use isolated browser test storage; they are not proof of a configured secure backend.

## Dependencies and the next approval boundary

- Physical-phone testing and further performance tuning remain necessary before a production performance claim. Safari/Firefox and physical touch hardware are not certified by these Edge runs.
- Kaatchi's embed policy/availability is externally controlled. A cooperative handshake would be needed for a trusted automatic ready state. Actual walkthrough/screenshots/source links must be supplied before those optional capabilities can be completed.
- The current scene is the approved Phase 1 spatial slice. Numerical computation, developer actors, the other five complete workstations, dedicated Experience and separate Education views, and the secure Studio are not implemented in it. The existing portfolio still retains its full content.
- The [concept image reattached on 2 November](../reference-context-2026-11-02.png) is retained as visual context. Phase 1's surrounding architecture is a blockout; it does not claim the final material, lighting, landscaping or image fidelity of that concept. Those visual details remain part of later world completion/polish.
- Phase 5 shared editing requires a real backend and verified authentication/authorization. The user previously chose to document setup rather than provide a Supabase project. No mock CMS is advertised as secure.
- [Polyfork was assessed on a need basis](ASSET_DECISIONS.md). No asset dependency was justified for this slice, so none was imported.

After explicit approval, **Phase 2 only** would add the reviewed 2–4–4–1 XOR model, deterministic forward/backward traces, finite-difference gradient checks, bounded worker training, truthful parameter/activation displays and accessible inspection. That work has not begun. This handoff requests review of Phase 1; it grants no deployment or later-phase authorization.
