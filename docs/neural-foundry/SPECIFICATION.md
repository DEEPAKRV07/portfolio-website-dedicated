# Neural Foundry — proposed implementation contract

5 November 2026 · Revision 2, Phase 2 authorization addendum · **Phase 2 authorized for local implementation; Phase 3 remains locked**

This document replaces the former visual direction. The user approved its visual foundation, the amendments recorded in [REVISION_2.md](REVISION_2.md), and the revised [Phase 1 scope](PHASE_1.md). After reviewing the Phase 1 specification, the user explicitly authorized **Phase 2 only**. Its numerical implementation and evidence are recorded in [the Phase 2 handoff](PHASE_2.md). Phase 3 still requires the owner's review of the visual experience and explicit approval. The existing production application remains preserved.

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
| Project gallery, west | Kaatchi flagship PC first; three reusable double-sided workstations in the complete gallery | Vision: SightMate/Football; Products: Kaatchi/FORCRUX; Tools: Maps/Punch Hero |
| Developer bench, east | Lightweight working silhouettes, responsive monitors, source drawer and command surface | Curated project activity, diagnosis/fix sequences, skills and a clearly simulated terminal |
| Experience and Education archive, north | Ordered display rails with separate professional and academic panels | Dedicated Experience timeline and navigation; separate Education view; linked project/skill evidence |
| Studio | Separate authenticated route | Owner editing; not a decorative door anyone can unlock |

Start in an elevated three-quarter overview with an original **autonomous data rover** at the arrival dock. Its small ceramic chassis, ink-blue sensor mast and copper signal strip belong to this world; do not copy Bruno Simon's car. The rover is mandatory to implement but optional for visitors to use. Selecting a destination sends it along a controlled, grounded route to that station's dock, with restrained acceleration, turning and deceleration. Arrival activates the station screen and relevant portfolio pathway. Selecting the lab brings it to the computation bench; Overview restores the overview immediately and sends the rover back to arrival. No compulsory long journey: offer Skip travel, and complete travel instantly when motion is disabled.

Navigation uses a data-defined walkway graph with stable waypoint/edge IDs, traversable widths, exclusion volumes and station docking poses. Find a deterministic shortest valid route; keep smoothing inside the traversable corridor. Validate the rover's swept footprint, not just endpoint clearance. Inaccessible/hidden destinations cannot be published as reachable stations. On a runtime path failure, explain the problem and offer direct accessible content; do not drive through desks. Free steering, vehicle physics, pointer lock, driving puzzles and first-person gameplay remain outside scope.

**Orbit/pan/zoom is an additional exploration mode**, not the only navigation. Mouse/touch destination selection and a keyboard-accessible place list dispatch the same action. In rover mode, camera framing follows gently while keeping the destination legible. Manual orbit cancels camera following for that journey without fighting the user; the rover can finish its valid route and the destination remains accessible. Changing the selected destination replans from its current safe position, invalidates the previous journey and prevents a stale arrival from opening the wrong screen. Back/Overview take priority. Reading mode bypasses travel entirely.

Use one navigation state machine: `overview → route planning → travelling → docked/station → detail`, with back/history transitions and cancellation. Each request has a journey ID; only the current journey may activate content. Each new destination cancels the previous camera transition and rover route. Browser Back restores the previous station and panel; Escape exits an active screen, then closes its panel, then returns to overview. Overview is always available. A same-station click is idempotent. Skip travel completes the current journey once, at its valid dock. Camera presets derive from the station's measured bounds, available screen area and viewport; constraints prevent entering props or clipping the floor. Tab visibility pauses travel; resuming cannot jump across obstacles from accumulated elapsed time.

Proposed URLs: `#/foundry`, `#/lab`, `#/projects/:slug`, `#/developer/:file`, `#/skills`, `#/skills/:slug`, `#/archive/experience`, `#/archive/education`, `#/about`, `#/contact`, `#/resume`, `#/studio`. Skills are accessible from the developer workspace and the ordinary index. Existing public URLs resolve through an explicit alias table, preserving project slugs. Camera coordinates do not go into canonical URLs. A fixed navigation bar and a readable index expose all destinations outside WebGL.

