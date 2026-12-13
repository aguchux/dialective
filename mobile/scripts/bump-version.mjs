#!/usr/bin/env node
// Bumps the app's user-facing version (expo.version in app.json, shown in both
// stores as "1.2.3") and keeps package.json and package-lock.json in step.
//
// Store build numbers (Android versionCode, iOS buildNumber) are NOT handled
// here: eas.json sets appVersionSource "remote", so EAS keeps them and the
// production profile auto-increments them on every build.
//
//   node scripts/bump-version.mjs patch|minor|major|<x.y.z> [--dry-run]
//   npm run version:patch            (or version:minor, version:major)
//   npm run version:set -- 1.4.0

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

export function nextVersion(current, bump) {
  const m = SEMVER.exec(current);
  if (!m) throw new Error(`Current version "${current}" is not x.y.z`);
  const [major, minor, patch] = m.slice(1).map(Number);
  switch (bump) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    default: {
      const t = SEMVER.exec(bump ?? '');
      if (!t) throw new Error(`Expected patch, minor, major or x.y.z, got "${bump ?? ''}"`);
      const cmp = t.slice(1).map(Number);
      const cur = [major, minor, patch];
      const i = cmp.findIndex((n, k) => n !== cur[k]);
      if (i === -1 || cmp[i] < cur[i]) {
        throw new Error(`New version ${bump} must be higher than ${current}`);
      }
      return bump;
    }
  }
}

function readJson(file) {
  return JSON.parse(readFileSync(join(root, file), 'utf8'));
}

function writeJson(file, data) {
  writeFileSync(join(root, file), `${JSON.stringify(data, null, 2)}\n`);
}

function main(argv) {
  const dryRun = argv.includes('--dry-run');
  const bump = argv.find((a) => !a.startsWith('--'));

  const app = readJson('app.json');
  const current = app.expo.version;
  const next = nextVersion(current, bump);

  const pkg = readJson('package.json');
  const lock = readJson('package-lock.json');

  console.log(`${current} -> ${next}${dryRun ? ' (dry run, nothing written)' : ''}`);
  if (dryRun) return;

  app.expo.version = next;
  pkg.version = next;
  lock.version = next;
  if (lock.packages?.['']) lock.packages[''].version = next;

  writeJson('app.json', app);
  writeJson('package.json', pkg);
  writeJson('package-lock.json', lock);
  console.log('Updated app.json, package.json and package-lock.json.');
  console.log(`Next: commit "Mobile: version ${next}", then run the production EAS build.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
