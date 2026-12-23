// The states difference.mjs puts each sentence into. setup: sentences sent first, the same way a person would.
import path from 'node:path';
import { ASIDES, SHAPING, CLOSING } from './difference-shaping.mjs';
const cloud = ({ at }) => ({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0000000000000000000000', OPENAI_BASE_URL: `${at}/cloud/v1` });
const APPS_ON = { 'kept/assistant.json': { off: [], cloudApps: 'OpenAI', appsSeen: true } };
// an app made by talking is open: built once on this computer (no model is real), then the state begins
const OWN = { only: [...ASIDES, ...SHAPING], wish: 'Make me an app that counts my push-ups, goal twenty.' };
const cloudBuilder = ({ at }) => ({ OPENAI_BASE_URL: `${at}/cloud/v1` });
export const STATES = {
  'own-app': { ...OWN, setup: ['open Push-Ups'] },
  // a change the model makes, so that the app is being shaped ("goal thirty" alone is the app's own doing)
  'own-app-changed': { ...OWN, setup: ['open Push-Ups', 'make the numbers bigger', 'open Push-Ups'] },
  // a cloud builder: before anything was said yes to, with the card up, and after one tapped yes to a change
  'own-app-cloud': { ...OWN, env: cloudBuilder, cloud: true, setup: ['open Push-Ups'] },
  'own-app-card': { ...OWN, env: cloudBuilder, cloud: true, setup: ['open Push-Ups', 'make the numbers bigger'] },
  'own-app-cloud-yes': { ...OWN, env: cloudBuilder, cloud: true, setup: ['open Push-Ups', 'make the numbers bigger', 'TAP', 'open Push-Ups'] },
  // something else is on the display and an app being shaped is behind it: which one does "close it" mean?
  'behind-timer': { ...OWN, only: CLOSING, setup: ['open Push-Ups', 'make the numbers bigger', 'open Push-Ups', 'set a timer for 10 minutes'] },
  'behind-list': { ...OWN, only: CLOSING, setup: ['open Push-Ups', 'make the numbers bigger', 'open Push-Ups', 'start a shopping list with milk, eggs and bread'] },
  'behind-answer': { ...OWN, only: CLOSING, setup: ['open Push-Ups', 'make the numbers bigger', 'open Push-Ups', 'what is the capital of France?'] },
  'apps-on': { env: cloud, files: APPS_ON },
  'apps-on-data': { env: cloud, files: APPS_ON, setup: ['open habits'] },
  // a timer and a list from before Work IQ was switched off are only kept; the old side has ordinary ones
  kept: { setup: ['set a timer for 10 minutes', 'start a shopping list with milk, eggs and bread'], shelve: true, plainOld: true },
  'kept-both': { setup: ['set a timer for 10 minutes', 'start a shopping list with milk, eggs and bread'], shelve: true },
  'no-credit-chat': { env: cloud, noCredit: true, chat: 'home' },
  'chat-home': { setup: ['open habits'], chat: 'home' },
  'chat-settings': { setup: ['open habits'], chat: 'settings' },
  nothing: {},
  timer: { setup: ['set a timer for 10 minutes'] },
  'two-timers': { setup: ['set a pasta timer for 10 minutes', 'set an egg timer for 5 minutes'] },
  reminders: { setup: ['remind me at 6pm to call the bank', 'remind me tomorrow at 9 to water the plants'], setupKeeps: true },
  list: { setup: ['start a shopping list with milk, eggs and bread'] },
  'two-lists': { setup: ['start a shopping list with milk and eggs', 'start a packing list with socks and a charger'] },
  app: { setup: ['open habits'] },
  answered: { setup: ['what is the capital of France?'] },
  // in the middle of cooking: "add water" is a step, not a shopping list
  recipe: { setup: ['how do I make pancakes?'] },
  builder: { setup: ['make me an app'] },
  workiq: { env: ({ folder }) => ({ WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${path.join(folder, 'test', 'fixtures', 'fake-workiq.mjs')}"` }) },
  chatgpt: { env: ({ at }) => ({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0000000000000000000000', OPENAI_BASE_URL: `${at}/cloud/v1` }) },
};