**Experience is a required, dedicated portfolio section**, delivered in Phase 4. Sharing the north archive's physical area with Education does not merge their content or navigation. Provide an explicitly named Experience destination, a professional timeline/list and individual role panels containing the verified organization, role, dates and documented responsibilities/results. Preserve the existing experience record IDs and visibility states; do not silently drop records or expose archived ones. Each role links to its supplied projects and skills. Education has its own destination and panels. Both are accessible directly, through rover navigation, on mobile and in reading mode. Owner Studio manages these records in Phase 5.

## 3. Interaction contract

| Action | Desktop | Touch / keyboard | Required result |
| --- | --- | --- | --- |
| Choose destination | Hover outline + name; click station or place list | 48 px target; Tab then Enter/Space; touch place selector | Rover follows the valid route, docks and activates the correct station. Skip travel is always available. |
| Explore freely | Optional orbit mode; drag empty canvas; pan tool; deliberate zoom | Explicit touch exploration mode; keyboard arrows on focused canvas | Manual camera input stops following, never fights travel or selects a station accidentally. |
| Read | Scroll the panel | Swipe, Page Down, Home/End within panel | Page/camera stay still while reading; close control remains reachable. |
| Return | Overview/Back | Same visible controls; Escape hierarchy | Correct URL, focus restoration, no stale selected station. |
| Operate screen | Click explicit Activate screen | Tap or Enter | DOM surface receives input; orbit is suspended while the screen is active. Exit screen returns focus. |
| Motion | Pause/resume | System reduced motion respected | No autonomous camera motion when disabled; state changes still work. |

No continuous camera sway or mandatory intro. Hover, focus, selected, loading and unavailable states are distinct. A hidden tab pauses rendering, rover motion, developer animation and training; reopening resumes only user-started activity. Disabling motion resolves navigation to the current destination and shows a stable developer storyboard. Media is muted and paused unless explicitly started. Screen-reader announcements summarize a completed action, not every animation frame.

### 3.1 One experience, three explicitly different graphs

1. **Walkway graph:** where the rover can physically travel. Its edges represent traversable floor paths, not skill relationships or weights.
2. **Portfolio pathways:** actual content relationships such as project–technology and experience–project. Their event-driven pulses communicate selection and context, never mathematical inference.
3. **Numerical lab:** the exact XOR model with 28 weighted edges and versioned computed values. Only its numerical worker produces activations, gradients or losses.

Use one typed event coordinator rather than independent animation timers: `{eventId, journeyId?, type, placeId?, recordId?, modelRevision?}`. The route controller emits selection/arrival/overview events once; validated relationship data resolves the semantic path; screen and developer activity consume the selected record ID. Geometry emits intent, not business logic. Explicitly labelled views on the lab display distinguish **Portfolio pathways — content relationships** from **Neural experiment — computed values**. The room's pathway indicators may remain visible in lab mode, but must not masquerade as additional XOR neurons.

| Actual visitor event | World/portfolio response | Numerical behavior | Delivery |
| --- | --- | --- | --- |
| Destination selected / rover docked | Mark route/dock; prepare then activate the selected screen; highlight only valid associated relationships | No model weight/loss change | Phase 1 for Kaatchi/lab/arrival |
| Kaatchi project opened | Highlight its supplied technology/experience relations; select the matching developer scenario when available | No inference claim | Phase 1 pathway slice; full developer response Phase 3 |
| Skills opened / technology selected | Highlight domain, skill and documented project connections | No synthetic activation values | Phase 4 public coverage |
| Experience opened | Highlight actual experience and related project/skill IDs | No invented probability or ranking | Phase 4 public coverage |
| Lab visited | Expose full experiment and a real forward snapshot for current inputs | Phase 2 computes that snapshot; training remains opt-in | Phase 1 labelled architectural blockout; Phase 2 numerics |
| Forward / backward / training requested | Display the worker's current trace and selected parameter information | Actual calculation, with revision checks | Phase 2 |
| Overview requested | Clear station emphasis, restore semantic overview, return rover to arrival | Pause active lab playback/training; preserve its session until explicit reset | Phase 1 navigation; Phase 2 model lifecycle |

