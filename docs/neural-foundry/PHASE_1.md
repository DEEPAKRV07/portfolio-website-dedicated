# Revised Phase 1 — functional spatial slice

5 November 2026 · Revision 2 · **Phase 1 review complete; Phase 2 subsequently authorized**

The user explicitly approved this revised Phase 1 scope and authorized its implementation. The visual direction and XOR topology remain approved. This approval does not authorize later phases or deployment. The criteria below are preserved; measured results are recorded in [the Phase 1 handoff](phase1/RESULTS.md).

## What Phase 1 will implement

An isolated development entry (`foundry.html` and `src/foundry/`) using the existing Vite/Three.js stack and verified content adapters. The current production entry, deployed site and legacy visual system remain unchanged. The new entry must be an interactive 3D runtime, not a background render.

1. **A grounded workshop slice.** Arrival, a complete Kaatchi workstation and the neural bench's architectural blockout. Developer/archive areas may be non-interactive labelled blockouts; do not display unfinished active controls.
2. **An original data rover.** A procedural ceramic/ink rover moves on data-defined safe routes between arrival, Kaatchi and lab docks. Destination controls work with mouse, keyboard and touch. Rover navigation is implemented; visitors can choose direct access or optional orbit/pan/zoom.
3. **A coherent navigation state.** Route planning, movement, docking, station activation, cancellable camera travel, Back/Overview, Skip travel and reduced-motion completion. Rapid destination changes cannot open stale content. Manual orbit interrupts follow-camera behavior without being overridden.
4. **A functioning Kaatchi PC.** Docking activates the station. Its actual case study, technology stack and supplied website link are usable. Desktop/tablet/mobile preview modes share the same shell. Try the real page only when framing is permitted; otherwise deliver the honest fallback. No fictional project media, source link or successful embed claim.
5. **A real event-to-pathway connection.** Kaatchi selection/opening highlights its validated portfolio relationships; visiting the lab selects its context; Overview clears the emphasis. This is explicitly labelled portfolio navigation, without losses, probabilities or numerical neuron values.
6. **Reusable data contracts.** Station/dock/path definitions, content references, semantic relations, preview capabilities and allowlisted interactions. Prove adding a second test station and relation through data requires no renderer change. This test object is not fabricated portfolio content and is excluded from the published seed.
7. **One responsive application and readable fallback.** Desktop, tablet and phone share the rover, event state and content. WebGL failure/reading mode exposes Kaatchi and destination controls directly. Keyboard navigation, scrolling, focus restoration and motion-off behavior remain usable.

## What Phase 1 will not claim

| Capability | Planned delivery / dependency |
| --- | --- |
| Real XOR values, training, gradients and backpropagation | Phase 2. Phase 1 shows the architectural bench with an explicit “Numerical experiment — Phase 2” state. |
| Working developer silhouettes and coding/debugging scenarios | Phase 3. The developer area is a blockout in Phase 1; the full visible workspace is a required later deliverable. |
| All six complete project workstations | Phase 3, using the Kaatchi contract. |
| Dedicated Experience section/timeline, Education view, full Skills/Experience pathways and resume review | Required in Phase 4. Experience has its own navigation and role panels, despite sharing the north archive area with Education. Phase 1 proves the event system on Kaatchi, lab and Overview. |
| Real owner login, GLB upload, world editing and shared publication | Phase 5 with an actual configured backend. No local/mock CMS presented as secure. |
| Supplied walkthroughs, screenshots or Kaatchi source repository | Requires genuine media/URLs. All are absent from the current record; do not invent them. |
| Production deployment, host/DNS changes or external Kaatchi changes | Separate explicit authorization at Phase 7 or for the external project. |

## Acceptance checklist to run after implementation

The original acceptance criteria below remain the gate. See [the result table and application evidence](phase1/RESULTS.md) for PASS / PARTIAL / FAIL outcomes; these boxes are not a substitute for those results.

