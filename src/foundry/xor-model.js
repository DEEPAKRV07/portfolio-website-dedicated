export const XOR_TOPOLOGY = Object.freeze([2, 4, 4, 1]);
export const XOR_LAYER_LABELS = Object.freeze([
  "Input",
  "Hidden layer 1",
  "Hidden layer 2",
  "Output",
]);
export const XOR_UNITS = Object.freeze(
  XOR_TOPOLOGY.flatMap((count, layer) =>
    Array.from({ length: count }, (_, index) => ({
      id: XOR_TOPOLOGY.slice(0, layer).reduce((sum, size) => sum + size, 0) + index,
      layer,
      index,
      label: `${XOR_LAYER_LABELS[layer]} · ${layer === 0 ? "x" : layer === 3 ? "y" : "Unit"} ${index + 1}`,
    })),
  ),
);
export const XOR_CONNECTIONS = Object.freeze(
  XOR_TOPOLOGY.slice(1).flatMap((fanOut, layer) =>
    Array.from({ length: XOR_TOPOLOGY[layer] * fanOut }, (_, edge) => {
      const source = Math.floor(edge / fanOut), target = edge % fanOut;
      return {
        id: `L${layer + 1}-N${source + 1}→N${target + 1}`,
        layer,
        source,
        target,
      };
    }),
  ),
);
export const XOR_SAMPLES = Object.freeze([
  Object.freeze({ id: "00", inputs: Object.freeze([0, 0]), target: 0 }),
  Object.freeze({ id: "01", inputs: Object.freeze([0, 1]), target: 1 }),
  Object.freeze({ id: "10", inputs: Object.freeze([1, 0]), target: 1 }),
  Object.freeze({ id: "11", inputs: Object.freeze([1, 1]), target: 0 }),
]);
export const DEFAULT_XOR_SEED = 0x584f5202;
export const LEARNING_RATE_LIMITS = Object.freeze({ min: 0.005, max: 0.25 });

const sigmoid = (x) => {
  if (x >= 0) return 1 / (1 + Math.exp(-x));
  const e = Math.exp(x);
  return e / (1 + e);
};

export function binaryCrossEntropyFromLogit(logit, target) {
  if (!Number.isFinite(logit) || ![0, 1].includes(target))
    throw new RangeError("Binary cross-entropy requires a finite logit and binary target.");
  return Math.max(logit, 0) - logit * target + Math.log1p(Math.exp(-Math.abs(logit)));
}

