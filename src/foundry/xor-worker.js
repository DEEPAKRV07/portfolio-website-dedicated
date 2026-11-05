import {
  applyFullBatchSgd,
  createSeededXorModel,
  DEFAULT_XOR_SEED,
  forwardXor,
  fullBatchGradients,
  gradientForXorSample,
  LEARNING_RATE_LIMITS,
  setXorParameter,
  XOR_SAMPLES,
  xorPredictions,
} from "./xor-model.js";

let runId = -1;
let parameterRevision = 0;
let model = null;
let inputs = [0, 1];
let sampleId = "01";
let learningRate = 0.12;
let epoch = 0;
let forwardProgress = 3;
let backwardProgress = 0;
let trainingRequested = false;
let trainingActive = false;
let visible = true;
let active = true;
let motionEnabled = true;
let trainTimer = 0;
let playbackTimer = 0;
let playback = "";
let lastPublished = 0;
let publishTimer = 0;
let snapshotSequence = 0;
const SNAPSHOT_INTERVAL_MS = 120;
let lastParameterDelta = null;
let lastComparison = null;

const selectedSample = () => XOR_SAMPLES.find((sample) => sample.id === sampleId) ?? null;
const selectedTarget = () => selectedSample()?.target ?? null;

function currentSnapshot() {
  const target = selectedTarget();
  const trace = forwardXor(model, inputs, target);
  const batch = fullBatchGradients(model);
  const sampleGradients =
    target === null ? null : gradientForXorSample(model, inputs, target);
  const predictions = xorPredictions(model);
  const stepPreview = {
    fromRevision: parameterRevision,
    toRevision: parameterRevision + 1,
    weights: model.weights.map((layer, l) =>
      layer.map((row, j) => row.map((value, i) =>
        value - learningRate * batch.weightGradients[l][j][i],
      )),
    ),
    biases: model.biases.map((layer, l) =>
      layer.map((value, j) => value - learningRate * batch.biasGradients[l][j]),
    ),
  };
  return {
    type: "snapshot",
    runId,
    parameterRevision,
    epoch,
    seed: model.seed,
    topology: [2, 4, 4, 1],
    weights: model.weights,
    biases: model.biases,
    inputs: [...inputs],
    selectedSampleId: sampleId,
    target,
    learningRate,
    trace,
    sampleGradients,
    batchGradients: batch,
    stepPreview,
    batchLoss: batch.loss,
    predictions,
    correctCount: predictions.filter((prediction) => prediction.correct).length,
    forwardProgress,
    backwardProgress,
    playback,
    training: trainingRequested
      ? trainingActive
        ? "running"
        : "paused"
      : "stopped",
    trainingRequested,
    activity: !active ? "offscreen" : !visible ? "hidden" : "visible",
    lastParameterDelta,
    comparison: lastComparison,
  };
}

function publish(force = false) {
  if (!model || runId < 0) return;
  const elapsed = performance.now() - lastPublished;
  if (!force && lastPublished > 0 && elapsed < SNAPSHOT_INTERVAL_MS) {
    if (!publishTimer)
      publishTimer = setTimeout(() => {
        publishTimer = 0;
        publish(true);
      }, SNAPSHOT_INTERVAL_MS - elapsed);
    return;
  }
  if (publishTimer) {
    clearTimeout(publishTimer);
    publishTimer = 0;
  }
  const snapshot = currentSnapshot();
  snapshot.sequence = ++snapshotSequence;
  self.postMessage(snapshot);
  lastPublished = performance.now();
}

function stopTrainTimer() {
  clearTimeout(trainTimer);
  trainTimer = 0;
  trainingActive = false;
}

function stopPlayback() {
  clearTimeout(playbackTimer);
  playbackTimer = 0;
  playback = "";
}

function canRun() {
  return trainingRequested && visible && active;
}

function scheduleTraining() {
  if (!canRun() || trainTimer) return;
  trainingActive = true;
  trainTimer = setTimeout(trainingChunk, 0);
}

