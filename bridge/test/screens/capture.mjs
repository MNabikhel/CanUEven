// The tools of the glasses with a page that only records what it is told to draw: a scene drives a tool to a state and
// takes the frame that the glasses would get.
import { makeTools } from '../../glasses/index.js';

export function makeScreen({ lang = 'en', now = () => Date.now(), ...more } = {}) {
  let last = null, said = '';
  const calls = [];
  const draw = (text, full = true, picture = null, drawn = null, talks = false, voice = null) => {
    last = voice ? { text, voice } : picture ? { text, picture: { ...picture } } : drawn ? { text, drawn } : { text, full };
    calls.push(last);
  };
  const page = {
    draw, say: (t) => { said = t; }, home: (text) => { last = { home: true, text }; calls.push(last); }, current: () => '', free: () => true, now,
    get: async () => ({}), post: async () => ({}), ask: async () => ({}), hear: () => true, deaf: () => {}, saw: () => {}, lang: () => lang, ...more,
  };
  const tools = makeTools(page);
  return { tools, calls, frame: () => last, said: () => said };
}
