# Neural Foundry — proposed implementation contract

30 October 2026 · Revision 1 · **Phase 0 review, awaiting approval for implementation**

This document replaces the former visual direction. The delivered review board and concept image illustrate a proposed world. They do not represent implemented simulation, live project embeds or secure cloud editing. The existing application stays at its preserved checkpoint until this specification is approved.

## 1. Experience and art direction

Deepak's portfolio becomes an explorable computational workshop: one continuous architectural space where visitors inspect an actual small neural experiment, discover real projects at workstations, open a simulated developer bench, and browse professional history. Content remains immediately reachable through accessible navigation; exploring the room is a richer way to reach it, not a prerequisite.

The attached drawing suggests a shared demonstration space with a visible computation. Translate that principle into a clear room, an exposed processing bench and useful work surfaces. Do not copy its composition literally. Do not reuse the old root-and-spokes layout, green/black palette, metallic circular hubs, Deltha typography or detached hero column.

**Proposed visual system:** warm porcelain and pale terrazzo, ink-blue structural frames, cobalt active states, copper connection details, frosted acrylic partitions and dark readable monitor interiors. A diffuse skylight and one directional key create grounded shadows. Roughness, bevels, recessed panels and cable channels supply detail; bloom and floating particles are not the design foundation.

| Token | Proposed value / role |
| --- | --- |
| Canvas / room | `#F2EEE6`, warm ivory |
| Elevated surface | `#FCFAF6`, ceramic white |
| Text / structure | `#182238`, ink navy |
| Secondary text | `#4E596B`, slate |
| Action / selection | `#365BD6`, cobalt; paired with outline/icon/text |
| Secondary signal | `#AA5834`, copper; paired with sign/dash encoding |
| Copper text | `#884323`; darker text counterpart on ivory surfaces |
| Divider | `#C8C5BF`; not used for body text |
| Display | Space Grotesk, moderate weight, sentence case |
| Body | IBM Plex Sans, minimum 16 px in reading panels |
| Numbers / code | IBM Plex Mono, tabular numerical presentation |

