# ESUUID measured facts

Measured facts for ESUUID 0.2.1. Values in this file are evidence records, not portability promises.

## Portable verification

Current portable gate:

| Check | Result |
|---|---:|
| Unit/RFC checks | 55 passed |
| Differential parity vs `uuid@14.0.2` | 3,225 passed |
| Deterministic/property fuzz invariants | 75,000 passed |
| TypeScript | pass |

Commands:

```bash
npm run verify:portable
```

## ExtendScript build

Current generated artifact sizes:

| Artifact | Bytes |
|---|---:|
| `dist/ESUUID.jsx` | 18,746 |
| `dist/ESUUID.min.jsx` | 14,595 |
| `dist/vendor-esuuid.js` | 18,746 |
| `dist/vendor-esuuid.min.js` | 14,595 |
| `dist/esuuid-core.esm.mjs` | 20,459 |

All four ExtendScript artifacts pass ESTC conservative parser checks and the build's descriptor-module-helper guard.

## Packed-source reproducibility

Evidence: `evidence/latest-pack-reproducibility.json`

The release smoke packs ESUUID, extracts the tarball into a fresh ignored directory, installs only the dependencies declared by that packed package, runs the portable package gate there, validates the shipped ESPACK manifest-v2 closure/provenance, and byte-compares every shipped composition artifact to the source tree.

- Clean packed-package install: pass
- Packed portable verification: pass
- Packed manifest-v2 provenance validation: pass
- Byte-identical shipped artifacts: **9/9**
- Pinned differential oracle: `uuid@14.0.2`
- Pinned TypeScript: 5.9.3
- Pinned esbuild: 0.28.2
- ESTC: Git commit pinned in `package.json`

## Live Illustrator verification

Evidence: `evidence/latest-live-verify.json`

- Adobe Illustrator: 31.0.1
- ExtendScript: 4.5.6
- Transport: COM Tool V2 `script.runFile`
- Live checks: 54/54
- Probe SHA-256: `7556fc8fc970edae81f0599cc03f466ed395cc48f336d21823600b597651062b`
- Latest captured result: `ESUUID_LIVE_PASS|54|Illustrator=31.0.1|ExtendScript=4.5.6`

The live probe covers RFC vectors, readable/minified fresh loads, ESRAND-backed defaults, the warned one-time `Math.random()` fallback when ESRAND is absent, automatic upgrade from the fallback facade when ESRAND becomes available, explicit RNG/RAND overrides, offset guards, v1/v6 conversion guards, v1 node multicast behavior, v7 sequence bounds, and same-version reload preservation.

## Live performance

Evidence: `evidence/latest-live-benchmark.json`

Environment and protocol:

- Adobe Illustrator 31.0.1
- ExtendScript 4.5.6
- Windows
- COM Tool V2 `script.runFile`
- ESTIMER vendor engine timing lane
- 3 rounds per lane
- 5 warmups + 9 measured samples per lane/round
- batch-normalized per-operation medians
- 0 rejected samples in the latest evidence

| Lane | Median us/op | p95 us/op | Median ops/s |
|---|---:|---:|---:|
| v4 + ESRAND | 54.888 | 71.232 | 18,219 |
| v4 + Math.random fallback | 56.348 | 94.336 | 17,747 |
| v4 explicit bytes | 43.286 | 53.834 | 23,102 |
| v7 + ESRAND | 62.644 | 84.676 | 15,963 |
| v7 + Math.random fallback | 75.868 | 89.752 | 13,181 |
| v7 explicit bytes/time/sequence | 54.948 | 78.248 | 18,199 |
| parse | 162.620 | 178.524 | 6,149 |
| stringify | 103.984 | 130.806 | 9,617 |
| v5 | 1,049.020 | 1,272.140 | 953 |

The `Math.random` lanes are steady-state measurements; the one-time warning is
emitted during warmup and is not part of the measured medians. These values are
specific to the named host/version and benchmark protocol.

## Node development microbenchmark

A separate Node 22.23.2 development benchmark uses a 2,000-operation warmup and a single timed loop per invocation. Across three consecutive invocations on the development workstation, median throughput was:

| Lane | Median ops/s |
|---|---:|
| v4 explicit | 2,888,304 |
| v7 explicit | 3,124,131 |
| parse | 4,226,114 |
| stringify | 1,498,767 |
| v5 | 498,519 |

These Node figures are development throughput only. They are not presented as ExtendScript performance.

## ESPACK 0.5.1 qualification

This packaging update retains the same UUID algorithms and ESRAND 0.2.0 dependency. Both composed variants passed live activation and deduplication. Timing uses the exact historically certified ESTIMER vendor (SHA-256 b723241b512770774367905cdd3d19f0e6287b6cc86bafe2b93038bcfd902aa1), not the older incompatible public v1.0.0 asset. These new host measurements are not a controlled comparison against 0.2.0.