function trainingChunk() {
  trainTimer = 0;
  if (!canRun()) {
    trainingActive = false;
    publish();
    return;
  }
  trainingActive = true;
  const started = performance.now();
  let updates = 0;
  while (updates < 128 && performance.now() - started < 4 && canRun()) {
    const beforeModel = model;
    const beforeRevision = parameterRevision;
    const result = applyFullBatchSgd(model, learningRate);
    model = result.model;
    lastComparison = {
      before: result.before,
      after: result.after,
      beforeLoss: result.gradients.loss,
      afterLoss: fullBatchGradients(model).loss,
    };
    lastParameterDelta = {
      ...result.parameterDelta,
      beforeWeights: beforeModel.weights,
      afterWeights: result.model.weights,
      beforeBiases: beforeModel.biases,
      afterBiases: result.model.biases,
      beforeRevision,
      afterRevision: beforeRevision + 1,
    };
    parameterRevision++;
    epoch++;
    updates++;
  }
  if (performance.now() - lastPublished >= SNAPSHOT_INTERVAL_MS) publish();
  if (canRun()) trainTimer = setTimeout(trainingChunk, 0);
  else {
    trainingActive = false;
    publish();
  }
}

function startPlayback(mode, motion = true) {
  stopPlayback();
  if (mode === "backward" && selectedTarget() === null) return;
  playback = mode;
  forwardProgress = mode === "forward" ? 0 : forwardProgress;
  backwardProgress = mode === "backward" ? 0 : backwardProgress;
  publish();
  if (!motion || !motionEnabled || !visible || !active) {
    forwardProgress = mode === "forward" ? 3 : forwardProgress;
    backwardProgress = mode === "backward" ? 3 : backwardProgress;
    playback = "";
    publish();
    return;
  }
  let step = 0;
  const tick = () => {
    if (playback !== mode) return;
    step++;
    if (mode === "forward") forwardProgress = step;
    else backwardProgress = step;
    publish();
    if (step < 3) playbackTimer = setTimeout(tick, 360);
    else {
      playbackTimer = 0;
      publish();
      playback = "";
      publish();
    }
  };
  playbackTimer = setTimeout(tick, 360);
}

