#!/usr/bin/env node
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

var ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
var TMP = join(
  ROOT,
  'tests',
  '.tmp',
  'pack-smoke-' + process.pid + '-' + Date.now().toString(36)
);
var TAR = process.env.ESUUID_TAR || 'tar';
var npmCliCandidates = [
  process.env.npm_execpath || '',
  join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
];
var NPM_CLI = null;
for (var ni = 0; ni < npmCliCandidates.length; ni++) {
  if (
    npmCliCandidates[ni] &&
    /\.(?:c|m)?js$/i.test(npmCliCandidates[ni]) &&
    existsSync(npmCliCandidates[ni])
  ) {
    NPM_CLI = npmCliCandidates[ni];
    break;
  }
}
if (!NPM_CLI) {
  throw new Error(
    'Could not resolve npm-cli.js; run through npm or provide a standard Node/npm installation'
  );
}

function run(command, args, options) {
  execFileSync(command, args, {
    cwd: options && options.cwd ? options.cwd : ROOT,
    stdio: options && options.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
    timeout: options && options.timeoutMs ? options.timeoutMs : 300000
  });
}

function capture(command, args, cwd) {
  return execFileSync(command, args, {
    cwd: cwd || ROOT,
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
    timeout: 300000
  });
}

function runNpm(args, options) {
  run(process.execPath, [NPM_CLI].concat(args), options);
}

