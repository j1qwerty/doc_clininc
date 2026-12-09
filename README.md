# Doc Clinic POC

First cloneable, dependency-free test build, independent of the earlier offline Stage 1/2 bundle. Synthetic data only; not approved for clinical use.

## Install and run

Install Git and Node.js 22.16+ (22 LTS or 24 LTS). Clone this repo, open its folder and run `npm start`. Open http://127.0.0.1:8080. The terminal displays two distinct temporary access codes. Use separate browser profiles or an incognito window for Doctor and Assistant. No npm install, database service, .NET or VM is needed for this first test. The SQLite database is stored under `data/`, excluded from Git.

The first backend commit is followed by the web UI and test instructions. See `docs/LOCAL_TEST.md` when available.
