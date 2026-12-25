// Lets `node --test` load the .ts test files. Type checking is left to `npm run typecheck`, which keeps tests fast.
process.env.TS_NODE_TRANSPILE_ONLY = 'true';
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({ module: 'commonjs', rootDir: undefined });
require('ts-node/register');
