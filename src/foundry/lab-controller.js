import { DEFAULT_XOR_SEED } from "./xor-model.js";

export class NeuralLabController {
  constructor({ onSnapshot, onError, seed = DEFAULT_XOR_SEED, active = true, motion } = {}) {
    this.onSnapshot = onSnapshot;
    this.onError = onError;
    this.listeners = new Set();
    this.seed = seed;
    this.runId = 0;
    this.latest = null;
    this.current = null;
    this.frozen = null;
    this.queued = null;
    this.active = Boolean(active);
    this.visible = !document.hidden;
    this.motion = motion ?? !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.disposed = false;
    this.startWorker();
  }

  startWorker() {
    this.runId++;
    const runId = this.runId;
    try {
      this.worker = new Worker(new URL("./xor-worker.js", import.meta.url), {
        type: "module",
        name: "neural-foundry-xor",
      });
    } catch (error) {
      this.onError?.(error);
      return;
    }
    this.worker.onmessage = (event) => {
      if (this.disposed || event.data?.runId !== this.runId) return;
      if (event.data.type === "error") {
        this.onError?.(new Error(event.data.message));
        return;
      }
      const snapshot = event.data;
      this.latest = snapshot;
      if (this.frozen) {
        if (snapshot.parameterRevision !== this.frozen.parameterRevision)
          this.queued = snapshot;
        if (snapshot.playback) {
          this.current = {
            ...this.frozen,
            playback: snapshot.playback,
            forwardProgress: snapshot.forwardProgress,
            backwardProgress: snapshot.backwardProgress,
            training: snapshot.training,
            activity: snapshot.activity,
          };
          this.emit(this.current);
          return;
        }
        this.frozen = null;
        this.current = this.queued ?? snapshot;
        this.queued = null;
        this.emit(this.current);
        return;
      }
      this.current = snapshot;
      this.emit(snapshot);
    };
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.onError?.(new Error(event.message || "The numerical worker stopped."));
    };
    this.worker.postMessage({
      type: "init",
      runId,
      seed: this.seed,
      active: this.active,
      visible: this.visible,
      motion: this.motion,
    });
  }

  post(message) {
    if (!this.disposed && this.worker) this.worker.postMessage(message);
  }

  emit(snapshot) {
    this.onSnapshot?.(snapshot);
    for (const listener of this.listeners) listener(snapshot);
  }

  subscribe(listener) {
    this.listeners.add(listener);
    if (this.current) listener(this.current);
    return () => this.listeners.delete(listener);
  }

  replayForward() {
    this.frozen = this.latest;
    this.queued = null;
    this.post({ type: "replayForward", motion: this.motion });
  }

  replayBackward() {
    if (!this.latest?.target && this.latest?.target !== 0) return;
    this.frozen = this.latest;
    this.queued = null;
    this.post({ type: "replayBackward", motion: this.motion });
  }

  setActive(value) {
    this.active = Boolean(value);
    this.post({ type: "setActive", value: this.active });
  }

  setVisible(value) {
    this.visible = Boolean(value);
    this.post({ type: "setVisible", value: this.visible });
  }

  setMotion(value) {
    this.motion = Boolean(value);
    this.post({ type: "setMotion", value: this.motion });
  }

  restart() {
    if (this.disposed) return;
    this.worker?.terminate();
    this.latest = null;
    this.current = null;
    this.frozen = null;
    this.queued = null;
    this.startWorker();
  }

  snapshot() {
    return this.current;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.worker?.terminate();
    this.latest = null;
    this.current = null;
    this.frozen = null;
    this.queued = null;
    this.listeners.clear();
  }
}
