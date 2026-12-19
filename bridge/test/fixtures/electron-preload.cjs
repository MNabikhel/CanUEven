// Loaded with "node -r" before app/main.cjs: require('electron') then gets the stand-in
// next to this file instead of the real program.
const Module = require('node:module');
const path = require('node:path');

const stub = path.join(__dirname, 'electron-stub.cjs');
const load = Module._load;
Module._load = function (request, ...rest) {
  return load.call(this, request === 'electron' ? stub : request, ...rest);
};
