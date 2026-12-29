# Regression checks

The clinical regression suites run through `tests/http-adapter.mjs`, which starts the JSON-lines worker as a child process and provides a temporary loopback HTTP adapter for the existing tests. Production `server.mjs` does not open an HTTP listener.

Luna Low should run `npm test` for regression checks. The deployment, pairing and workstation suites were removed because those features are outside the Windows desktop product.