Phase 1 must demonstrate the real navigation→Kaatchi screen→portfolio pathway event chain. Its lab blockout must say numerical simulation is not implemented yet and contain no fake computed values. Later phases extend the same event contract to existing records; they do not replace the navigation architecture.

## 4. Real neural experiment

First model: a small **2 → 4 → 4 → 1** multilayer perceptron trained on XOR. This is an inspectable educational computation, not a model of Deepak's ability or a classifier of resume quality. It contains **11 units, 28 weighted connections and 9 biases: 37 trainable parameters**. Two input sliders range from 0 to 1; four labelled XOR samples provide ground truth only at their discrete coordinates.

For sample x, `a0 = x`; hidden layers use `zl = Wl al−1 + bl`, `al = tanh(zl)`; output uses `p = sigmoid(z3)`. Evaluate binary cross-entropy stably from the output logit: `max(z,0) − z*y + log1p(exp(−abs(z)))`. Gradient at the output is `p−y`; hidden derivatives are `1−a²`. Full-batch SGD averages gradients over the four samples. Seeded Xavier initialization, zero biases and a bounded learning-rate control make the experiment reproducible. No random fabricated loss/accuracy display.

Controls: edit inputs; inspect weighted terms, sum, bias and activation for each unit; inspect a connection's signed weight; pause, step and replay forward propagation; step and replay backpropagation; Train one epoch; Start/Pause training; reset to seed; and compare all four predictions before/after a chosen training step. The backward view shows each selected gradient, learning rate and actual update `newParameter = oldParameter − learningRate × meanGradient`. Editing a weight explicitly creates a new parameter revision. Replay uses a stored trace and must not train a second time. Training is optional; opening the portfolio does not start training. A small reviewed checkpoint may provide a useful initial demonstration, but its weights, seed, method and measured outputs must be stored and tested before any success claim.

A pure numerical module owns forward pass, gradients and optimizer updates. A Worker emits immutable snapshots `{runId, parameterRevision, epoch, inputs, z, activations, weights, biases, loss, predictions, gradients?, parameterDelta?, beforeRevision?, afterRevision?}`. The DOM values, 3D cells and connections consume **the same snapshot**. The renderer cannot invent a second result. Freeze the inspected forward/backward trace; queue the next training snapshot. Discard stale messages on reset or model change. Forward pulses traverse the 28 declared edges in layer order; backward pulses trace the actual gradients in reverse. Distinguish sample gradients from the full-batch mean used by SGD. Before/after comparisons identify both revisions. Use stroke pattern/sign labels as well as color for positive and negative weights.

Numerical gate: hand-computed forward fixture; finite-difference gradient comparison with relative error below `1e-5` for non-negligible gradients and absolute error below `1e-7` near zero; stable extreme logits; deterministic seeded replay; dimensions/finite values; saved checkpoint predictions; DOM/worker/render snapshot revision equality; per-parameter update arithmetic; before/after prediction comparison; replay without extra optimizer steps; and navigation events that cannot alter model parameters. Training convergence must be measured, not promised for every user-edited configuration. No external ML service is needed.

Resume-to-network stays a **separate rule-based information view**. Keep actual PDF/DOCX extraction local, provide review/edit/remove before generating its content graph, retain cancellation/clear, and never silently publish uploaded information. Its relationships are source matches, not neural inference.

## 5. Project workstations and developer environment

Every project workstation opens the real record and advertises only available capabilities. Required states: case study, repository available, preview available, loading, unconfirmed/blocked, offline and no preview supplied. Kaatchi is presently the only supplied live website; three projects supply repository links and two supply neither. All six lack uploaded media. The first version can always show verified text; missing media is an honest empty state.

**Kaatchi Media is the first complete workstation, in Phase 1.** A proper 3D PC/display has a docking interaction, readable case study, actual technology stack and the supplied Open Website action. Implement Desktop/Tablet/Mobile presentation modes (1280×800, 768×1024 and 390×844 reference viewports) for the same preview shell. On small devices the interactive viewport may scroll or expand; never shrink its text into an unusable texture. A frame's width is a responsive preview, not proof of a physical-device test or mobile user-agent behavior.

