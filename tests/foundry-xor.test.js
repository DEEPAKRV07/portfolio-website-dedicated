import test from "node:test";
import assert from "node:assert/strict";
import {
  applyFullBatchSgd,
  binaryCrossEntropyFromLogit,
  createSeededXorModel,
  forwardXor,
  fullBatchGradients,
  parameterCount,
  setXorParameter,
  XOR_SAMPLES,
  XOR_TOPOLOGY,
  xorPredictions,
} from "../src/foundry/xor-model.js";

test("approved XOR topology has 11 units, 28 weights and 9 biases", () => {
  const model = createSeededXorModel();
  assert.deepEqual(XOR_TOPOLOGY, [2, 4, 4, 1]);
  assert.equal(model.weights.reduce((sum, layer) => sum + layer.flat().length, 0), 28);
  assert.equal(model.biases.reduce((sum, layer) => sum + layer.length, 0), 9);
  assert.equal(parameterCount(model), 37);
  assert.deepEqual(model.biases, [Array(4).fill(0), Array(4).fill(0), [0]]);
});

test("seeded Xavier initialization and replay are deterministic", () => {
  const a = createSeededXorModel(42), b = createSeededXorModel(42);
  assert.deepEqual(a, b);
  assert.deepEqual(xorPredictions(a), xorPredictions(b));
  assert.notDeepEqual(createSeededXorModel(43), a);
});

test("zero-parameter forward fixture is hand-computable and unlabeled input has no loss", () => {
  const model = createSeededXorModel(1);
  model.weights.forEach((layer) => layer.forEach((row) => row.fill(0)));
  const trace = forwardXor(model, [0, 1], 1);
  assert.deepEqual(trace.z, [[0, 0, 0, 0], [0, 0, 0, 0], [0]]);
  assert.deepEqual(trace.activations, [
    [0, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0.5],
  ]);
  assert.equal(trace.probability, 0.5);
  assert.equal(trace.loss, Math.log(2));
  assert.equal(forwardXor(model, [0.3, 0.8]).loss, null);
  assert.throws(() => forwardXor(model, [1.1, 0]), /finite values from 0 to 1/);
});

test("binary cross-entropy remains finite for extreme correct and incorrect logits", () => {
  assert.equal(binaryCrossEntropyFromLogit(1000, 1), 0);
  assert.equal(binaryCrossEntropyFromLogit(-1000, 0), 0);
  assert.equal(binaryCrossEntropyFromLogit(1000, 0), 1000);
  assert.equal(binaryCrossEntropyFromLogit(-1000, 1), 1000);
  assert.throws(() => binaryCrossEntropyFromLogit(Infinity, 1), /finite logit/);
});

test("full-batch analytic gradients match central finite differences", () => {
  const model = createSeededXorModel(20261105), analytic = fullBatchGradients(model);
  const loss = (candidate) =>
    XOR_SAMPLES.reduce(
      (sum, sample) => sum + forwardXor(candidate, sample.inputs, sample.target).loss,
      0,
    ) / XOR_SAMPLES.length;
  const h = 1e-5;
  for (let layer = 0; layer < model.weights.length; layer++) {
    for (let neuron = 0; neuron < model.weights[layer].length; neuron++) {
      for (let source = 0; source < model.weights[layer][neuron].length; source++) {
        const value = model.weights[layer][neuron][source];
        const plus = setXorParameter(model, {
          kind: "weight",
          layer,
          neuron,
          source,
          value: value + h,
        });
        const minus = setXorParameter(model, {
          kind: "weight",
          layer,
          neuron,
          source,
          value: value - h,
        });
        const numerical = (loss(plus) - loss(minus)) / (2 * h);
        const expected = analytic.weightGradients[layer][neuron][source];
        assertGradientClose(numerical, expected, `W${layer}.${neuron}.${source}`);
      }
      const value = model.biases[layer][neuron];
      const plus = setXorParameter(model, {
        kind: "bias",
        layer,
        neuron,
        value: value + h,
      });
      const minus = setXorParameter(model, {
        kind: "bias",
        layer,
        neuron,
        value: value - h,
      });
      const numerical = (loss(plus) - loss(minus)) / (2 * h);
      const expected = analytic.biasGradients[layer][neuron];
      assertGradientClose(numerical, expected, `b${layer}.${neuron}`);
    }
  }
});

test("one full-batch SGD epoch applies old minus rate times mean gradient", () => {
  const model = createSeededXorModel(42), rate = 0.1;
  const result = applyFullBatchSgd(model, rate);
  for (let layer = 0; layer < model.weights.length; layer++) {
    for (let neuron = 0; neuron < model.weights[layer].length; neuron++) {
      for (let source = 0; source < model.weights[layer][neuron].length; source++) {
        assert.equal(
          result.model.weights[layer][neuron][source],
          model.weights[layer][neuron][source] -
            rate * result.gradients.weightGradients[layer][neuron][source],
        );
      }
      assert.equal(
        result.model.biases[layer][neuron],
        model.biases[layer][neuron] - rate * result.gradients.biasGradients[layer][neuron],
      );
    }
  }
  assert.notDeepEqual(result.before, result.after);
  assert.throws(() => applyFullBatchSgd(model, 2), /outside the reviewed limits/);
});

test("the documented seed demonstrates measured XOR convergence with full-batch SGD", () => {
  let model = createSeededXorModel();
  const initialLoss = fullBatchGradients(model).loss;
  for (let epoch = 0; epoch < 5000; epoch++)
    model = applyFullBatchSgd(model, 0.12).model;
  const result = fullBatchGradients(model);
  assert.ok(result.loss < initialLoss);
  assert.ok(result.loss < 0.002, `final mean BCE ${result.loss}`);
  assert.deepEqual(xorPredictions(model).map((item) => item.correct), [true, true, true, true]);
});

test("weight and bias editing are bounded, copied and dimension checked", () => {
  const model = createSeededXorModel(7), original = model.weights[0][0][0];
  const edited = setXorParameter(model, {
    kind: "weight",
    layer: 0,
    neuron: 0,
    source: 0,
    value: 0.75,
  });
  assert.equal(edited.weights[0][0][0], 0.75);
  assert.equal(model.weights[0][0][0], original);
  assert.throws(
    () => setXorParameter(model, { kind: "bias", layer: 2, neuron: 1, value: 0 }),
    /outside the reviewed XOR model bounds/,
  );
  assert.throws(
    () => setXorParameter(model, { kind: "weight", layer: 0, neuron: 0, source: 2, value: 0 }),
    /Connection source/,
  );
});

function assertGradientClose(numerical, analytic, parameter) {
  const absolute = Math.abs(numerical - analytic);
  if (Math.abs(analytic) < 1e-7)
    assert.ok(absolute < 1e-7, `${parameter}: absolute error ${absolute}`);
  else
    assert.ok(
      absolute / Math.abs(analytic) < 1e-5,
      `${parameter}: relative error ${absolute / Math.abs(analytic)}`,
    );
}