Self-host a minimal licensed font subset after approval; keep the font licenses. The review board uses system fonts until that implementation. [Space Grotesk source](https://github.com/floriankarsten/space-grotesk) and [IBM Plex source](https://github.com/IBM/plex) establish the proposed families. Verify final contrast in the rendered UI; the palette table is not an accessibility pass.

Use an 8 px spacing base, 48 px primary targets, 16–24 px panel padding and bounded reading widths. Titles remain typography in the DOM. World labels use projected DOM controls with collision handling, not baked text in GLBs.

## 2. World and navigation

The world has a continuous 24 × 18 metre floor, not separate floating islands. One metre is one scene unit. Coordinates are provisional blockout constraints, not camera-distance fixes.

| Place | Spatial role | Portfolio mapping |
| --- | --- | --- |
| Arrival, south edge | Identity plaque, concise introduction, visible destinations | About, Contact, resume and accessible index |
| Computation bench, centre | Four transparent layer planes on a grounded base | Numerical neural lab; independent of portfolio biography |
| Project gallery, west | Three modular double-sided workstations | Vision: SightMate/Football; Products: Kaatchi/FORCRUX; Tools: Maps/Punch Hero |
| Developer bench, east | Readable screen, source drawer, command surface | Curated project explanations, skills, simulated terminal |
| Archive, north | Ordered display rails with document panels | Experience and Education; linked skill evidence |
| Studio | Separate authenticated route | Owner editing; not a decorative door anyone can unlock |

Start in an elevated three-quarter overview. Free exploration means bounded orbit, pan and zoom across the room, plus direct station focus and a persistent overview control. A visitor can reach every destination without a long camera journey. First-person movement, pointer lock, avatars, physics puzzles and driving are outside the first release; add them only through a later scope decision.

Use one navigation state machine: `overview → travel → station → detail`, with back/history transitions and cancellation. Each new destination cancels the previous camera transition. Browser Back restores the previous station and panel; Escape closes a panel first, then returns to overview. Overview is always available. A same-station click is idempotent. Camera presets derive from the station's measured bounds, available screen area and viewport; constraints prevent entering props or clipping the floor.

Proposed URLs: `#/foundry`, `#/lab`, `#/projects/:slug`, `#/developer/:file`, `#/archive/experience`, `#/archive/education`, `#/about`, `#/contact`, `#/resume`, `#/studio`. Existing public URLs resolve through an explicit alias table, preserving project slugs. Camera coordinates do not go into canonical URLs. A fixed navigation bar and a readable index expose all destinations outside WebGL.

## 3. Interaction contract

| Action | Desktop | Touch / keyboard | Required result |
| --- | --- | --- | --- |
| Explore | Drag empty canvas to orbit; pan with explicit tool; zoom with dedicated controls or deliberate modifier | Tap Explore to enable one-finger orbit/two-finger pan/pinch; Escape/Exit returns scrolling; keyboard arrows on focused canvas | No accidental station activation after a drag; text inputs never trigger camera shortcuts. |
| Choose station | Hover outline + name; click | 48 px projected button; Tab then Enter | One selected place, clear connected content, cancellable travel then readable panel. |
| Read | Scroll the panel | Swipe, Page Down, Home/End within panel | Page/camera stay still while reading; close control remains reachable. |
| Return | Overview/Back | Same visible controls; Escape hierarchy | Correct URL, focus restoration, no stale selected station. |
| Operate screen | Click explicit Activate screen | Tap or Enter | DOM surface receives input; orbit is suspended while the screen is active. Exit screen returns focus. |
| Motion | Pause/resume | System reduced motion respected | No autonomous camera motion when disabled; state changes still work. |

No continuous camera sway or mandatory intro. Optional edge pulses explain a selected computation only. Hover, focus, selected, loading and unavailable states are distinct. A hidden tab pauses rendering and training; reopening resumes only a user-started run. Media is muted and paused unless explicitly started. Screen-reader announcements summarize a completed action, not every animation frame.

## 4. Real neural experiment

First model: a small **2 → 4 → 4 → 1** multilayer perceptron trained on XOR. This is an inspectable educational computation, not a model of Deepak's ability or a classifier of resume quality. It contains **11 units, 28 weighted connections and 9 biases: 37 trainable parameters**. Two input sliders range from 0 to 1; four labelled XOR samples provide ground truth only at their discrete coordinates.

For sample x, `a0 = x`; hidden layers use `zl = Wl al−1 + bl`, `al = tanh(zl)`; output uses `p = sigmoid(z3)`. Evaluate binary cross-entropy stably from the output logit: `max(z,0) − z*y + log1p(exp(−abs(z)))`. Gradient at the output is `p−y`; hidden derivatives are `1−a²`. Full-batch SGD averages gradients over the four samples. Seeded Xavier initialization, zero biases and a bounded learning-rate control make the experiment reproducible. No random fabricated loss/accuracy display.

Controls: edit inputs, Forward step, Play forward trace, Train one epoch, Start/Pause training, reset to seed, inspect a unit/weight and compare the four sample outputs. Editing a weight is explicit and creates a new parameter revision. Training is optional; opening the portfolio does not start training. A small reviewed checkpoint may provide a useful initial demonstration, but its weights, seed, method and measured outputs must be stored and tested before any success claim.

A pure numerical module owns forward pass, gradients and optimizer updates. A Worker emits immutable snapshots `{runId, parameterRevision, epoch, inputs, z, activations, weights, biases, loss, predictions}`. The DOM values, 3D cells and connections consume **the same snapshot**. The renderer cannot invent a second result. Freeze the inspected snapshot during a forward animation; queue the next training snapshot. Discard stale messages on reset or model change. Pulses travel only along the 28 declared edges, in layer order, and represent the snapshot being inspected. Use stroke pattern/sign labels as well as color for positive and negative weights.

Numerical gate: hand-computed forward fixture; finite-difference gradient comparison with relative error below `1e-5` for non-negligible gradients and absolute error below `1e-7` near zero; stable extreme logits; deterministic seeded replay; dimensions/finite values; saved checkpoint predictions; DOM/worker/render snapshot revision equality. Training convergence must be measured, not promised for every user-edited configuration. No external ML service is needed.

Resume-to-network stays a **separate rule-based information view**. Keep actual PDF/DOCX extraction local, provide review/edit/remove before generating its content graph, retain cancellation/clear, and never silently publish uploaded information. Its relationships are source matches, not neural inference.

## 5. Project workstations and developer environment

Every project workstation opens the real record and advertises only available capabilities. Required states: case study, repository available, preview available, loading, unconfirmed/blocked, offline and no preview supplied. Kaatchi is presently the only supplied live website; three projects supply repository links and two supply neither. All six lack uploaded media. The first version can always show verified text; missing media is an honest empty state.

External preview is opt-in. Default to the case study plus Open website/Open repository when those URLs exist. For an approved cooperative embed, load one sandboxed cross-origin iframe only while the workstation is active; do not stretch an interactive browser onto a curved 3D texture. At focused distance, align a real DOM panel with the workstation; expand to a normal reading panel for reliable input. Tear it down on exit.

A remote page may prohibit framing. An iframe `load` event is **not proof of success**. A cooperative preview must send a versioned ready message checked against the exact origin, frame source and per-attempt nonce. Without that protocol, mark it unconfirmed and keep the fallback visible. After eight seconds show “Preview could not be confirmed”; retain Retry, case study and Open website. Do not label a timeout as a proven remote outage. Never proxy or strip a site's framing restrictions. [MDN iframe behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) and [frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) support this boundary.

Only approved separate-origin demos may use `sandbox="allow-scripts allow-same-origin"`; add no form, popup, download or top-navigation permission by default. Permissions Policy denies camera, microphone, geolocation and payment. An ordinary external link remains outside the frame. Never place editable owner content or a same-origin developer runtime inside this preview boundary.

The developer bench is explicitly a **simulated workspace**. Its first release has read-only curated source excerpts, explanations and a deterministic terminal with `help`, `ls`, `cat`, `open`, `skills`, `lab` and `clear`. Commands operate on a virtual read-only file manifest; they do not invoke the OS, shell, package manager or production backend. Unknown commands return useful guidance. File excerpts carry source/revision provenance; no generated code is presented as the project's actual implementation. Arbitrary JavaScript/Python execution, dependency installation and unrestricted terminals require a separate sandbox design and later approval.

## 6. Shared application and data model

Keep Vite and Three.js. Add a new `src/foundry/` entry beside the preserved V3 entry during development; switch the production entry only at the release gate. Reuse verified content modules through adapters, not copies. Do not introduce a framework migration merely for the new design.

Proposed modules: `WorldRuntime` (render/lifecycle), `NavigationController` (state/camera/history), `InputController` (pointer/touch/keyboard ownership), `StationRegistry` (place factories and hit regions), `LabWorker` + pure `model` (numerics), `ContentRepository` (versioned data), `ProjectPreview` (embed state), `DeveloperWorkspace` (virtual files/commands), and DOM public/Studio surfaces. Keep the same world, content and state machine on all devices. Reuse asset/resource disposal and tested safe rendering helpers; extract them without importing the old scene's side effects.

Version-4 document separates facts from presentation:

```text
ContentRecord { id, slug, type, status, title, summary, sections,
                tags, links, mediaIds, relatedIds, provenance }
Place         { id, kind, contentIds, slot, transform, collider,
                cameraPreset, stylePreset, visibility }
Preview       { projectId, mode, url?, allowedOrigin?, protocolVersion?,
                fallbackMediaId?, verifiedAt?, verificationStatus }
MediaAsset    { id, kind, dimensions, alt, provenance, visibility, storageKey }
LabDefinition { id, topology, activation, dataset, seed, checkpointId? }
Publication   { id, schemaVersion, revision, records, places,
                previews, assets, labDefinitions, settings }
LabSession    { parameterRevision, weights, inputs, trace, trainingState }
```

`LabSession` and uploaded resumes stay outside publications. Content records retain their existing IDs/slugs. A deterministic v3→v4 migration converts factual records and relationships, produces a reviewable station assignment, and retains the original snapshot. Old material/geometry values are not silently carried forward. Missing assets/links remain missing. Validation rejects dangling references, invalid transforms, blocked navigation paths, inaccessible panel configurations and unsupported preview origins. Add projects through available workstation slots/library pagination; adding a record never requires a new model.

For the first lab, the schema accepts only the reviewed XOR definition and bounded numeric parameters, not executable model code. New datasets/topologies are versioned additions with their own numerical and rendering budgets. Studio style choices likewise select reviewed factories and bounded parameters, never uploaded scripts.

## 7. Secure Studio architecture

Proposed backend: Supabase Auth/Postgres/Storage, with an owner membership table managed outside the browser. Login is real authentication; every draft, media and publication operation is authorized server-side. Require owner membership and MFA assurance (`aal2`) for mutations, and deny anonymous/non-owner access to drafts/history. No public signup path grants privileges. Roles are not user-editable profile fields. Tokens remain in memory; handle expiry/logout and recovery without presenting local draft controls as cloud access. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [MFA enforcement](https://supabase.com/docs/guides/auth/auth-mfa) describe the enforcement mechanisms.

Owner workflow: sign in → content/station/media edit → validated draft save → preview using the same world → review changes → atomic publish → verify as anonymous visitor → restore a prior revision if needed. Draft media is private with short-lived signed previews. Publishing first prepares sanitized, approved public assets, then changes the public revision pointer atomically. A failed asset preparation or transaction leaves the previous publication intact; unreferenced staged public files are cleaned separately.

Use an expected revision in draft/publication writes to reject stale tabs with a conflict view. A server publication function checks the complete v4 schema, references and asset ownership and creates audit/version entries. Revoke direct public-snapshot mutation; do not rely on the browser to filter drafts. Apply size/type limits to uploads, reject active HTML/SVG, and accept bounded structured text rather than arbitrary markup. Back up database and media; JSON references alone are not a binary backup.

Studio has an ordinary accessible DOM layout, not a mandatory 3D editing environment. A shared world preview supports select/move/snap, bounds/collision warnings, station presets and undo. Numeric transforms and list editing remain available on a phone. Local development editing may remain for tests/offline authoring, clearly labelled and incapable of publishing to other visitors.

No Supabase project exists yet. This phase specifies the architecture; live auth, RLS, MFA, media and publication remain **blocked on configuration and tests**, not complete. A production release must not advertise secure live Studio until anonymous, non-owner, expired-session, stale-revision, upload and owner publication tests pass against the actual backend.

For hosting, keep the current Pages site during development. Proposed final host is Cloudflare Pages (or another approved host with equivalent response-header control) for the static application, with Supabase for data. Add CSP, restrictive Studio `frame-ancestors`, referrer and permissions policies; explicitly allow only approved frame origins. [Cloudflare header configuration](https://developers.cloudflare.com/pages/configuration/headers/) supports that requirement. No provider account, DNS or deployment change is authorized by this planning artifact; choose the actual host at the release gate.

## 8. Responsive behavior, accessibility and budgets

Desktop ≥1100 px: full world overview; readable station side panel, at most one active screen. Tablet 700–1099 px: tighter bounds, compact navigation, docked panel below the world. Phone <700 px: same station data, focused place by default, horizontal place selector and bottom detail sheet; optional overview remains available. Do not squeeze the entire lab diagram into 320 px: show one layer with a persistent layer strip and Next/Previous, plus an accessible full matrix/table view. Resizing/orientation changes keep the current place, selection and lab revision.

WebGL failure or Reading mode exposes the same records, simulation controls/results and virtual workspace in the DOM. Keyboard interaction never depends on precise 3D picking. Pause camera motion for reduced motion; keep text stationary while reading. Support 200% zoom, visible focus, screen-reader names, captions/alt text, and no color-only status. Main document scroll remains usable; gesture mode is explicit and escapable.

These are **release budgets to measure**, not current results:

| Budget | Desktop target | Phone target |
| --- | --- | --- |
| Frame time during exploration | p95 ≤20 ms on defined reference hardware | p95 ≤33.3 ms on an actual midrange Android device |
| Visible draw calls / triangles | ≤180 / ≤350k | ≤100 / ≤150k |
| Pixel ratio | cap 1.5, adaptive | cap 1.25, adaptive down to 1 |
| Real-time shadows | one 1024² directional map | contact/baked shading initially |
| Estimated resident texture allocation | ≤64 MiB | ≤32 MiB |
| Initial compressed transfer | ≤1.5 MB including initial world | same; do not download optional demos/media/parser/admin |
| First usable content under agreed lab network | ≤2.5 s at 10 Mbps, 100 ms RTT | ≤3.5 s at 4 Mbps, 150 ms RTT, CPU-throttled test |
| Worker training work | bounded ~4 ms chunks; UI snapshots ≤10/s | same; pause offscreen |

Reuse meshes/materials, instance repeated cells and structural members, simplify remote stations, lazy-load one preview, cap video resolution and avoid continuous canvas texture uploads. DOM remains available while 3D loads. Automated throttling is not a substitute for a physical-device pass. Identify and record the exact test hardware before claiming these frame targets pass.

## 9. Approved phases and gates

Each phase is a separate reviewable checkpoint. Run its acceptance checks before requesting approval for the next implementation phase. No broad rewrite or deployment happens merely because a screenshot looks good.

| Phase | Deliverable | Exit evidence / approval boundary |
| --- | --- | --- |
| 0 — Audit and specification (current) | This contract, reuse audit, concept sheet, spatial review board, risk register | Internally consistent decisions; user approves new direction and Phase 1 scope. No application rewrite. |
| 1 — Spatial vertical slice | New isolated world entry; arrival, one project station and lab bench blockout; accessible selection/back; phone view | Real desktop/tablet/phone captures, path/camera/gesture checks, provisional budget measurements. Review before detailing every station. |
| 2 — Numerical lab | Pure model/Worker, inspectable values, deterministic training and shared snapshots | Numerical fixtures/gradient checks plus real browser trace synchronization and reduced-motion tests. |
| 3 — Project and developer stations | Six real project records, safe preview states, verified links, virtual workspace | Each supplied destination tested; cooperative/blocked/offline cases; no fake demos/terminal execution. |
| 4 — Content and responsive completion | Archive, About, Contact, route aliases, resume review/correction, all screen sizes | Long content, keyboard/screen-reader, mobile gestures/orientation, failure recovery. |
| 5 — Authenticated Studio | v4 migration, private assets, RLS/MFA, revisions, shared preview and publication | Configured backend; adversarial authorization tests and real cross-browser publish/restore. Cannot pass with mocks alone. |
| 6 — Performance and release candidate | Asset optimization, visual fixes, regression/security/accessibility checks | Full matrix and physical-device evidence or explicitly partial status; no critical failures. |
| 7 — Approved deployment | Exact tested commit, host headers/backend configuration, rollback snapshot | User approval for cutover; CI success; deployed URL and anonymous/owner smoke tests. |

No time estimate substitutes for an exit gate. If Phase 5 configuration is absent, continue independent work but keep secure Studio and overall release status partial. The current old V3 test suite is a useful baseline; it cannot certify the new world.

## 10. Risks, decisions and review checklist

The largest risks are scope inflation (a world + lab + developer surface + CMS), unreadable embedded screens, excessive mobile rendering cost, unclear boundaries between simulation and real project behavior, and a falsely secure local admin. Control them through the limited lab, bounded exploration, real DOM screens, explicit source provenance and server-side publishing described above.

For Phase 0 approval, confirm: the light architectural visual direction; bounded free exploration rather than first-person gameplay; the small inspectable XOR lab as the first real model; curated simulated developer workspace; and the gated backend/hosting plan. These are concrete proposed decisions, not inferred completed features. Optional larger networks, arbitrary code execution and game mechanics remain outside this specification.

Internal consistency review: station IDs/URLs are separate from model unit IDs; all UI/3D calculations share a worker revision; portfolio facts are independent of numerical outputs; missing project media has an explicit state; draft/private/public data have distinct server rules; mobile retains the same model and routes; the 3D entry is optional for reading; new visual decisions do not depend on legacy geometry. Remaining external blockers are the owner's backend/hosting configuration, real project preview evidence and physical-device verification.