function captureNpm(args, cwd) {
  return capture(process.execPath, [NPM_CLI].concat(args), cwd);
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

runNpm(['run', 'build'], { cwd: ROOT, timeoutMs: 300000 });
var packInfo = JSON.parse(
  captureNpm(['pack', '--ignore-scripts', '--pack-destination', TMP, '--json'], ROOT)
);
if (!Array.isArray(packInfo) || packInfo.length !== 1 || !packInfo[0].filename) {
  throw new Error('npm pack returned an unexpected payload');
}

var tgz = join(TMP, packInfo[0].filename);
if (!existsSync(tgz)) throw new Error('npm pack did not create ' + tgz);
var tgzBytes = statSync(tgz).size;

run(TAR, ['-xzf', tgz, '-C', TMP]);
var packedRoot = join(TMP, 'package');
if (!existsSync(join(packedRoot, 'package.json'))) {
  throw new Error('packed package did not extract to the expected package/ directory');
}

runNpm(['install', '--ignore-scripts'], { cwd: packedRoot, timeoutMs: 300000 });

// The package ships its COM Tool V2 live-control helper. Import it from the
// extracted tarball after installing only declared dependencies so a hidden
// sibling-workspace ESTC dependency cannot pass unnoticed.
run(process.execPath, [
  '--input-type=module',
  '-e',
  [
    "const m = await import('./tooling/comtool.mjs');",
    "if (typeof m.parseCommonOptions !== 'function' || typeof m.runFile !== 'function')",
    "  throw new Error('packed COMTool helper exports are incomplete');"
  ].join('\n')
], { cwd: packedRoot, timeoutMs: 300000 });

// ESPACK is intentionally a workspace/build-time composer, not an ESUUID
// package-install or runtime dependency. A published tarball therefore ships
// already-composed v2 artifacts rather than trying to rebuild them from sibling
// repositories that consumers do not have. Verify the portable package surface
// in isolation, then validate and byte-compare the shipped composition below.
runNpm(['run', 'verify:portable'], { cwd: packedRoot, timeoutMs: 300000 });

var artifactPaths = [
  'dist/ESUUID.jsx',
  'dist/ESUUID.min.jsx',
  'dist/ESUUID.facade.jsx',
  'dist/ESUUID.bundle.jsx',
  'dist/ESUUID.bundle.min.jsx',
  'dist/ESUUID.manifest.json',
  'dist/vendor-esuuid.js',
  'dist/vendor-esuuid.min.js',
  'dist/esuuid-core.esm.mjs'
];

var artifacts = [];
for (var i = 0; i < artifactPaths.length; i++) {
  var rel = artifactPaths[i];
  var sourcePath = join(ROOT, rel);
  var packedPath = join(packedRoot, rel);
  var sourceHash = sha256(sourcePath);
  var packedHash = sha256(packedPath);
  if (sourceHash !== packedHash) {
    throw new Error(
      'packed artifact is not byte-identical for ' + rel +
      ': source=' + sourceHash + ' packed=' + packedHash
    );
  }
  artifacts.push({
    file: rel,
    bytes: statSync(sourcePath).size,
    sha256: sourceHash
  });
}

// Validate the packed manifest-v2 closure and its embedded source provenance
// without requiring the composer implementation itself in the consumer package.
var packedManifest = JSON.parse(
  readFileSync(join(packedRoot, 'dist', 'ESUUID.manifest.json'), 'utf8')
);
if (packedManifest.format !== 'espack-manifest' || packedManifest.version !== 2) {
  throw new Error('packed ESUUID manifest is not ESPACK manifest v2');
}
if (
  !packedManifest.composer ||
  packedManifest.composer.name !== 'espack' ||
  packedManifest.composer.version !== JSON.parse(readFileSync(join(process.env.ESPACK_ROOT || join(ROOT, '..', 'espack'), 'package.json'), 'utf8')).version
) {
  throw new Error('packed ESUUID manifest does not match the selected ESPACK composer');
}
var packedLibraries = Array.isArray(packedManifest.libraries) ? packedManifest.libraries : [];
var packedLibraryIds = packedLibraries.map(function (lib) { return lib.id; }).join(',');
if (packedLibraryIds !== 'esrand,esuuid') {
  throw new Error('packed ESUUID library closure/order mismatch: ' + packedLibraryIds);
}
for (var li = 0; li < packedLibraries.length; li++) {
  var lib = packedLibraries[li];
  if (!lib.artifact || lib.artifact.encoding !== 'utf8-base64') {
    throw new Error('packed library ' + lib.id + ' missing utf8-base64 artifact');
  }
  var bytes = Buffer.from(lib.artifact.b64, 'base64');
  var digest = createHash('sha256').update(bytes).digest('hex');
  if (bytes.length !== Number(lib.artifact.len) || digest !== lib.artifact.sha256) {
    throw new Error('packed library provenance mismatch for ' + lib.id);
  }
}

var evidence = {
  schemaVersion: 1,
  kind: 'esuuid-pack-reproducibility',
  capturedAt: new Date().toISOString(),
  node: process.version,
  package: {
    filename: packInfo[0].filename,
    bytes: tgzBytes,
    npmShasum: packInfo[0].shasum || null,
    npmIntegrity: packInfo[0].integrity || null,
    entryCount: packInfo[0].entryCount || null
  },
  install: 'npm install --ignore-scripts in clean extracted tarball',
  toolingImport: 'tooling/comtool.mjs imports COMTool integration from the declared pinned ESTC dependency',
  verification: 'npm run verify:portable; validate shipped ESPACK v2 manifest/provenance',
  byteIdentical: true,
  artifacts: artifacts
};

var evidenceDir = join(ROOT, 'evidence');
mkdirSync(evidenceDir, { recursive: true });
writeFileSync(
  join(evidenceDir, 'latest-pack-reproducibility.json'),
  JSON.stringify(evidence, null, 2) + '\n'
);

// Prove that writing the pack evidence itself cannot perturb the package
// payload. This specifically guards against accidentally adding
// latest-pack-reproducibility.json to package.json#files and creating a
// self-referential tarball hash.
var repackInfo = JSON.parse(
  captureNpm(['pack', '--ignore-scripts', '--pack-destination', TMP, '--json'], ROOT)
);
if (!Array.isArray(repackInfo) || repackInfo.length !== 1) {
  throw new Error('second npm pack returned an unexpected payload');
}
if (
  repackInfo[0].shasum !== packInfo[0].shasum ||
  repackInfo[0].integrity !== packInfo[0].integrity
) {
  throw new Error(
    'npm tarball is not stable after writing pack evidence; ' +
    'exclude generated pack evidence from the package payload'
  );
}
rmSync(TMP, { recursive: true, force: true });

console.log(
  '[pack:smoke] PASS: clean tarball install + shipped live-tooling import + portable verify + ' +
  'manifest-v2 provenance + ' + artifacts.length + '/' + artifacts.length +
  ' byte-identical shipped artifacts + stable second pack'
);
