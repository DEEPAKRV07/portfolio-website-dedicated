# Reference recovery and incremental correction — 29 October 2026

## Baseline and architecture

Active repository: `D:\Portfolio-V3`, branch `codex/portfolio-v3`. Commit `bc7d779` and local tag `checkpoint/pre-reference-recovery-20261029` preserve the tested implementation before this direction correction. V2 remains at `checkpoint/v2-before-v3-20261020`. PR #1 has not been merged; its previous CI run was cancelled and deployment is held for the new visual gate. No source, media or owner data was reset.

Vite/vanilla JavaScript and Three.js remain the stack. `SceneEngine` owns the shared renderer, interaction, camera, labels and connections; `GeometryFactory` owns pooled geometry/materials. The versioned content schema/store, six-section routes, Skills evidence graph, DOM detail panels, local PDF/DOCX extractor, and Studio use the same data and scene engine on every viewport. These systems are retained.

## Recovered references

The original directory was named `refimgs/`, not `portfolioref/`. Git object history contains the following originals, introduced in commit `6f2694b746e5dd8a24a76495480880f0679e167d` and removed by the later V2 integration. Byte-identical recovery copies are under `docs/references/recovered/`; originals are not resized or edited.

| Recovered file | Git blob | Observed guidance |
| --- | --- | --- |
| homepage.png | ecb9100cf8513358d85b9ff9aba3c90fd4a6c8aa | Identity/hero at left, connected hubs across the remaining area; controlled hierarchy and light-green light sources. |
| aboutme.png | 0e324737e1f04a5b0b846ac42fd482b581a168e6 | Readable context beside a hierarchical set of related information. |
| projectsnode.png | dd66ba0f5f4f09f1e6670aca4d775448e9b3e4bb | Central project hub, spatially associated project content, clear selection destinations. |
| skillsnodesubnetwork.png | 0b7f642d0247e9e5af31fb204dc3e5932fe1ee14 | Identity/domain/technology hierarchy, subordinate leaves and distinct grouping. |
| exp.png | 855c6972128c0b658c3a4cab853ee16aa50205d3 | Experience relationships with deliberate spacing and context. |

`skillsnode.png` and `nodes-clicked-info-card-3d` were not found in reachable Git objects, the C-drive recovery project, attachments, Downloads, `D:\refzip` or `D:\My_Projects`. Their contents are not inferred. The six newly attached images remain unchanged references/diagnostics. Per the user's latest instruction, these inform composition and design principles; they are not copied as a website. Exact existing Deltha OTF/TTF assets are available. The references' illustrative accuracy/loss/inference/GPU statistics and outdated biographical text will not be reproduced as facts.

## Authored models and transform findings

Original Blender sources and generator scripts exist in `C:\Users\Deepak Svr\Downloads\blender_network_generator_PORTFOLIO_SYNCED_2026-08-12/`, with six `.blend` outputs. `generate_home.py` explicitly builds a smooth icosphere shell and smaller core; it does not contain the elaborate mechanical structures sometimes implied by the reference description. Preserve the assets and entrance animation; build the requested geometric refinement procedurally.

| Retained GLB | Bytes | Mesh instances | Materials | Clips | Node groups |
| --- | ---: | ---: | ---: | ---: | ---: |
| home | 336188 | 23 | 4 | 17 | 6 |
| projects | 29544 | 22 | 3 | 16 | 6 |
| skills | 59624 | 62 | 3 | 41 | 21 |
| experience | 412636 | 19 | 4 | 14 | 5 |
| education | 333068 | 7 | 4 | 5 | 2 |
| contact | 279956 | 19 | 4 | 14 | 5 |

`references/glb-recovery-inventory.json` records per-node origins, final-pose transforms and bounds. Exported mesh scales start at zero; unanimated core/shell children need the existing runtime repair. Typical repaired body bounds are about 1.902 × 2 × 2 source units. Some scenes also carry a parent translation (for example Home/Contact x ≈ −32); the existing wrapper recenters each authored nucleus and uniformly fits its bounds. Exported high emission and missing Blender lighting explain additional appearance differences. Original GLB bytes remain unchanged.

