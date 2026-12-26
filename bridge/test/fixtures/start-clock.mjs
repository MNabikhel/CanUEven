// Preloaded into a bridge under test: its clock starts at the time of day (UTC) in TEST_CLOCK_START, such as 12:10, and
// runs on from there. For a check that looks for a certain time in what is sent or written: the present time cannot be it.
const Real = Date, now = Real.now.bind(Real), started = now(), [hour, minute] = process.env.TEST_CLOCK_START.split(':').map(Number);
const ahead = new Real(started).setUTCHours(hour, minute, 0, 0) - started, read = () => now() + ahead;
globalThis.Date = new Proxy(Real, {
  construct: (of, given, by) => Reflect.construct(of, given.length ? given : [read()], by === globalThis.Date ? of : by),
  apply: () => new Real(read()).toString(),
  get: (of, name) => (name === 'now' ? read : Reflect.get(of, name)),
});
// a date written without saying which is the present one, and does not come through Date
const its = Intl.DateTimeFormat.prototype, format = Object.getOwnPropertyDescriptor(its, 'format').get, parts = its.formatToParts;
Object.defineProperty(its, 'format', { configurable: true, get() { const write = format.call(this); return (at) => write(at === undefined ? read() : at); } });
its.formatToParts = function (at) { return parts.call(this, at === undefined ? read() : at); };
