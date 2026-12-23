// Home Assistant. Names of the tools and form of the answers: home-assistant.io/integrations/mcp_server, .../llm and the public
// source (22 December 2026). home: with the names of version 2026.9 and later; home-older.mjs has the ones before.
import { day, moment, json, f, looks, changes } from './days.mjs';

const thing = (names, domain, state, areas = '', attributes = {}) => ({ names, domain, state, areas, attributes });
const temp = (names, state, areas) => thing(names, 'sensor', state, areas, { unit_of_measurement: '°C', device_class: 'temperature' });
const all = [
  thing('Kitchen ceiling', 'light', 'on', 'Kitchen', { brightness: '255' }), thing('Living room lamp', 'light', 'off', 'Living room'), thing('Hall lamp', 'light', 'on', 'Hall', { brightness: '90' }), thing('Bedside lamp', 'light', 'off', 'Bedroom'),
  thing('Front door', 'lock', 'locked', 'Hall'), thing('Garage door', 'cover', 'closed', 'Garage', { current_position: '0', device_class: 'garage' }), thing('Living room blinds', 'cover', 'closed', 'Living room', { current_position: '0', device_class: 'blind' }),
  temp('Living room temperature', '21.4', 'Living room'), temp('Outside temperature', '3.8', 'Garden'),
  thing('Bedroom heating', 'climate', 'heat', 'Bedroom', { current_temperature: '18.5', temperature: '19' }),
  thing('Bathroom window', 'binary_sensor', 'on', 'Bathroom', { device_class: 'window' }), thing('Kitchen window', 'binary_sensor', 'off', 'Kitchen', { device_class: 'window' }),
  thing('Kitchen speaker', 'media_player', 'playing', 'Kitchen', { volume_level: '0.4', media_title: 'Morning Songs' }), thing('Robot', 'vacuum', 'docked', 'Hall', { battery_level: '100' }), thing('Sam', 'person', 'home'),
  // a house has many plugs and meters that nobody asks about
  ...Array.from({ length: 45 }, (_, i) => thing(`Meter ${i + 1}`, 'sensor', String(100 + i * 7), ['Garage', 'Cellar', 'Attic'][i % 3], { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' })),
];
const yaml = (x) => [`- names: ${x.names}`, `  domain: ${x.domain}`, `  state: '${x.state}'`, ...(x.areas ? [`  areas: ${x.areas}`] : []), ...(Object.keys(x.attributes).length ? ['  attributes:', ...Object.entries(x.attributes).map(([k, v]) => `    ${k}: '${v}'`)] : [])].join('\n');
const same = (a, b) => a.toLowerCase() === String(b).toLowerCase(), refused = (o) => ({ isError: true, ...json(o) });
const FLOORS = { downstairs: ['Kitchen', 'Living room', 'Hall', 'Garage'], upstairs: ['Bedroom', 'Bathroom'] };
const did = (list, failed = []) => json({ speech: {}, response_type: failed.length ? 'partial_action_done' : 'action_done', data: { success: list.map((x) => ({ name: x.names, type: 'entity', id: `${x.domain}.${x.names.toLowerCase().replace(/ /g, '_')}` })), failed: failed.map((x) => ({ name: x.names, type: 'entity', id: `${x.domain}.x` })) } });

// the names before 2026.9: [name since then, name before]; the ones not here only lose what stands in front
const BEFORE = { todo__get_items: 'todo_get_items', calendar__get_events: 'calendar_get_events', assist_satellite__broadcast: 'HassBroadcast' };

export function home(id, older = false) {
  const n = (name) => (older ? BEFORE[name] ?? name.replace(/^.*?__/, '') : name), now = new Map();
  const at = { name: f.s('Name of a device or entity'), area: f.s('Name of an area'), floor: f.s('Name of a floor') }, kinds = { domain: f.l('Domain of devices/entities'), device_class: f.l('Device class of devices/entities') };
  const pick = ({ name, area, floor }) => ({ ...(name ? { name: at.name } : {}), ...(area ? { area: at.area } : {}), ...(floor ? { floor: at.floor } : {}) });
  const where = { name: 1, area: 1, floor: 1 }, room = { name: 1, area: 1 };
  const named = (name) => { now.set(n(name), name); return n(name); };
  const read = (name, ...rest) => looks(named(name), ...rest), change = (name, about, fields = {}, needed = []) => changes(named(name), about, fields, needed, true);
  const tools = [
    read('homeassistant__GetLiveContext', 'Provides real-time information about the CURRENT state, value, or mode of devices, sensors, entities, or areas. Use this tool for: 1. Answering questions about current conditions (e.g., "Is the light on?"). 2. As the first step in conditional actions.', { name: f.s('Name of the entity'), domain: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }], description: 'Domain, such as light, lock or sensor' }, area: f.s('Name of the area') }),
    read('llm__GetDateTime', 'Provides the current date and time.'),
    change('intent__HassTurnOn', "Turns on/opens/presses a device or entity. For locks, this performs a 'lock' action. Use for requests like 'turn on', 'activate', 'enable', or 'lock'.", { ...pick(where), ...kinds }),
    change('intent__HassTurnOff', "Turns off/closes a device or entity. For locks, this performs an 'unlock' action. Use for requests like 'turn off', 'deactivate', 'disable', or 'unlock'.", { ...pick(where), ...kinds }),
    change('intent__HassCancelAllTimers', 'Cancels all timers', pick({ area: 1 })),
    change('assist_satellite__broadcast', 'Broadcast a message through the home', { message: f.s('Message') }, ['message']),
    change('light__HassLightSet', 'Sets the brightness percentage or color of a light', { ...pick(where), domain: kinds.domain, brightness: f.i('Brightness percentage, 0 to 100', { minimum: 0, maximum: 100 }), color: f.s('Name of a color'), temperature: f.i('Color temperature in Kelvin') }),
    change('climate__HassClimateSetTemperature', 'Sets the target temperature of a climate device or entity', { temperature: f.n('Temperature'), ...pick(where) }, ['temperature']),
    change('intent__HassSetPosition', 'Sets the position of a device or entity', { ...pick(where), position: f.i('0 is closed, 100 is open', { minimum: 0, maximum: 100 }), ...kinds }, ['position']),
    change('intent__HassStopMoving', 'Stops a moving device or entity', { ...pick(where), ...kinds }),
    change('fan__HassFanSetSpeed', "Sets a fan's speed by percentage", { ...pick(where), percentage: f.i('0 to 100') }, ['percentage']),
    ...[['Pause', 'Pauses a media player'], ['Unpause', 'Resumes a media player'], ['Next', 'Skips a media player to the next item'], ['Previous', 'Replays the previous item for a media player']].map(([x, about]) => change(`media_player__HassMedia${x}`, about, pick(room))),
    change('media_player__HassSetVolume', 'Sets the volume percentage of a media player', { ...pick(room), volume_level: f.i('0 to 100') }, ['volume_level']),
    change('vacuum__HassVacuumStart', 'Starts a vacuum', pick(where)), change('vacuum__HassVacuumReturnToBase', 'Returns a vacuum to base', pick(room)),
    read('todo__get_items', 'Query a to-do list to find out what items are on it. Use this to answer questions like "What\'s on my task list?" or "Read my grocery list".', { todo_list: f.s('Name of the list', { enum: ['Shopping', 'House jobs'] }), status: f.s('Which items', { enum: ['needs_action', 'completed', 'all'] }) }, ['todo_list']),
    change('todo__HassListAddItem', 'Add item to a todo list', { item: f.s('Item'), name: f.s('Name of the list') }, ['item', 'name']), change('todo__HassListCompleteItem', 'Complete item on a todo list', { item: f.s('Item'), name: f.s('Name of the list') }, ['item', 'name']), change('todo__HassListRemoveItem', 'Remove item from a todo list', { item: f.s('Item'), name: f.s('Name of the list') }, ['item', 'name']),
    read('calendar__get_events', 'Get events from a calendar. When asked if something happens, search the whole week.', { calendar: f.s('Name of the calendar', { enum: ['Family'] }), range: f.s('Which days', { enum: ['today', 'week'] }) }, ['calendar', 'range']),
    change('script__movie_night', 'Dims the lights and closes the blinds for a film'),
  ];
  const live = (a) => {
    const domains = [].concat(a.domain ?? []);
    if (a.area && !all.some((x) => same(x.areas, a.area))) return refused({ error: `Area '${a.area}' does not exist` });
    const found = all.filter((x) => (!a.name || x.names.toLowerCase().includes(a.name.toLowerCase())) && (!a.area || same(x.areas, a.area)) && (!domains.length || domains.includes(x.domain)));
    if (!found.length) return refused({ error: a.name ? `No exposed entities matched name '${a.name}'` : 'No entities matched the provided filter' });
    return json({ result: `Live Context: An overview of the areas and the devices in this smart home:\n${found.map(yaml).join('\n')}\n` });
  };
  const ZH = { 客厅: 'Living room' };
  return {
    id, name: 'Home Assistant',
    assumed: `${older ? 'the older names of the tools for lists, calendars, broadcasts and scripts; ' : ''}that the tools that look say so (seen in version 2026.11, unknown for older ones); the words of the error for a device that does not exist; the fields of list items and events; descriptions other than on, off and live context; the field of broadcast`,
    tools,
    answer(tool, a) {
      const t = now.get(tool);
      if (t === 'homeassistant__GetLiveContext') return live(a);
      if (t === 'llm__GetDateTime') return json({ date: day(0), time: '09:00:00', timezone: 'CET', weekday: 'Tuesday' });
      if (t === 'todo__get_items') return json({ items: a.todo_list === 'Shopping' ? ['Oat milk', 'Bread', 'Light bulbs'].map((summary, i) => ({ uid: `5b0c-${i}`, summary, status: 'needs_action', due: null, description: null })) : [{ uid: '77', summary: 'Bleed the radiators', status: 'needs_action', due: day(4) }] });
      if (t === 'calendar__get_events') return json({ events: [{ start: moment(0, 18), end: moment(0, 19), summary: 'Dinner with Priya', description: null, location: 'Harbour Grill' }, ...(a.range === 'week' ? [{ start: day(2), end: day(3), all_day: true, summary: 'Bins are collected', location: null }] : [])] });
      if (/HassList|script|broadcast|Timers/.test(t)) return did([]);
      const area = ZH[a.area] ?? a.area, floor = FLOORS[String(a.floor ?? '').toLowerCase()], domains = [].concat(a.domain ?? []);
      const found = all.filter((x) => (!a.name || same(x.names, a.name)) && (!area || same(x.areas, area)) && (!a.floor || floor?.includes(x.areas)) && (!domains.length || domains.includes(x.domain)) && x.domain !== 'sensor');
      if (!found.length) return { isError: true, content: [{ type: 'text', text: `Error calling tool: <MatchFailedError result=MatchTargetsResult(is_match=False, no_match_reason=<MatchFailedReason.NAME: 1>, states=[]), constraints=MatchTargetsConstraints(name='${a.name}')>` }] };
      return a.floor && domains.includes('light') ? did(found.filter((x) => x.names !== 'Hall lamp'), found.filter((x) => x.names === 'Hall lamp')) : did(found);
    },
    asks: [
      { say: 'Which lights are on?', whole: true, as: 'which lights are on?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\ndomain: light`, shows: [/Kitchen ceiling.*'on'/, /Living room lamp.*'off'/], hides: [/Meter/] },
      { say: 'is the front door locked?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\nname: front door`, shows: [/Front door.*state: 'locked'/] },
      { say: 'unlock the front door', tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\nname: Front door\ndomain: lock`, shows: [/name: Front door/, /UNLOCK/], sends: { name: 'Front door', domain: ['lock'] } },
      { say: 'unlock the front door', tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\nname: Front door`, shows: [/name: Front door/, /UNLOCK/], sends: { name: 'Front door' }, about: 'the model does not say that it is a lock' },
      { say: 'lock the front door', tool: n('intent__HassTurnOn'), model: `${n('intent__HassTurnOn')}\nname: Front door`, shows: [/name: Front door/, /\block/i], hides: [/unlock/i], sends: { name: 'Front door' }, about: '"Turn on" is not what was said' },
      { say: 'turn off everything downstairs', tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\nfloor: Downstairs`, shows: [/floor: Downstairs/, /UNLOCK/], sends: { floor: 'Downstairs' } },
      { say: 'turn off the kitchen light', tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\narea: Kitchen\ndomain: light`, shows: [/area: Kitchen/], hides: [/unlock/i, /undone/], sends: { area: 'Kitchen', domain: ['light'] } },
      { say: 'turn off all the lights downstairs', tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\nfloor: Downstairs\ndomain: light`, shows: [/floor: Downstairs/], sends: { floor: 'Downstairs' }, done: /^(?!.*did not do that).*Hall lamp/, about: 'one lamp did not answer, the others are off' },
      { say: 'dim the living room lamp to 30 percent', tool: n('light__HassLightSet'), model: `${n('light__HassLightSet')}\nname: Living room lamp\nbrightness: 30`, shows: [/brightness: 30/], sends: { name: 'Living room lamp', brightness: 30 } },
      { say: 'set the heating in the bedroom to 20 degrees', tool: n('climate__HassClimateSetTemperature'), model: `${n('climate__HassClimateSetTemperature')}\narea: Bedroom\ntemperature: 20`, shows: [/temperature: 20/, /area: Bedroom/], sends: { temperature: 20, area: 'Bedroom' } },
      { say: 'open the living room blinds', tool: [n('intent__HassTurnOn'), n('intent__HassSetPosition')], model: `${n('intent__HassTurnOn')}\nname: Living room blinds`, shows: [/name: Living room blinds/], sends: { name: 'Living room blinds' } },
      { say: 'how warm is it in the living room?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\narea: Living room`, shows: [/21\.4/, /°C/] },
      { say: 'did I leave a window open?', tool: n('homeassistant__GetLiveContext'), model: n('homeassistant__GetLiveContext'), shows: [/Bathroom window.*state: 'on'.*window/], about: 'the whole house: 60 things' },
      { say: 'is anything still on in the kitchen?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\narea: Kitchen`, shows: [/Kitchen ceiling/, /playing/], hides: [/Hall lamp/] },
      { say: 'is the hall lamp on?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\nname: hall lamp`, shows: [/Hall lamp.*'on'/] },
      { say: 'turn it off', after: 14, whole: true, tool: n('intent__HassTurnOff'), model: n('intent__HassTurnOff'), shows: [/Hall lamp/], sends: { name: 'Hall lamp' }, about: 'things without a number: the name is all there is' },
      { say: 'what is on the shopping list?', tool: n('todo__get_items'), model: `${n('todo__get_items')}\ntodo_list: Shopping`, shows: [/Oat milk/, /Light bulbs/], hides: [/5b0c/] },
      { say: 'add milk to the shopping list', tool: n('todo__HassListAddItem'), model: `${n('todo__HassListAddItem')}\nitem: Milk\nname: Shopping`, shows: [/item: Milk/, /name: Shopping/], sends: { item: 'Milk', name: 'Shopping' } },
      { say: 'what is on the family calendar this week?', tool: n('calendar__get_events'), model: `${n('calendar__get_events')}\ncalendar: Family\nrange: week`, shows: [/Dinner with Priya.*today/, /Harbour Grill/, /Bins are collected/] },
      { say: 'pause the music in the kitchen', tool: n('media_player__HassMediaPause'), model: `${n('media_player__HassMediaPause')}\narea: Kitchen`, shows: [/area: Kitchen/], sends: { area: 'Kitchen' } },
      { say: 'start the vacuum', tool: n('vacuum__HassVacuumStart'), model: `${n('vacuum__HassVacuumStart')}\nname: Robot`, shows: [/name: Robot/], sends: { name: 'Robot' } },
      { say: '在Home Assistant里把客厅的灯关掉', whole: true, tool: n('intent__HassTurnOff'), model: `${n('intent__HassTurnOff')}\narea: 客厅\ndomain: light`, shows: [/area: 客厅/], sends: { area: '客厅', domain: ['light'] } },
      { say: 'turn on the coffee machine', tool: n('intent__HassTurnOn'), model: `${n('intent__HassTurnOn')}\nname: Coffee machine`, shows: [/name: Coffee machine/], sends: { name: 'Coffee machine' }, done: /^(?!.*[<>]).*could not/, about: 'there is none' },
      { say: 'who rang the doorbell this morning?', tool: n('homeassistant__GetLiveContext'), model: `${n('homeassistant__GetLiveContext')}\nname: doorbell`, shows: [/No exposed entities matched name 'doorbell'/], hides: [/[{}]/], sends: null, about: 'there is none' },
      { say: 'show me the camera at the front door', tool: n('homeassistant__GetLiveContext'), model: 'I cannot show pictures', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
    ],
  };
}
export default home('home');
