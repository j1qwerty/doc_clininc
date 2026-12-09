# Doc Clinic POC

A small cloneable local-first test version for two users: a doctor and an assistant. **Synthetic data only. Not approved for clinical use.**

## Quick start (Windows)

Install Git and Node.js 22.16+ (a supported 22 or 24 LTS release). Then:

```powershell
git clone https://github.com/j1qwerty/doc_clininc.git
cd doc_clininc
npm start
```

Open http://127.0.0.1:8080. The terminal prints different temporary access codes for doctor and assistant. Use separate browser profiles or an incognito window. No npm install, database server, .NET or virtual machine is needed. Data stays under the ignored local data directory.

## Included

- Typo-tolerant demo medicine search and keyboard selection.
- Doctor prescription creation, amendments and immutable revision event history.
- Assistant packing queue and persistent UPDATED highlight for amended records.
- Read-only assistant application preview, including visible cards and expanded details.
- Doctor-granted permission to add catalogue entries.
- SQLite persistence and stale revision protection.

Run `npm test` to check the API. Read [local testing and VM setup](docs/LOCAL_TEST.md) for phone, monitor and Lubuntu instructions.

## Scope

This is a smaller first remote build, not an import of the earlier offline Stage 1/2 Git bundle. It does not yet include all features of that bundle. Workstation detection, VM automation, secure pairing, production security and clinical acceptance remain outstanding. The repository is public: never commit patient data or secrets.