function randomFor(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeededXorModel(seed = DEFAULT_XOR_SEED) {
  if (!Number.isSafeInteger(seed)) throw new TypeError("Seed must be a safe integer.");
  const random = randomFor(seed), weights = [], biases = [];
  for (let layer = 0; layer < XOR_TOPOLOGY.length - 1; layer++) {
    const fanIn = XOR_TOPOLOGY[layer], fanOut = XOR_TOPOLOGY[layer + 1];
    const limit = Math.sqrt(6 / (fanIn + fanOut));
    weights.push(
      Array.from({ length: fanOut }, () =>
        Array.from({ length: fanIn }, () => (random() * 2 - 1) * limit),
      ),
    );
    biases.push(Array(fanOut).fill(0));
  }
  return { seed: seed >>> 0, weights, biases };
}

function validateModel(model) {
  if (
    !model ||
    model.weights?.length !== XOR_TOPOLOGY.length - 1 ||
    model.biases?.length !== XOR_TOPOLOGY.length - 1
  )
    throw new TypeError("Model does not match the approved XOR topology.");
  for (let layer = 0; layer < XOR_TOPOLOGY.length - 1; layer++) {
    const rows = model.weights[layer], bias = model.biases[layer];
    if (
      rows?.length !== XOR_TOPOLOGY[layer + 1] ||
      bias?.length !== XOR_TOPOLOGY[layer + 1] ||
      rows.some((row) => row.length !== XOR_TOPOLOGY[layer]) ||
      [...rows.flat(), ...bias].some((value) => !Number.isFinite(value))
    )
      throw new TypeError(`Invalid parameters in layer ${layer + 1}.`);
  }
}

function checkedInputs(inputs) {
  if (
    !Array.isArray(inputs) ||
    inputs.length !== 2 ||
    inputs.some((x) => !Number.isFinite(x) || x < 0 || x > 1)
  )
    throw new RangeError("XOR inputs must be two finite values from 0 to 1.");
  return [...inputs];
}

export function forwardXor(model, inputs, target = null) {
  validateModel(model);
  const x = checkedInputs(inputs);
  if (target !== null && ![0, 1].includes(target))
    throw new RangeError("Target must be 0, 1 or null for an unlabeled input.");
  const activations = [x], z = [], weightedTerms = [];
  for (let layer = 0; layer < XOR_TOPOLOGY.length - 1; layer++) {
    const terms = model.weights[layer].map((row, neuron) =>
      row.map((weight, source) => weight * activations[layer][source]),
    );
    const preactivation = terms.map(
      (row, neuron) => row.reduce((sum, value) => sum + value, 0) + model.biases[layer][neuron],
    );
    const output =
      layer === XOR_TOPOLOGY.length - 2
        ? preactivation.map(sigmoid)
        : preactivation.map(Math.tanh);
    weightedTerms.push(terms);
    z.push(preactivation);
    activations.push(output);
  }
  const logit = z.at(-1)[0], probability = activations.at(-1)[0];
  return {
    inputs: x,
    target,
    activations,
    z,
    weightedTerms,
    logit,
    probability,
    loss: target === null ? null : binaryCrossEntropyFromLogit(logit, target),
  };
}

export function gradientForXorSample(model, inputs, target) {
  const trace = forwardXor(model, inputs, target);
  const deltas = model.weights.map((layer) => Array(layer.length).fill(0));
  const last = deltas.length - 1;
  deltas[last][0] = trace.probability - target;
  for (let layer = last - 1; layer >= 0; layer--) {
    for (let neuron = 0; neuron < deltas[layer].length; neuron++) {
      let downstream = 0;
      for (let next = 0; next < deltas[layer + 1].length; next++)
        downstream += model.weights[layer + 1][next][neuron] * deltas[layer + 1][next];
      const activation = trace.activations[layer + 1][neuron];
      deltas[layer][neuron] = downstream * (1 - activation * activation);
    }
  }
  const weightGradients = model.weights.map((layer, layerIndex) =>
    layer.map((row, neuron) =>
      row.map((_, source) => deltas[layerIndex][neuron] * trace.activations[layerIndex][source]),
    ),
  );
  const biasGradients = deltas.map((layer) => [...layer]);
  return { trace, deltas, weightGradients, biasGradients };
}

export function fullBatchGradients(model) {
  const samples = XOR_SAMPLES.map((sample) =>
    gradientForXorSample(model, sample.inputs, sample.target),
  );
  const weightGradients = model.weights.map((layer, layerIndex) =>
    layer.map((row, neuron) =>
      row.map(
        (_, source) =>
          samples.reduce(
            (sum, sample) => sum + sample.weightGradients[layerIndex][neuron][source],
            0,
          ) / samples.length,
      ),
    ),
  );
  const biasGradients = model.biases.map((layer, layerIndex) =>
    layer.map(
      (_, neuron) =>
        samples.reduce((sum, sample) => sum + sample.biasGradients[layerIndex][neuron], 0) /
        samples.length,
    ),
  );
  const loss = samples.reduce((sum, sample) => sum + sample.trace.loss, 0) / samples.length;
  return { weightGradients, biasGradients, loss, samples };
}

export function xorPredictions(model) {
  return XOR_SAMPLES.map((sample) => {
    const trace = forwardXor(model, sample.inputs, sample.target);
    return {
      id: sample.id,
      inputs: [...sample.inputs],
      target: sample.target,
      probability: trace.probability,
      loss: trace.loss,
      correct: (trace.probability >= 0.5 ? 1 : 0) === sample.target,
    };
  });
}

export function applyFullBatchSgd(model, learningRate) {
  validateModel(model);
  if (
    !Number.isFinite(learningRate) ||
    learningRate < LEARNING_RATE_LIMITS.min ||
    learningRate > LEARNING_RATE_LIMITS.max
  )
    throw new RangeError("Learning rate is outside the reviewed limits.");
  const before = xorPredictions(model), gradients = fullBatchGradients(model);
  const next = {
    seed: model.seed,
    weights: model.weights.map((layer, l) =>
      layer.map((row, j) =>
        row.map((value, i) => value - learningRate * gradients.weightGradients[l][j][i]),
      ),
    ),
    biases: model.biases.map((layer, l) =>
      layer.map((value, j) => value - learningRate * gradients.biasGradients[l][j]),
    ),
  };
  const after = xorPredictions(next);
  const parameterDelta = {
    weightGradients: gradients.weightGradients,
    biasGradients: gradients.biasGradients,
    learningRate,
  };
  return { model: next, gradients, parameterDelta, before, after };
}

export function setXorParameter(model, { kind, layer, neuron, source, value }) {
  validateModel(model);
  if (
    !["weight", "bias"].includes(kind) ||
    !Number.isInteger(layer) ||
    layer < 0 ||
    layer >= model.weights.length ||
    !Number.isInteger(neuron) ||
    neuron < 0 ||
    neuron >= XOR_TOPOLOGY[layer + 1] ||
    !Number.isFinite(value) ||
    Math.abs(value) > 6
  )
    throw new RangeError("Parameter edit is outside the reviewed XOR model bounds.");
  const next = {
    seed: model.seed,
    weights: model.weights.map((rows) => rows.map((row) => [...row])),
    biases: model.biases.map((rows) => [...rows]),
  };
  if (kind === "weight") {
    if (!Number.isInteger(source) || source < 0 || source >= XOR_TOPOLOGY[layer])
      throw new RangeError("Connection source does not exist in this layer.");
    next.weights[layer][neuron][source] = value;
  } else next.biases[layer][neuron] = value;
  return next;
}

export function parameterCount(model) {
  validateModel(model);
  return model.weights.reduce((sum, layer) => sum + layer.flat().length, 0) +
    model.biases.reduce((sum, layer) => sum + layer.length, 0);
}