## Verified behavior to preserve

The complete baseline passed 38 browser tests and 38 unit tests. A subsequent five-test Studio pass adds a regression for the numeric Home layer dropdown (39 unique browser scenarios). Production preview parsed real PDF/DOCX files and verified routes/assets with no unexpected errors. These are baseline evidence, not proof of the new visual correction.

- Working: six sections, central/Home exits, Contact destinations, Skills domains and all 23 technologies, authored entrance-to-label sequencing, camera interruption/reset, pointer orbit/pan/zoom, keyboard and touch controls, reduced motion and fallback.
- Working: page scrolling and independently scrollable detail panels with pinned close controls; actual local resume extraction, cancellation/clear and portfolio isolation.
- Working: local Studio record/media/graph editing, validation, draft save/reload, publish, undo/redo and history. The layer dropdown display mismatch was repaired before the checkpoint.
- Unconfigured: live Supabase auth/storage/shared publishing. Setup remains documented at the owner's request.
- Visually incomplete: Home reads as a sparse full-width layer diagram; repeated cages/rings and triangular shell wireframes compete with the nucleus; the identity introduction is detached below the graph. These are the first corrections.

## Targeted implementation sequence

1. Home gate: restore an identity/hero column beside the central portfolio network. Keep the seven stable IDs and all destinations. Show the existing input/synthesis/output layout through an explicit processing view using the same graph and renderer; resume remains layered. The new contract distinguishes content and computation topology.
2. Replace only the procedural node housing with a coherent layered instrument family: bevelled annular structures, sparse calibrated contacts, a protected authored nucleus and distinct section details. Remove dominating triangular cages and arbitrary enclosing boxes. Preserve GLB clips and resource ownership. Verify Home before applying this family to other worlds.
3. Tune light-green tokens, shared materials, label spacing, connection routing and bounds-based framing. Preserve Deltha display typography and readable body text. Compare fresh desktop/mobile captures with the recovered references without copying fake metrics or decoration.
4. Reuse the working section, Skills, card, resume and editor workflows. Add local extracted-text correction/removal to the resume explorer as newly requested; it remains private and cannot publish to the owner portfolio.
5. Run the affected tests and visual gate, then complete regression and production checks. Record remaining differences and service/device limitations before any release.

External reference evidence is retained in `reference-inspection.json`, `additional-reference-inspection.json` and `reference-interactions.json`. A fresh web read on 29 October reached Bruno's text/controls and FunTech's browser fallback; YouTube and Pyae Sone were inaccessible through that reader. Earlier browser captures show their accessible entry states. The full video, FunTech's post-boot experience and Bruno driving are not claimed as verified.

## Home gate — passed before section propagation

Fresh `recovery-home-{desktop,tablet,mobile}.png` and `recovery-flow-*` captures were inspected against the recovered Home reference and the pre-change captures. Desktop places identity beside the central network; phone places the network above readable introduction/actions. Seven labels are readable and associated with their nodes. The restrained light-green palette and existing Deltha face are retained. The central identity, six section destinations and smaller default network are intentional adaptations rather than copies of the reference's illustrative project layout or fake metrics.

Home now uses a bevelled instrument housing with an angled recessed assembly, fixed outer connection conductor, glass lens, calibration instances and section traces. Authored nuclei and entrance clips remain. Static casing pieces are batched by material: the same revised Home fell from 372 to 144 draw calls; the final measurement is 263,412 triangles. This is a host-specific rendering measurement, not a mobile FPS guarantee. The five engine checks verify raycasting, drag suppression, touch/pinch/pan/zoom, GLB completion, directed pulses, camera interruption, boundary endpoints, manual positions and cleanup. All passed after batching.

The twelve public scenarios passed across desktop, laptop, tablet, phone, small phone and landscape, including accessibility and fallback. The touch test initially observed About on the new vertical orbit axis; independent capture showed the off-axis nodes moving correctly. Tracking Projects fixes that invalid observation and the isolated touch test passes. No runtime workaround was added to move an axis-aligned node artificially. Fresh Home/flow captures have no page overflow or JavaScript errors. Full section and Studio regression remains the next gate.
