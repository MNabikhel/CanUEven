// Loaded into a thread with --import: its clock can be moved from outside (workerData.ahead, in ms).
import { workerData } from 'node:worker_threads';

const real = Date.now, ahead = new Int32Array(workerData.ahead);
Date.now = () => real() + Atomics.load(ahead, 0);