During Phase 1 inspect the actual Kaatchi website and framing policy. If permitted and approved, load its real page; otherwise show the usable case-study fallback, Open Website and an accurate unconfirmed/blocked state. Do not modify Kaatchi's server or add a handshake without authorization for that project. Support an owner-supplied real walkthrough video/poster when available; with no media, show “Walkthrough not supplied” and no dead Play control. The current Kaatchi record has no source-repository URL: render Source only when a verified URL is supplied. Absence of an embed, video or source URL does not block functional workstation acceptance if the fallback works, but the missing capability remains explicitly PARTIAL. Reuse the station/preview contract for all other projects in Phase 3.

External preview is opt-in. Default to the case study plus Open website/Open repository when those URLs exist. For an approved cooperative embed, load one sandboxed cross-origin iframe only while the workstation is active; do not stretch an interactive browser onto a curved 3D texture. At focused distance, align a real DOM panel with the workstation; expand to a normal reading panel for reliable input. Tear it down on exit.

A remote page may prohibit framing. An iframe `load` event is **not proof of success**. A cooperative preview must send a versioned ready message checked against the exact origin, frame source and per-attempt nonce. Without that protocol, mark it unconfirmed and keep the fallback visible. After eight seconds show “Preview could not be confirmed”; retain Retry, case study and Open website. Do not label a timeout as a proven remote outage. Never proxy or strip a site's framing restrictions. [MDN iframe behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) and [frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) support this boundary.

Only approved separate-origin demos may use `sandbox="allow-scripts allow-same-origin"`; add no form, popup, download or top-navigation permission by default. Permissions Policy denies camera, microphone, geolocation and payment. An ordinary external link remains outside the frame. Never place editable owner content or a same-origin developer runtime inside this preview boundary.

The developer area is a visible **simulated development workspace**, delivered in Phase 3, not merely a terminal panel. Use up to three low-detail stylized seated silhouettes on desktop and one on phone, instanced/shared materials, simple pose changes and no expensive character rig requirement. Monitors respond to selected project IDs with curated code, terminal and debugging states. Only the active workstation animates; other developers remain still. Pause offscreen/background activity. Reduced motion displays the same storyboard with explicit Next/Previous controls.

Provide a deterministic **bug → diagnosis → fix → simulated passing-test** sequence with a visible “Simulated development scenario” label, a restart control and readable source/architecture explanation. These are authored educational states, not claims that the project's CI ran or that a real defect was repaired. Real source excerpts require source/revision provenance; illustrative snippets are labelled as such. If no project-specific scenario is approved, display a generic clearly labelled example or the real case study, without implying a project-specific event. A schema-driven scenario selects screens, pose, captions and timing; adding a scenario does not add renderer branches.

The readable companion includes curated files and a deterministic terminal with `help`, `ls`, `cat`, `open`, `skills`, `lab` and `clear`. Commands operate on a virtual read-only manifest; they do not invoke the OS, shell, package manager or production backend. Unknown commands return useful guidance. Arbitrary JavaScript/Python execution, dependency installation and unrestricted terminals require a separate sandbox design and later approval. Phase 1 marks the developer area as an architectural placeholder, with no fake working terminal or clickable unfinished controls.

## 6. Shared application and data model

Keep Vite and Three.js. Add a new `src/foundry/` entry beside the preserved V3 entry during development; switch the production entry only at the release gate. Reuse verified content modules through adapters, not copies. Do not introduce a framework migration merely for the new design.

Proposed modules: `WorldRuntime` (render/lifecycle), `NavigationController` (state/camera/history), `RoverController` (route/docking), `InputController` (pointer/touch/keyboard ownership), `WorldEvents` (typed events and stale-request checks), `StationRegistry` (data-driven factories and allowlisted interactions), `PortfolioPathways` (validated semantic relationships), `LabWorker` + pure `model` (numerics), `ContentRepository` (versioned data), `ProjectPreview` (embed state), `DeveloperWorkspace` (scenario actors/screens and virtual files/commands), and DOM public/Studio surfaces. Keep the same world, content and state machine on all devices. Reuse asset/resource disposal and tested safe rendering helpers; extract them without importing the old scene's side effects.

Version-4 document separates facts from presentation:

```text
ContentRecord { id, slug, type, status, title, summary, sections,
                tags, links, mediaIds, relatedIds, provenance }
Place         { id, kind, contentIds, slot, transform, collider,
                cameraPreset, stylePreset, visibility, assetId?, dockId,
                interactionId, order }
PathWaypoint  { id, position }
Walkway       { id, from, to, width, direction, enabled }
Dock          { id, placeId, waypointId, pose, clearance }
PortfolioNode { id, recordId, role, visibility }
Relationship  { id, source, target, type, provenance }
Interaction   { id, action, targetId?, clipId? }
Preview       { projectId, mode, url?, allowedOrigin?, protocolVersion?,
                fallbackMediaId?, videoId?, viewportModes,
                verifiedAt?, verificationStatus }
MediaAsset    { id, kind, dimensions, alt, provenance, visibility, storageKey }
ModelAsset    { id, storageKey, bounds, pivot, unitScale, clips,
                lods, colliderPreset, costEstimate, validationStatus }
DevScenario   { id, projectId?, provenance, simulated: true,
                frames, captions, sourceRefs, actorPreset }
LabDefinition { id, topology, activation, dataset, seed, checkpointId? }
Publication   { id, schemaVersion, revision, records, places,
                pathWaypoints, walkways, docks, portfolioNodes, relationships,
                interactions, previews, assets, models, scenarios,
                labDefinitions, settings }
LabSession    { parameterRevision, weights, inputs, trace, trainingState }
Navigation    { journeyId, destinationId, mode, route, roverPose, status }
```

`LabSession`, transient `Navigation` state and uploaded resumes stay outside publications. Content records retain their existing IDs/slugs. A deterministic v3→v4 migration converts factual records and relationships, produces a reviewable station assignment, and retains the original snapshot. Old material/geometry values are not silently carried forward. Missing assets/links remain missing. Validation rejects dangling references, invalid transforms, blocked navigation paths, unreachable docks, inaccessible panel configurations and unsupported preview origins. Add projects through available workstation slots/library pagination; adding a record never requires a new model. Phase 1 must prove a second fixture station and its semantic connection can be added through data without editing renderer code.

For the first lab, the schema accepts only the reviewed XOR definition and bounded numeric parameters, not executable model code. New datasets/topologies are versioned additions with their own numerical and rendering budgets. Studio style choices likewise select reviewed factories and bounded parameters, never uploaded scripts.

Reusable visual assets are a different concern from numerical models. A GLB may be assigned to any compatible station/object slot, with placement, scale, material overrides, collision proxy, selected clip and an allowlisted interaction. Supported actions include `navigateTo`, `openRecord`, `openProject`, `openLab`, `playClip` and `openDeveloperScenario`. Reference validation checks every target. New content, destinations, connections, assets and scenarios within these contracts require data changes only; a genuinely new behavior or numerical algorithm still needs a reviewed code extension. The CMS must not promise arbitrary new executable behavior from an uploaded model.

## 7. Secure Studio architecture