function handle(message) {
  switch (message.type) {
    case "init": {
      stopTrainTimer();
      stopPlayback();
      runId = message.runId;
      parameterRevision = 0;
      model = createSeededXorModel(message.seed ?? DEFAULT_XOR_SEED);
      inputs = [0, 1];
      sampleId = "01";
      learningRate = 0.12;
      epoch = 0;
      forwardProgress = 0;
      backwardProgress = 0;
      lastParameterDelta = null;
      lastComparison = null;
      active = message.active !== false;
      visible = message.visible !== false;
      motionEnabled = message.motion !== false;
      publish();
      return;
    }
    case "setInput": {
      if (trainingRequested) throw new Error("Pause training before changing model inputs.");
      const index = message.index;
      if (![0, 1].includes(index) || !Number.isFinite(message.value))
        throw new RangeError("Input slider is invalid.");
      inputs[index] = Math.min(1, Math.max(0, message.value));
      sampleId = null;
      forwardProgress = 0;
      backwardProgress = 0;
      stopPlayback();
      publish();
      return;
    }
    case "selectSample": {
      if (trainingRequested) throw new Error("Pause training before changing the selected sample.");
      const sample = XOR_SAMPLES.find((item) => item.id === message.sampleId);
      if (!sample) throw new RangeError("That labelled XOR sample does not exist.");
      inputs = [...sample.inputs];
      sampleId = sample.id;
      forwardProgress = 3;
      backwardProgress = 0;
      stopPlayback();
      publish();
      return;
    }
    case "setLearningRate":
      if (
        !Number.isFinite(message.value) ||
        message.value < LEARNING_RATE_LIMITS.min ||
        message.value > LEARNING_RATE_LIMITS.max
      )
        throw new RangeError("Learning rate is outside the reviewed limits.");
      learningRate = message.value;
      publish();
      return;
    case "forwardStep":
      stopPlayback();
      forwardProgress = Math.min(3, forwardProgress + 1);
      backwardProgress = 0;
      publish();
      return;
    case "replayForward":
      startPlayback("forward", message.motion !== false);
      return;
    case "backwardStep":
      if (selectedTarget() === null) return;
      stopPlayback();
      backwardProgress = Math.min(3, backwardProgress + 1);
      publish();
      return;
    case "replayBackward":
      startPlayback("backward", message.motion !== false);
      return;
    case "pausePlayback":
      stopPlayback();
      publish();
      return;
    case "trainEpoch": {
      if (trainingRequested) throw new Error("Pause training before stepping one epoch.");
      stopPlayback();
      const before = xorPredictions(model), beforeLoss = fullBatchGradients(model).loss;
      const beforeModel = model;
      const beforeRevision = parameterRevision;
      const result = applyFullBatchSgd(model, learningRate);
      model = result.model;
      epoch++;
      parameterRevision++;
      forwardProgress = 3;
      backwardProgress = 3;
      lastParameterDelta = {
        ...result.parameterDelta,
        beforeWeights: beforeModel.weights,
        afterWeights: result.model.weights,
        beforeBiases: beforeModel.biases,
        afterBiases: result.model.biases,
        beforeRevision,
        afterRevision: beforeRevision + 1,
      };
      lastComparison = {
        before,
        after: result.after,
        beforeLoss,
        afterLoss: fullBatchGradients(model).loss,
      };
      publish();
      return;
    }
    case "startTraining":
      if (!trainingRequested) {
        trainingRequested = true;
        lastComparison = null;
      }
      scheduleTraining();
      publish();
      return;
    case "pauseTraining":
      trainingRequested = false;
      stopTrainTimer();
      publish();
      return;
    case "setActive":
      active = Boolean(message.value);
      if (!active) stopPlayback();
      if (canRun()) scheduleTraining();
      else if (trainTimer) {
        clearTimeout(trainTimer);
        trainTimer = 0;
        trainingActive = false;
      }
      publish();
      return;
    case "setMotion":
      motionEnabled = Boolean(message.value);
      if (!motionEnabled && playback) {
        const mode = playback;
        forwardProgress = mode === "forward" ? 3 : forwardProgress;
        backwardProgress = mode === "backward" ? 3 : backwardProgress;
        stopPlayback();
      }
      publish();
      return;
    case "setVisible":
      visible = Boolean(message.value);
      if (!visible) stopPlayback();
      if (canRun()) scheduleTraining();
      else if (trainTimer) {
        clearTimeout(trainTimer);
        trainTimer = 0;
        trainingActive = false;
      }
      publish();
      return;
    case "setParameter":
      if (trainingRequested) throw new Error("Pause training before editing a parameter.");
      model = setXorParameter(model, message.parameter);
      parameterRevision++;
      forwardProgress = 3;
      backwardProgress = selectedTarget() === null ? 0 : 3;
      lastComparison = null;
      publish();
      return;
    case "reset":
      stopTrainTimer();
      stopPlayback();
      trainingRequested = false;
      model = createSeededXorModel(message.seed ?? DEFAULT_XOR_SEED);
      parameterRevision++;
      epoch = 0;
      forwardProgress = 3;
      backwardProgress = 0;
      lastParameterDelta = null;
      lastComparison = null;
      publish();
      return;
    default:
      throw new RangeError(`Unsupported XOR worker command: ${message.type}`);
  }
}

self.addEventListener("message", (event) => {
  try {
    handle(event.data ?? {});
  } catch (error) {
    self.postMessage({
      type: "error",
      runId,
      parameterRevision,
      message: error instanceof Error ? error.message : "Numerical worker error.",
    });
  }
});
