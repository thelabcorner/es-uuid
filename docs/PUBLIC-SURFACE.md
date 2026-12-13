# ESUUID

ESUUID implements UUID generation, parsing, validation and conversion for Adobe ExtendScript (ES3).

## Purpose

Provides UUID versions 1, 3, 4, 5, 6 and 7. Supports string and byte-array forms, output buffers with optional offsets, stateful generators for monotonic behavior, and conversion between v1 and v6.

The ExtendScript facade (`ESUUID.min.jsx` or the self-contained `ESUUID.bundle.min.jsx`) automatically uses ESRAND when `$.global.ESRAND.bytes` is available and falls back to a warned `Math.random()` implementation otherwise. The ESM module (`esuuid-core.esm.mjs`) is intended for Node tooling and requires an explicit RNG.

## Non-goals

- Cryptographic security (`capabilities().cryptographic` is always `false`).
- Generation of v2 or v8 UUIDs (v8 is recognized only by `validate` and `version`).
- Quality checking of caller-supplied entropy.
- Behavioral identity with the `uuid` npm package (e.g. `stringify` re-validates the output).

## Version

0.2.0

## License

GPL-3.0-or-later

## Installation

**ExtendScript (recommended)**

```jsx
// Self-contained bundle (includes ESRAND, no preload required)
$.evalFile(new File("/path/to/ESUUID.bundle.min.jsx"));

const id = ESUUID.v4();
```

**Standalone facade**

Load ESRAND first if you want the preferred backend:

```jsx
$.evalFile(new File("/path/to/ESRAND.vendor.js"));
$.evalFile(new File("/path/to/ESUUID.min.jsx"));
```

**Node / tooling**

```js
import { v4, create } from 'esuuid-core.esm.mjs';
```

Run `npm run build` to regenerate artifacts from source.

## API

### Core functions (available on both ESM and facade)

- `v1(options?, buffer?, offset?)`
- `v4(options?, buffer?, offset?)`
- `v6(options?, buffer?, offset?)`
- `v7(options?, buffer?, offset?)`
- `v3(name, namespace, buffer?, offset?)`
- `v5(name, namespace, buffer?, offset?)`
- `parse(uuidString)` → `number[]`
- `stringify(bytes, offset?)` → `string`
- `validate(uuidString)` → `boolean`
- `version(uuidString)` → `number`
- `v1ToV6(v1String)` → `string`
- `v6ToV1(v6String)` → `string`

### Stateful generator

```js
const gen = ESUUID.create({ rng: () => byteArrayOf16 });
const id = gen.v7();
```

`create()` returns an object with the same generation methods. Use it for monotonic v7 sequencing or custom `now`/`rng`.

### Options

- `random` / `rng`: 16-byte source (preferred).
- `rand`: object with `.bytes(n)` method (used by facade for ESRAND).
- `msecs`, `nsecs`, `clockseq`, `node`, `seq`: explicit values for v1/v6/v7.

The facade automatically supplies ESRAND (or the fallback) when no RNG is provided. The core ESM build throws if no RNG is injected.

### Constants

`ESUUID.NIL`, `ESUUID.MAX`, `ESUUID.DNS`, `ESUUID.URL`, `ESUUID.OID`, `ESUUID.X500`.

On the facade these are also attached to `v3` and `v5`.

### Capabilities

```js
const caps = ESUUID.capabilities();
// { standard: "RFC 9562", engine: "ExtendScript ES3", entropy: "ESRAND" or "Math.random-fallback", cryptographic: false }
```

## Commands

```bash
npm run build
npm test
npm run differential
npm run fuzz
npm run benchmark
npm run live-verify
npm run composition-live
npm run evidence:check
npm run release:gate
npm run verify
```

`npm run build:node` builds only the ESM module. All commands are defined in `package.json`.

## CLI flags (tooling scripts)

- `esuuid-build.mjs`: `--node-only`
- `minify-jsx.py`: `--in`, `--config`, `--out`, `--skip-includes`, `--check-only`
- Live harnesses (`live-verify.mjs`, `run-live-bench.mjs`): `--pipe`, `--target`, `--rounds`, `--lanes`, `--launch`, `--no-launch`, `--lease-wait-ms`

Environment variables include `ESUUID_ESRAND_VENDOR`, `ESUUID_ESTIMER_VENDOR`, `ESUUID_USE_WORKSPACE_ESTC`.

## Errors

Exact messages from `src/core.ts`:

- `TypeError: Invalid UUID`
- `TypeError: ... must contain byte values 0..255`
- `TypeError: ... must contain at least N bytes`
- `TypeError: UUID namespace must be exactly 16 bytes`
- `TypeError: UUID node must be exactly 6 bytes`
- `TypeError: Invalid UUID byte array`
- `TypeError: Stringified UUID is invalid`
- `RangeError: UUID output offset must be a non-negative integer`
- `RangeError: UUID byte range N:M is out of buffer bounds`
- `RangeError: UUID clockseq must be an integer from 0 to 0x3fff`
- `RangeError: UUID msecs must be an integer`
- `RangeError: UUID nsecs must be a non-negative integer`
- `RangeError: UUID v1/v6 timestamp is out of range`
- `RangeError: UUID v1/v6 timestamp exceeds 60 bits`
- `RangeError: UUIDv7 seq must be an unsigned 32-bit integer`
- `RangeError: UUIDv7 msecs must fit the unsigned 48-bit timestamp`
- `URIError: Malformed UTF-16 string`
- `Error: ESUUID core requires an injected 16-byte RNG; the ExtendScript facade supplies ESRAND or its warned Math.random() fallback`

The facade also prints a one-time warning on first `Math.random` fallback.

## Limits

- UUID strings must be exactly 36 characters with hyphens at indices 8, 13, 18, 23.
- All byte arrays must contain integers in range 0–255.
- Output `offset` must be a non-negative integer with `offset + 16 <= buffer.length`.
- v7 `msecs`: 0 to 281474976710655 (48-bit).
- v7 `seq`: 0 to 4294967295 (32-bit unsigned).
- v1/v6 `clockseq`: 0 to 0x3fff (14 bits).
- Node identifier must be exactly 6 bytes.
- Namespace must be exactly 16 bytes (or a valid UUID string).
- v1 sub-millisecond counter resets node after 9999.

## Prototypes

Prototype scripts are not part of the public API, are excluded from releases, and should not be used in production code.
