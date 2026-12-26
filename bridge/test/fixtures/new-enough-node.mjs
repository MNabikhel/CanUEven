// GitHub's real program for Copilot wants a newer Node.js than CanUEven itself does. Its stand-in (copilot-part.mjs) runs on every one, so on
// an older Node.js the checks of Copilot count it as new enough. SAY_NODE names another version: what is said on a computer that has that one.
const say = process.env.SAY_NODE || '22.12.0', number = (v) => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0);
if (process.env.SAY_NODE || number(process.versions.node) < number(say)) Object.defineProperty(process, 'versions', { value: Object.freeze({ ...process.versions, node: say }) });
