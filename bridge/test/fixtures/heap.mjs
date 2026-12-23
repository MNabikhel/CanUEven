import v8 from 'node:v8';
/** Read through the stream's events: on Node.js 20.17 "for await" (and text() of stream/consumers) never finishes on a heap snapshot, though all of it arrives. */
export const heapText = () => new Promise((resolve, reject) => { const parts = []; v8.getHeapSnapshot().on('data', (part) => parts.push(part)).on('error', reject).on('end', () => resolve(Buffer.concat(parts).toString())); });
