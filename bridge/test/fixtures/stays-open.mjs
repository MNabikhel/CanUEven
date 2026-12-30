// The pretend services of the checks (an AI, a calendar, a download page) keep a quiet connection open.
// Node.js closes it after 5 seconds. A bridge that a busy computer held up just then would ask on a connection that has just
// been closed, and the check would fail although nothing is wrong. A check that wants it closed sets keepAliveTimeout itself.
import http from 'node:http';
const make = http.createServer;
http.createServer = (...how) => Object.assign(make(...how), { keepAliveTimeout: 120000 });