- [ ] **P1-01 — Isolation:** current production entry/configuration and published site remain unchanged; the isolated entry renders genuine Three.js geometry. Document any shared helper extraction and rerun affected old behavior checks.
- [ ] **P1-02 — Rover and routes:** travel arrival→Kaatchi→lab→arrival; inspect turns, grounding, swept clearance, final docking pose and visibility. No travel through a desk, wall or excluded area. Unreachable routes produce a useful direct-content fallback.
- [ ] **P1-03 — Interrupted journeys:** select another destination during travel, repeat the current destination, press Overview/Back, hide/restore the tab, change orientation and use Skip travel. Only the latest journey activates content once; no stuck motion or duplicate handlers.
- [ ] **P1-04 — Camera ownership:** follow, orbit, pan, zoom and reset are usable; manual orbit is not overwritten by a continuing follow tween. No accidental selection while dragging. Frames derive from actual geometry bounds and the active panel's space.
- [ ] **P1-05 — Mouse, keyboard and touch:** each destination works via all three. Focus/hover/selected states are clear, touch targets are at least 48 px, keyboard events inside text controls do not move the camera, and a visible travel exit exists.
- [ ] **P1-06 — Kaatchi activation:** dock, activate/exit the screen, open actual case study/technology stack, follow the supplied external link, close and return. Project text matches the existing record, and active screen input suspends orbit.
- [ ] **P1-07 — Preview states:** desktop/tablet/mobile shell modes work; one active frame at most. Exercise loading, unconfirmed/blocked, timeout, retry, offline and absent-media states using controlled fixtures where necessary. Inspect the actual Kaatchi page separately. A fixture cannot certify a live embed. The fallback is always usable.
- [ ] **P1-08 — Media honesty:** absent walkthrough/source controls are omitted or explicitly unavailable. If real media is supplied, test it. If not, mark those optional live capabilities PARTIAL while recording fallback behavior separately.
- [ ] **P1-09 — Portfolio pathways:** selecting/opening Kaatchi emphasizes only supplied relationships; Overview resets them. Events are traceable by IDs and deduplicated. The blockout exposes no invented numerical output or training indicator.
- [ ] **P1-10 — Data-only extension:** add a fixture destination, safe dock/path, model preset and semantic edge through the data contract; select/dock/open it without modifying a renderer branch. Invalid references/blocked routes are rejected; fixture data is removed from the user-facing seed.
- [ ] **P1-11 — Fallback and motion:** reduced-motion and manually disabled-motion complete navigation instantly without a blank screen; WebGL failure/Reading mode still exposes the record and destinations. The lab placeholder is accurately labelled.
- [ ] **P1-12 — Responsive visuals:** inspect screenshots at 1440×960, 768×1024, 390×844, 320×720 and 844×390, plus 200% zoom. No clipped/overlapping labels, unreachable close controls, blocked page scrolling or illegible embedded screens.
- [ ] **P1-13 — Resource/performance evidence:** measure triangles, calls, texture estimates, transfer and frame samples; repeat station travel to check bounded memory and cleanup. Preserve the existing budgets including future rover/developer allocations. Report device/browser/conditions. Headless or throttled results cannot claim physical-phone FPS success.
- [ ] **P1-14 — Runtime quality:** no unexpected application errors or failed required asset requests. Deliberately blocked remote-preview fixtures are identified separately. Run relevant old regressions, the new navigation/workstation tests and the build.
- [ ] **P1-15 — Reviewable handoff:** provide the exact commit, actual screenshots and interaction evidence, a PASS/PARTIAL/FAIL table, remaining media/backend/device dependencies and the Phase 2 scope. Request review before proceeding to numerical implementation.

## Partial states and approval rule

A blocked third-party embed or absent project video does not justify a dead workstation. The workstation can pass its **functional fallback** checks while the actual live embed/video/source capability is explicitly PARTIAL. Numerical lab and CMS are deferred by scope, not failures disguised as complete features. A broken rover, stale screen activation, unusable mobile navigation, invalid data extension or inaccessible content is a Phase 1 failure and must be repaired before requesting acceptance.

If physical hardware is unavailable, report performance validation as PARTIAL and provide the measured software/browser evidence. Do not silently promote it to a hardware pass. No successful build, concept image, unit test of a mock service or review-board screenshot substitutes for this checklist.

**Historical decision at Phase 1 handoff:** Phase 2 was on hold pending owner review. The owner subsequently approved Phase 2 explicitly; see [the Phase 2 handoff](PHASE_2.md). Phase 1 remains closed, and Phase 3 remains unauthorized until the owner has inspected the Phase 2 visual result and explicitly approves the next phase.
