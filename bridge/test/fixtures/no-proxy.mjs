// Imported by the checks that stand in for the network: the proxy set on the computer that runs them is not theirs. Without this a
// check that stands in for the network would go out through it (proxy.mjs). Checks of the proxy set their own.
for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'NODE_USE_ENV_PROXY']) { delete process.env[name]; delete process.env[name.toLowerCase()]; }
