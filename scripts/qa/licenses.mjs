#!/usr/bin/env node
// scripts/qa/licenses.mjs (PB-13)
// Đọc `package.json` (`dependencies`) và `node_modules/<pkg>/package.json` để sinh
// `src/core/diagnostics/runtimeLicenses.json` (tên gói, phiên bản, giấy phép — 0 thư viện mới).

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { ROOT } from './_lib.mjs';

const pkgPath = path.join(ROOT, 'package.json');
const outPath = path.join(ROOT, 'src', 'core', 'diagnostics', 'runtimeLicenses.json');

const rootPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const deps = Object.keys(rootPkg.dependencies ?? {}).sort((a, b) => a.localeCompare(b));

const packages = [];
for (const name of deps) {
  const depPkgPath = path.join(ROOT, 'node_modules', ...name.split('/'), 'package.json');
  if (!fs.existsSync(depPkgPath)) {
    packages.push({
      name,
      version: String(rootPkg.dependencies[name] ?? 'unknown'),
      license: 'Unknown',
      homepage: '',
    });
    continue;
  }
  const depPkg = JSON.parse(fs.readFileSync(depPkgPath, 'utf8'));
  const license =
    typeof depPkg.license === 'string'
      ? depPkg.license
      : typeof depPkg.license?.type === 'string'
        ? depPkg.license.type
        : 'Unknown';
  const homepage =
    typeof depPkg.homepage === 'string'
      ? depPkg.homepage
      : typeof depPkg.repository === 'string'
        ? depPkg.repository
        : typeof depPkg.repository?.url === 'string'
          ? depPkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
          : '';
  packages.push({
    name,
    version: String(depPkg.version ?? rootPkg.dependencies[name] ?? 'unknown'),
    license,
    homepage,
  });
}

const payload = {
  count: packages.length,
  packages,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(`Đã sinh ${path.relative(ROOT, outPath)} (${packages.length} gói runtime).`);
