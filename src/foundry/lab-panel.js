import { element as el } from "./dom.js";
import {
  LEARNING_RATE_LIMITS,
  XOR_CONNECTIONS,
  XOR_LAYER_LABELS,
  XOR_SAMPLES,
  XOR_TOPOLOGY,
  XOR_UNITS,
} from "./xor-model.js";

const fmt = (value, digits = 4) =>
  Number.isFinite(value) ? value.toFixed(digits) : "—";
const signed = (value, digits = 4) =>
  Number.isFinite(value) ? `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(digits)}` : "—";

function connectionLabel(edge) {
  const from = XOR_UNITS.find(
    (unit) => unit.layer === edge.layer && unit.index === edge.source,
  );
  const to = XOR_UNITS.find(
    (unit) => unit.layer === edge.layer + 1 && unit.index === edge.target,
  );
  return `${edge.id} · ${from.label} → ${to.label}`;
}

export function mountNeuralLab(
  host,
  controller,
  { onSelection = () => {}, onStageChange = () => {}, initialStage = 0 } = {},
) {
  let selectedUnit = 0;
  let selectedEdge = XOR_CONNECTIONS[0].id;
  let selectedStage = 0;
  let lastAnnouncedRevision = -1;
  let pendingInput = null;
  let inputFrame = 0;
  let disposed = false;

  const section = el("section", {
    class: "lab-experiment",
    "aria-label": "2–4–4–1 XOR neural experiment",
  });
  const intro = el(
    "p",
    { class: "lab-intro" },
    "A seeded, real multilayer perceptron. Values below and in the 3D bench come from the same numerical worker snapshot.",
  );
  const topology = el(
    "p",
    { class: "lab-topology", "aria-label": "Neural network topology" },
    "2 inputs · 4 hidden · 4 hidden · 1 output",
    el("small", {}, "11 units · 28 weighted connections · 9 biases"),
  );
  const readiness = el("p", { class: "lab-readiness", role: "status" }, "Starting the seeded experiment…");
  const error = el("p", { class: "lab-error", role: "alert", hidden: true });
  const stageDefinitions = [
    { short: "Input → H1", label: "Input to hidden layer 1", view: "Layer 1 of 3" },
    { short: "H1 → H2", label: "Hidden layer 1 to hidden layer 2", view: "Layer 2 of 3" },
    { short: "H2 → Output", label: "Hidden layer 2 to output", view: "Layer 3 of 3" },
    { short: "All layers", label: "Full 2–4–4–1 network", view: "Full network" },
  ];
  const stageStatus = el(
    "p",
    { class: "lab-stage-status", role: "status", "data-lab-stage-status": "" },
    `${stageDefinitions[0].view} · ${stageDefinitions[0].label}`,
  );
  const previousStage = el("button", {
    type: "button",
    class: "lab-stage-step",
    "data-lab-stage-previous": "",
    disabled: true,
    onclick: () => setStage(Math.max(0, selectedStage - 1)),
  }, "Previous");
  const nextStage = el("button", {
    type: "button",
    class: "lab-stage-step",
    "data-lab-stage-next": "",
    onclick: () => setStage(Math.min(3, selectedStage + 1)),
  }, "Next");
  const stageButtons = stageDefinitions.map((stage, index) =>
    el(
      "button",
      {
        type: "button",
        class: "lab-stage-button",
        "data-lab-stage": String(index),
        "aria-pressed": index === 0 ? "true" : "false",
        "aria-label": stage.label,
        onclick: () => setStage(index),
      },
      stage.short,
    ),
  );
  const stageNavigation = el(
    "section",
    { class: "lab-stage-nav", "aria-label": "Mobile computation layer views" },
    el("h3", {}, "Explore the computation"),
    el("p", { class: "lab-small-note" }, "Focus two connected layers at a time; the full prediction table remains available below."),
    el("div", { class: "lab-stage-stepper" }, previousStage, stageStatus, nextStage),
    el("div", { class: "lab-stage-buttons", role: "group", "aria-label": "Choose computation layers" }, ...stageButtons),
  );

  const sampleButtons = new Map();
  const samples = el("fieldset", { class: "lab-samples" }, el("legend", {}, "Labelled XOR samples"));
  for (const sample of XOR_SAMPLES) {
    const button = el(
      "button",
      {
        type: "button",
        class: "lab-sample",
        "data-sample": sample.id,
        "aria-pressed": "false",
        onclick: () => {
          controller.post({ type: "selectSample", sampleId: sample.id });
          announce(`Selected XOR sample ${sample.id}; target ${sample.target}.`);
        },
      },
      el("span", {}, `x₁ ${sample.inputs[0]} · x₂ ${sample.inputs[1]}`),
      el("strong", {}, `y ${sample.target}`),
    );
    sampleButtons.set(sample.id, button);
    samples.append(button);
  }

  const inputs = el("fieldset", { class: "lab-inputs" }, el("legend", {}, "Input values · 0 to 1"));
  const inputControls = [];
  for (let index = 0; index < 2; index++) {
    const id = `lab-input-${index + 1}`;
    const output = el("output", { for: id }, "0.00");
    const range = el("input", {
      id,
      type: "range",
      min: 0,
      max: 1,
      step: 0.01,
      value: index === 0 ? 0 : 1,
      "aria-label": `Input x${index + 1}`,
      oninput: (event) => {
        output.value = Number(event.currentTarget.value).toFixed(2);
        pendingInput = { type: "setInput", index, value: Number(event.currentTarget.value) };
        if (!inputFrame)
          inputFrame = requestAnimationFrame(() => {
            inputFrame = 0;
            if (pendingInput) controller.post(pendingInput);
            pendingInput = null;
          });
      },
    });
    const label = el("label", { for: id }, `x${index + 1}`, output);
    inputControls.push({ range, output });
    inputs.append(el("div", { class: "lab-range-row" }, label, range));
  }

  const outputCard = el(
    "section",
    { class: "lab-output", "aria-label": "Current model output" },
    el("span", { class: "eyebrow" }, "CURRENT FORWARD OUTPUT"),
    el("div", { class: "lab-output-number" },
      el("span", {}, "P(y=1)"),
      el("output", { "data-output-probability": "" }, "—"),
    ),
    el("div", { class: "lab-output-detail" },
      el("span", { "data-target": "" }, "Target —"),
      el("span", { "data-sample-loss": "" }, "Sample loss —"),
    ),
    el("p", { class: "lab-small-note" }, "For custom slider inputs there is no label, target or sample loss. Training uses only the four discrete XOR examples."),
  );

  const forwardProgress = el("p", { class: "lab-progress", "data-forward-progress": "" }, "Forward pass · 0 of 3 layer steps");
  const forwardStep = el("button", {
    type: "button",
    "data-forward-step": "",
    onclick: () => controller.post({ type: "forwardStep" }),
  }, "Step forward");
  const forwardReplay = el("button", {
    type: "button",
    "data-forward-replay": "",
    onclick: () => controller.replayForward(),
  }, "Replay forward pass");
  const backwardProgress = el("p", { class: "lab-progress", "data-backward-progress": "" }, "Backpropagation · choose a labelled sample");
  const backwardStep = el("button", {
    type: "button",
    "data-backward-step": "",
    disabled: true,
    onclick: () => controller.post({ type: "backwardStep" }),
  }, "Step backward");
  const backwardReplay = el("button", {
    type: "button",
    "data-backward-replay": "",
    disabled: true,
    onclick: () => controller.replayBackward(),
  }, "Replay gradients");
  const pausePlayback = el("button", {
    type: "button",
    class: "secondary",
    "data-pause-playback": "",
    hidden: true,
    onclick: () => controller.post({ type: "pausePlayback" }),
  }, "Pause replay");
  const playbackControls = el(
    "section",
    { class: "lab-playback" },
    el("h3", {}, "Inspect a computation"),
    forwardProgress,
    el("div", { class: "lab-actions" }, forwardStep, forwardReplay),
    backwardProgress,
    el("div", { class: "lab-actions" }, backwardStep, backwardReplay, pausePlayback),
  );

  const learningRateOutput = el("output", { for: "lab-learning-rate" }, "0.120");
  const learningRateInput = el("input", {
    id: "lab-learning-rate",
    type: "range",
    min: LEARNING_RATE_LIMITS.min,
    max: LEARNING_RATE_LIMITS.max,
    step: 0.005,
    value: 0.12,
    "aria-label": "Full-batch stochastic-gradient-descent learning rate",
    onchange: (event) =>
      controller.post({ type: "setLearningRate", value: Number(event.currentTarget.value) }),
    oninput: (event) => (learningRateOutput.value = Number(event.currentTarget.value).toFixed(3)),
  });
  const epochValue = el("output", { "data-epoch": "" }, "0");
  const accuracyValue = el("output", { "data-accuracy": "" }, "— / 4 correct");
  const batchLossValue = el("output", { "data-batch-loss": "" }, "—");
  const trainOne = el("button", {
    type: "button",
    class: "primary",
    "data-train-epoch": "",
    onclick: () => controller.post({ type: "trainEpoch" }),
  }, "Train one epoch");
  const trainStart = el("button", {
    type: "button",
    class: "secondary",
    "data-train-start": "",
    onclick: () => controller.post({ type: "startTraining" }),
  }, "Start training");
  const trainPause = el("button", {
    type: "button",
    class: "secondary",
    "data-train-pause": "",
    hidden: true,
    onclick: () => controller.post({ type: "pauseTraining" }),
  }, "Pause training");
  const reset = el("button", {
    type: "button",
    class: "secondary",
    "data-lab-reset": "",
    onclick: () => {
      announce("Resetting the same deterministic seed and weights.");
      controller.restart();
    },
  }, "Reset to seed");
  const training = el(
    "section",
    { class: "lab-training" },
    el("h3", {}, "Optional full-batch training"),
    el("p", { class: "lab-small-note" }, "One epoch averages the four actual sample gradients. Opening the lab never starts training."),
    el("div", { class: "lab-rate" }, el("label", { for: "lab-learning-rate" }, "Learning rate", learningRateOutput), learningRateInput),
    el("div", { class: "lab-training-stats" },
      el("span", {}, "Epoch ", epochValue),
      el("span", {}, "Four-sample accuracy ", accuracyValue),
      el("span", {}, "Mean binary cross-entropy ", batchLossValue),
    ),
    el("div", { class: "lab-actions" }, trainOne, trainStart, trainPause, reset),
    el("div", { class: "lab-comparison", "data-comparison": "" },
      el("h4", {}, "Last parameter update · before → after"),
      el("p", { class: "lab-small-note" }, "Probabilities are computed from the two identified parameter revisions; replay does not train."),
      el("div", { class: "lab-table-scroll", "data-comparison-table": "" }),
    ),
  );

  const unitButtons = new Map();
  const unitGroups = el("div", { class: "lab-unit-groups" });
  XOR_TOPOLOGY.forEach((count, layer) => {
    const field = el("fieldset", { class: "lab-unit-layer" }, el("legend", {}, `${XOR_LAYER_LABELS[layer]} · ${count}`));
    for (let index = 0; index < count; index++) {
      const unit = XOR_UNITS.find((item) => item.layer === layer && item.index === index);
      const button = el("button", {
        type: "button",
        class: "lab-unit-button",
        "data-unit": unit.id,
        "aria-pressed": String(unit.id === selectedUnit),
        onclick: () => selectUnit(unit.id),
      }, layer === 0 ? `x${index + 1}` : layer === 3 ? "ŷ" : `N${index + 1}`);
      unitButtons.set(unit.id, button);
      field.append(button);
    }
    unitGroups.append(field);
  });
  const selectedUnitTitle = el("h4", { "data-selected-unit-title": "" }, "Input · x1");
  const selectedUnitValue = el("div", { class: "lab-unit-inspection", "data-unit-inspection": "" }, el("p", {}, "Select a unit to inspect its values."));
  const unitInspector = el(
    "section",
    { class: "lab-inspector" },
    el("h3", {}, "Inspect a unit"),
    unitGroups,
    selectedUnitTitle,
    selectedUnitValue,
  );

  const edgeSelect = el(
    "select",
    { id: "lab-connection-select", "aria-label": "Select a weighted neural connection", onchange: (event) => selectEdge(event.currentTarget.value) },
    ...XOR_CONNECTIONS.map((edge) => el("option", { value: edge.id }, connectionLabel(edge))),
  );
  const edgeValue = el("output", { "data-edge-weight": "" }, "—");
  const edgeGradient = el("output", { "data-edge-gradient": "" }, "—");
  const edgeBatchGradient = el("output", { "data-edge-batch-gradient": "" }, "—");
  const edgeUpdate = el("p", { class: "lab-equation", "data-edge-update": "" }, "Full-batch update preview —");
  const edgeEditor = el("input", {
    id: "lab-weight-editor",
    type: "range",
    min: -6,
    max: 6,
    step: 0.01,
    value: 0,
    "aria-label": "Edit selected connection weight from minus six to six",
    onchange: (event) => editConnection(Number(event.currentTarget.value)),
  });
  const edgeEditorValue = el("output", { for: "lab-weight-editor" }, "0.00");
  const connectionInspector = el(
    "section",
    { class: "lab-inspector lab-connection-inspector" },
    el("h3", {}, "Inspect a connection"),
    edgeSelect,
    el("p", { class: "lab-signal-key" }, "Solid cobalt = positive weight · dashed copper = negative weight"),
    el("div", { class: "lab-connection-values" },
      el("span", {}, "Current weight ", edgeValue),
      el("span", {}, "Selected-sample gradient ", edgeGradient),
      el("span", {}, "Four-sample mean gradient ", edgeBatchGradient),
    ),
    edgeUpdate,
    el("label", { for: "lab-weight-editor" }, "Edit weight · ±6", edgeEditorValue),
    edgeEditor,
    el("p", { class: "lab-small-note" }, "Editing increments the parameter revision and recomputes the trace. Training uses the new weight only after you start it."),
  );

  const predictionTable = el("div", {
    class: "lab-table-scroll",
    "data-predictions": "",
    role: "region",
    "aria-label": "Four-sample XOR predictions",
    tabindex: "0",
  });
  const predictions = el("section", { class: "lab-predictions" },
    el("h3", {}, "All four labelled predictions"),
    el("p", { class: "lab-small-note" }, "The table is computed from this model's current parameters, not a claimed convergence preset."),
    predictionTable,
  );
  const announcement = el("p", { class: "sr-only", "aria-live": "polite", "data-lab-announcement": "" });
  section.append(
    intro,
    topology,
    readiness,
    error,
    stageNavigation,
    samples,
    inputs,
    outputCard,
    playbackControls,
    unitInspector,
    connectionInspector,
    predictions,
    training,
    announcement,
  );
  host.append(section);

  function announce(text) {
    if (announcement) announcement.textContent = text;
  }
  function setStage(index, { announceChange = true } = {}) {
    const stage = stageDefinitions[index];
    if (!stage) return;
    selectedStage = index;
    previousStage.disabled = index === 0;
    nextStage.disabled = index === stageDefinitions.length - 1;
    stageButtons.forEach((button, buttonIndex) =>
      button.setAttribute("aria-pressed", String(buttonIndex === index)),
    );
    stageStatus.textContent = `${stage.view} · ${stage.label}`;
    if (index < 3) {
      const edge = XOR_CONNECTIONS.find((item) => item.layer === index);
      if (edge) {
        selectedEdge = edge.id;
        onSelection({ unitId: selectedUnit, edgeId: edge.id });
        if (controller.snapshot()) render(controller.snapshot());
      }
    }
    onStageChange(index);
    if (announceChange) announce(`${stage.view}: ${stage.label}.`);
  }

  function selectUnit(id, { from3d = false } = {}) {
    selectedUnit = id;
    if (!from3d && matchMedia("(max-width: 699px)").matches)
      setStage(Math.min(XOR_UNITS[id].layer, 2), { announceChange: false });
    for (const [key, button] of unitButtons)
      button.setAttribute("aria-pressed", String(key === id));
    onSelection({ unitId: id });
    if (controller.snapshot()) render(controller.snapshot());
    announce(`Selected ${XOR_UNITS[id].label}.`);
  }
  function selectEdge(id) {
    selectedEdge = id;
    if (matchMedia("(max-width: 699px)").matches) {
      const edge = XOR_CONNECTIONS.find((item) => item.id === id);
      if (edge) setStage(edge.layer, { announceChange: false });
    }
    onSelection({ unitId: selectedUnit, edgeId: id });
    if (controller.snapshot()) render(controller.snapshot());
  }
  function editConnection(value) {
    const edge = XOR_CONNECTIONS.find((item) => item.id === selectedEdge);
    if (!edge) return;
    edgeEditorValue.value = value.toFixed(2);
    controller.post({
      type: "setParameter",
      parameter: {
        kind: "weight",
        layer: edge.layer,
        neuron: edge.target,
        source: edge.source,
        value,
      },
    });
    announce(`Updated connection ${edge.id}. The parameter revision has changed.`);
  }

  function makeComparisonTable(comparison) {
    const table = el("table", {},
      el("thead", {}, el("tr", {}, el("th", {}, "x₁ x₂"), el("th", {}, "Target"), el("th", {}, "Before"), el("th", {}, "After"))),
      el("tbody", {}, ...XOR_SAMPLES.map((sample, index) => el("tr", {},
        el("th", { scope: "row" }, `${sample.inputs[0]} ${sample.inputs[1]}`),
        el("td", {}, String(sample.target)),
        el("td", {}, fmt(comparison.before[index].probability, 5)),
        el("td", {}, fmt(comparison.after[index].probability, 5)),
      ))),
    );
    const summary = el("p", {}, `Mean loss ${fmt(comparison.beforeLoss, 6)} → ${fmt(comparison.afterLoss, 6)}`);
    return [summary, table];
  }

  function renderUnit(snapshot) {
    const unit = XOR_UNITS[selectedUnit];
    selectedUnitTitle.textContent = unit.label;
    const fragment = document.createDocumentFragment();
    if (unit.layer === 0) {
      fragment.append(
        el("p", {}, `Input activation a₀[${unit.index + 1}] = ${fmt(snapshot.trace.activations[0][unit.index], 4)}`),
        el("p", { class: "lab-small-note" }, "Input units have no weight, bias, or trainable gradient."),
      );
    } else {
      const layer = unit.layer - 1;
      const terms = snapshot.trace.weightedTerms[layer][unit.index];
      const termList = el("ul", { class: "lab-terms" }, ...terms.map((term, source) =>
        el("li", {}, el("code", {}, `W${unit.layer}[${unit.index + 1},${source + 1}] × a${layer}[${source + 1}]`), el("span", {}, fmt(term, 5))),
      ));
      const bias = snapshot.biases[layer][unit.index];
      const activation = snapshot.trace.activations[unit.layer][unit.index];
      const z = snapshot.trace.z[layer][unit.index];
      const activationName = unit.layer === 3 ? "sigmoid" : "tanh";
      const delta = snapshot.sampleGradients?.deltas[layer]?.[unit.index];
      const meanBiasGradient = snapshot.batchGradients.biasGradients[layer][unit.index];
      const nextBias = snapshot.stepPreview.biases[layer][unit.index];
      const lastUpdate = snapshot.lastParameterDelta?.afterRevision === snapshot.parameterRevision
        ? snapshot.lastParameterDelta
        : null;
      const updateBeforeBias = lastUpdate?.beforeBiases?.[layer]?.[unit.index];
      const updateAfterBias = lastUpdate?.afterBiases?.[layer]?.[unit.index];
      const biasId = `lab-bias-${unit.layer}-${unit.index}`;
      const biasValue = el("output", { for: biasId }, fmt(bias, 3));
      const biasInput = el("input", {
        id: biasId,
        type: "range",
        min: -6,
        max: 6,
        step: 0.01,
        value: bias,
        disabled: snapshot.trainingRequested,
        "aria-label": `Edit ${unit.label} bias between minus six and six`,
        onchange: (event) => {
          const value = Number(event.currentTarget.value);
          biasValue.value = value.toFixed(2);
          controller.post({
            type: "setParameter",
            parameter: { kind: "bias", layer, neuron: unit.index, value },
          });
          announce(`Updated ${unit.label} bias. The parameter revision has changed.`);
        },
        oninput: (event) => (biasValue.value = Number(event.currentTarget.value).toFixed(2)),
      });
      fragment.append(
        el("p", {}, "Weighted input terms", termList),
        el("p", { class: "lab-equation" }, el("code", {}, `z${unit.layer}[${unit.index + 1}] = Σ(weight × previous activation) + bias = ${fmt(z, 5)}`)),
        el("p", { class: "lab-equation" }, el("code", {}, `a${unit.layer}[${unit.index + 1}] = ${activationName}(z) = ${fmt(activation, 5)}`)),
        el("div", { class: "lab-gradient-detail" },
          el("span", {}, "Selected-sample delta ", el("output", {}, delta === undefined ? "— (select a labelled XOR sample)" : signed(delta, 6))),
          el("span", {}, "Four-sample mean bias gradient ", el("output", {}, signed(meanBiasGradient, 6))),
        ),
        el("p", { class: "lab-equation" }, lastUpdate
          ? el("code", {}, `Last epoch r${lastUpdate.beforeRevision}→r${lastUpdate.afterRevision}: ${fmt(updateBeforeBias, 5)} − ${fmt(lastUpdate.learningRate, 3)} × (${fmt(lastUpdate.biasGradients[layer][unit.index], 6)}) = ${fmt(updateAfterBias, 5)}`)
          : el("code", {}, `Next epoch preview: ${fmt(bias, 5)} − ${fmt(snapshot.learningRate, 3)} × (${fmt(meanBiasGradient, 6)}) = ${fmt(nextBias, 5)}`)),
        el("div", { class: "lab-bias-editor" }, el("label", { for: biasId }, "Edit bias · ±6", biasValue), biasInput),
      );
    }
    selectedUnitValue.replaceChildren(fragment);
  }

  function makePredictionTable(snapshot) {
    return el("table", {},
      el("thead", {}, el("tr", {}, el("th", {}, "Inputs"), el("th", {}, "Target"), el("th", {}, "P(y=1)"), el("th", {}, "BCE"), el("th", {}, "Class"))),
      el("tbody", {}, ...snapshot.predictions.map((row) => el("tr", { "data-prediction": row.id },
        el("th", { scope: "row" }, `${row.inputs[0]} ${row.inputs[1]}`),
        el("td", {}, String(row.target)),
        el("td", {}, fmt(row.probability, 5)),
        el("td", {}, fmt(row.loss, 5)),
        el("td", {}, row.probability >= 0.5 ? "1" : "0"),
      ))),
    );
  }

  function render(snapshot) {
    if (disposed || !snapshot) return;
    error.hidden = true;
    readiness.textContent = snapshot.training === "running"
      ? `Training is running in the Worker · epoch ${snapshot.epoch}`
      : snapshot.training === "paused"
        ? `Training paused · epoch ${snapshot.epoch}`
        : snapshot.activity !== "visible"
          ? `User-started experiment paused while ${snapshot.activity}`
          : `Seeded model ready · ${snapshot.epoch} training epochs · training only runs when started`;
    readiness.dataset.training = snapshot.training;
    const trainingLocked = snapshot.trainingRequested;
    for (const [id, button] of sampleButtons) {
      button.setAttribute("aria-pressed", String(id === snapshot.selectedSampleId));
      button.disabled = trainingLocked;
    }
    inputControls.forEach(({ range, output }, index) => {
      if (document.activeElement !== range)
        range.value = String(snapshot.inputs[index]);
      output.value = snapshot.inputs[index].toFixed(2);
      range.disabled = trainingLocked;
    });
    const probability = section.querySelector("[data-output-probability]");
    probability.value = fmt(snapshot.trace.probability, 5);
    section.querySelector("[data-target]").textContent =
      snapshot.target === null ? "Target —" : `Target ${snapshot.target}`;
    section.querySelector("[data-sample-loss]").textContent =
      snapshot.trace.loss === null ? "Sample loss —" : `Sample loss ${fmt(snapshot.trace.loss, 5)}`;
    section.querySelector("[data-forward-progress]").textContent =
      `Forward pass · ${snapshot.forwardProgress} of 3 layer steps${snapshot.playback === "forward" ? " · replaying" : ""}`;
    section.querySelector("[data-backward-progress]").textContent = snapshot.target === null
      ? "Backpropagation unavailable · this input has no target"
      : `Backpropagation · ${snapshot.backwardProgress} of 3 gradient steps${snapshot.playback === "backward" ? " · replaying" : ""}`;
    backwardStep.disabled = snapshot.target === null || trainingLocked;
    backwardReplay.disabled = snapshot.target === null || trainingLocked;
    forwardStep.disabled = trainingLocked;
    forwardReplay.disabled = trainingLocked;
    pausePlayback.hidden = !snapshot.playback;
    epochValue.value = String(snapshot.epoch);
    accuracyValue.value = `${snapshot.correctCount} / 4 correct`;
    batchLossValue.value = fmt(snapshot.batchLoss, 6);
    learningRateInput.value = String(snapshot.learningRate);
    learningRateOutput.value = snapshot.learningRate.toFixed(3);
    const trainingNow = snapshot.training === "running";
    trainOne.disabled = trainingLocked;
    trainStart.disabled = trainingNow;
    trainStart.hidden = trainingNow;
    trainStart.textContent = trainingLocked ? "Resume training" : "Start training";
    trainPause.hidden = !trainingLocked;
    trainPause.textContent = trainingNow ? "Pause training" : "Stop training";
    for (const [id, button] of unitButtons) {
      button.setAttribute("aria-pressed", String(id === selectedUnit));
      button.disabled = trainingLocked;
    }
    edgeSelect.disabled = trainingLocked;
    if (document.activeElement !== edgeEditor) {
      const edge = XOR_CONNECTIONS.find((item) => item.id === selectedEdge);
      const weight = snapshot.weights[edge.layer][edge.target][edge.source];
      edgeEditor.value = String(weight);
      edgeValue.value = signed(weight, 4);
      edgeEditorValue.value = weight.toFixed(2);
      edgeGradient.value = snapshot.sampleGradients
        ? signed(snapshot.sampleGradients.weightGradients[edge.layer][edge.target][edge.source], 6)
        : "— (unlabelled input)";
      edgeBatchGradient.value = signed(snapshot.batchGradients.weightGradients[edge.layer][edge.target][edge.source], 6);
      const lastUpdate = snapshot.lastParameterDelta?.afterRevision === snapshot.parameterRevision
        ? snapshot.lastParameterDelta
        : null;
      edgeUpdate.replaceChildren(lastUpdate
        ? el("code", {}, `Last epoch r${lastUpdate.beforeRevision}→r${lastUpdate.afterRevision}: ${fmt(lastUpdate.beforeWeights[edge.layer][edge.target][edge.source], 5)} − ${fmt(lastUpdate.learningRate, 3)} × (${fmt(lastUpdate.weightGradients[edge.layer][edge.target][edge.source], 6)}) = ${fmt(lastUpdate.afterWeights[edge.layer][edge.target][edge.source], 5)}`)
        : el("code", {}, `Next epoch preview: ${fmt(weight, 5)} − ${fmt(snapshot.learningRate, 3)} × (${fmt(snapshot.batchGradients.weightGradients[edge.layer][edge.target][edge.source], 6)}) = ${fmt(snapshot.stepPreview.weights[edge.layer][edge.target][edge.source], 5)}`));
    }
    edgeEditor.disabled = trainingLocked;
    learningRateInput.disabled = false;
    if (snapshot.comparison) {
      const [summary, table] = makeComparisonTable(snapshot.comparison);
      section.querySelector("[data-comparison-table]").replaceChildren(summary, table);
    } else section.querySelector("[data-comparison-table]").replaceChildren(el("p", {}, "Train one epoch to create a real before/after comparison."));
    predictionTable.replaceChildren(makePredictionTable(snapshot));
    renderUnit(snapshot);
    if (snapshot.parameterRevision !== lastAnnouncedRevision) {
      lastAnnouncedRevision = snapshot.parameterRevision;
      section.dataset.parameterRevision = String(snapshot.parameterRevision);
    }
  }

  if (initialStage) setStage(initialStage, { announceChange: false });
  const unsubscribe = controller.subscribe?.(render);
  if (controller.snapshot()) render(controller.snapshot());
  return {
    element: section,
    render,
    selectUnit(id, options) {
      if (!Number.isInteger(id) || id < 0 || id >= XOR_UNITS.length) return;
      selectUnit(id, options);
      unitButtons.get(id)?.focus({ preventScroll: true });
    },
    showError(message) {
      error.hidden = false;
      error.textContent = `${message} The accessible numerical controls remain available if the worker can be restarted.`;
      readiness.textContent = "The numerical worker is unavailable.";
    },
    dispose() {
      disposed = true;
      unsubscribe?.();
      if (inputFrame) cancelAnimationFrame(inputFrame);
      if (pendingInput) controller.post(pendingInput);
    },
  };
}