Proposed backend: Supabase Auth/Postgres/Storage, with an owner membership table managed outside the browser. Login is real authentication; every draft, media and publication operation is authorized server-side. Require owner membership and MFA assurance (`aal2`) for mutations, and deny anonymous/non-owner access to drafts/history. No public signup path grants privileges. Roles are not user-editable profile fields. Tokens remain in memory; handle expiry/logout and recovery without presenting local draft controls as cloud access. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [MFA enforcement](https://supabase.com/docs/guides/auth/auth-mfa) describe the enforcement mechanisms.

Owner workflow: sign in → content/station/media edit → validated draft save → preview using the same world → review changes → atomic publish → verify as anonymous visitor → restore a prior revision if needed. Draft media is private with short-lived signed previews. Publishing first prepares sanitized, approved public assets, then changes the public revision pointer atomically. A failed asset preparation or transaction leaves the previous publication intact; unreferenced staged public files are cleaned separately.

Use an expected revision in draft/publication writes to reject stale tabs with a conflict view. A server publication function checks the complete v4 schema, references and asset ownership and creates audit/version entries. Revoke direct public-snapshot mutation; do not rely on the browser to filter drafts. Apply size/type limits to uploads, reject active HTML/SVG, and accept bounded structured text rather than arbitrary markup. Back up database and media; JSON references alone are not a binary backup.

Studio has an ordinary accessible DOM layout, not a mandatory 3D editing environment. A shared world preview supports select/move/snap, bounds/collision warnings, station presets and undo. Numeric transforms and list editing remain available on a phone. Local development editing may remain for tests/offline authoring, clearly labelled and incapable of publishing to other visitors.

The Phase 5 owner acceptance workflow must **add, edit, duplicate, hide, reorder and delete** records, stations, portfolio nodes/connections, media and reusable model assets. Duplicate operations generate new IDs and explicitly remap owned references. Delete/hide operations show dependents and offer reassignment or a validated cascade; never silently orphan a station, path, media item or relation. “Order” controls list/library order where geometry order has no meaning. Connect/rearrange docks and floor paths with numeric/list alternatives to drag editing. Preview changes in the real world runtime before publication, including reachable routes and aggregate rendering costs.

GLB workflow: upload to private staging → validate binary/container structure and embedded resources → inspect bounds, scale, pivot, clips and estimated GPU cost → choose a reusable slot/interaction → preview desktop and phone → save draft → publish through the authorized revision transaction. Accept embedded resources only; reject unapproved external URLs and unsupported extensions. Start with a 20 MB upload cap, 2048 px texture dimension cap and budget-checked LODs (target ≤60k triangles per desktop asset / ≤20k phone). These individual caps do not override the lower aggregate scene limits. A phone-incompatible asset needs an approved lower-detail variant or a procedural fallback before publication. Preserve original bytes; store normalization separately. Failed validation/upload cannot replace the published model. No renderer source edits or additional Blender modelling are required merely to use a valid uploaded GLB.

No Supabase project exists yet. This phase specifies the architecture; live auth, RLS, MFA, media and publication remain **blocked on configuration and tests**, not complete. A production release must not advertise secure live Studio until anonymous, non-owner, expired-session, stale-revision, upload and owner publication tests pass against the actual backend.

For hosting, keep the current Pages site during development. Proposed final host is Cloudflare Pages (or another approved host with equivalent response-header control) for the static application, with Supabase for data. Add CSP, restrictive Studio `frame-ancestors`, referrer and permissions policies; explicitly allow only approved frame origins. [Cloudflare header configuration](https://developers.cloudflare.com/pages/configuration/headers/) supports that requirement. No provider account, DNS or deployment change is authorized by this planning artifact; choose the actual host at the release gate.

## 8. Responsive behavior, accessibility and budgets

Desktop ≥1100 px: full world overview with rover routes; readable station side panel, at most one active screen. Tablet 700–1099 px: tighter bounds, destination selector, shorter rover framing and docked panel. Phone <700 px: the same rover and destination data with a compact travel view, focused place after arrival and a bottom detail sheet; Skip travel and optional overview remain available. Do not implement a separate phone world or hide all navigation interaction behind a static image. Do not squeeze the entire lab diagram into 320 px: show one layer with a persistent layer strip and Next/Previous, plus an accessible full matrix/table view. Resizing/orientation changes keep the current place, selection, journey and lab revision without restarting travel.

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
| 0 — Specification | Updated contract, rover/event map, Phase 1 checklist, amendment/risk ledger | Visual direction and XOR topology are approved. Phase 1 and Phase 2 were separately authorized; later work remains gated. |
| 1 — Functional spatial slice | Isolated entry; real 3D rover and route/dock navigation; Kaatchi PC, case study/stack, responsive preview shell and honest fallbacks; semantic pathway event chain; lab architectural blockout; accessible alternatives | [PHASE_1.md](PHASE_1.md) checks: interrupted travel, docking, camera/input arbitration, actual content activation, data-only station addition, desktop/tablet/phone screenshots and measurements. Phase 1 handoff is preserved in [phase1/RESULTS.md](phase1/RESULTS.md). |
| 2 — Numerical lab (authorized) | Real XOR forward/backward traces, signed weights/biases, parameter updates, before/after comparison, pause/step/replay/train/reset, shared Worker snapshots | [PHASE_2.md](PHASE_2.md): numerical fixtures, gradient/update checks, DOM/3D revision equality, no training during replay, navigation/model isolation, mobile and reduced-motion behavior. Do not proceed to Phase 3 without owner approval. |
| 3 — Project and developer stations | Six reusable presentations; up to three stylized developers; project-responsive screens; labelled bug→diagnosis→fix→simulated-pass scenarios; curated source/architecture panels | Actual links/media and fallback states; project change cancels stale scenarios; simulation labels, pause/offscreen controls and resource budgets. Missing media remains partial. |
| 4 — Complete portfolio and event coverage | Skills/Experience relationship activation, archive, About, Contact, route aliases, resume review/correction and all screen sizes | Long content, full semantic pathway coverage, keyboard/screen-reader, mobile gestures/orientation and failure recovery. |
| 5 — Authenticated world Studio | Full owner CRUD/duplicate/hide/reorder, data-driven stations/nodes/edges/paths, private GLB/media upload and interactions, draft preview, RLS/MFA, revisions and rollback | Real backend tests; valid GLB assigned/published without renderer changes; broken references/collisions/over-budget assets rejected; cross-browser publish/restore. Mocks/local editor cannot pass. |
| 6 — Performance and release candidate | Asset optimization, visual fixes, regression/security/accessibility checks | Full matrix and physical-device evidence or explicitly partial status; no critical failures. |
| 7 — Approved deployment | Exact tested commit, host headers/backend configuration, rollback snapshot | User approval for cutover; CI success; deployed URL and anonymous/owner smoke tests. |

Phase 4's Experience gate explicitly verifies: the visible Experience navigation item and direct route; the professional timeline and each published role's factual details; separate Education content; valid project/skill pathway activation; role-panel scrolling, close/Back/Overview and deep-link restoration; mobile/keyboard/non-WebGL access; and preservation of archived visibility. A generic archive label or a combined Education panel cannot satisfy this section. Phase 5 additionally verifies editing, reordering, hiding and publishing Experience records through the authenticated Studio.

No time estimate substitutes for an exit gate. If Phase 5 configuration is absent, continue independent work but keep secure Studio and overall release status partial. The current old V3 test suite is a useful baseline; it cannot certify the new world.

## 10. Risks, decisions and review checklist

| Risk introduced or clarified in Revision 2 | Binding decision / acceptance protection |
| --- | --- |
| Rover turns the portfolio into an unfinished driving game | Destination-based motion on validated floor corridors; no vehicle physics or free steering. Skip/direct reading remain available. |
| Stale travel or camera tug opens the wrong station | Journey IDs, one coordinator, cancellation tests, manual-camera priority and idempotent arrival. |
| Portfolio activity looks like fabricated neural inference | Three separate graph types and explicit mode labels; semantic events cannot alter model parameters. |
| Kaatchi cannot be embedded or has no video/source | Actual capability check; working responsive fallback and external link; missing media/handshake stays partial. No changes to the external site without authorization. |
| Simulated developers imply real debugging/CI | Persistent simulation labels, curated storyboard provenance, no fake project success claims. |
| Silhouettes/screens/GLBs exceed phone budget | One active screen, fewer actors, limited updates/LODs, aggregate validation; keep existing frame/transfer budgets. |
| Owner assets add unsafe behavior or break routes | Private validation, no scripts/external GLB resources, allowlisted actions, reachable docks and conflict-aware publication. |
| Admin is described as complete before real access control exists | Phase 5 backend tests remain a hard gate; production editor is unavailable until configured and verified. |

The user has approved the visual direction and XOR topology, completed Phase 1, and explicitly authorized Phase 2 only. Phase 3 and later remain gated. Developer silhouettes/scenarios and secure world editing are committed later-phase requirements, not optional ideas that can disappear from the approved plan. Optional larger numerical models, arbitrary code execution and driving-game mechanics remain outside this specification.

Internal consistency review: station/dock/path IDs, portfolio relation IDs and numerical unit IDs are separate; semantic events and numerical traces have different producers and labels; computed UI/3D values share a worker revision; rover completion has one current journey ID; missing project media has an explicit state; draft/private/public data have distinct server rules; mobile uses the same records, rover routes and model; direct reading remains available. Remaining external dependencies are backend/hosting configuration, actual project media/preview permission and physical-device verification. These dependencies do not authorize work beyond the currently approved Phase 2 scope.
