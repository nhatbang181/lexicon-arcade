#!/usr/bin/env node
// INV-SK-07: kiểm Calm Zone ([data-ui="passage"], .reading-prose, ô viết, examLock).
// - Chế độ tĩnh (mặc định khi không có BASE_URL/--url): kiểm luật CSS không gắn animation vô hạn lên vùng đọc.
// - Chế độ trực tiếp (--url hoặc BASE_URL): mở Chromium kiểm getAnimations() trong vùng đọc = 0 & canvas không chồng chữ.
// Dùng: node scripts/qa/calm-zone.mjs [--url http://127.0.0.1:4460] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments } from './_lib.mjs';

const args = parseArgs();
const targetUrl = args.url || process.env.BASE_URL || '';

function runStaticChecks() {
  const violations = [];
  const cssFiles = walk(
    'src',
    (rel) => rel.endsWith('.css') && (rel.startsWith('src/skins/') || rel.startsWith('src/design/')),
  );

  for (const rel of cssFiles) {
    const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    for (const m of src.matchAll(/([^{}]*(?:\[data-ui="passage"\]|\.reading-prose)[^{}]*)\{([^}]*)\}/g)) {
      const selector = m[1].trim();
      const body = m[2];
      if (/animation\s*:[^;]*infinite/i.test(body)) {
        violations.push({ file: rel, selector, detail: 'Cấm animation infinite trong vùng đọc (INV-SK-07)' });
      }
      if (/transform\s*:\s*(?!none\b)/i.test(body)) {
        violations.push({ file: rel, selector, detail: 'Cấm transform tĩnh (tilt/skew) trên vùng đọc (INV-SK-07)' });
      }
    }
  }

  return violations;
}

async function runLiveChecks(baseUrl) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  const violations = [];
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const url = `${baseUrl.replace(/\/$/, '')}/#/play/r1`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    const report = await page.evaluate(() => {
      const zone = document.querySelector('[data-ui="passage"], .reading-prose');
      if (!zone) return { found: false, infiniteAnims: 0, overlappingCanvases: 0 };
      const zoneRect = zone.getBoundingClientRect();
      const nodes = [zone, ...zone.querySelectorAll('*')];
      let infiniteAnims = 0;
      for (const el of nodes) {
        for (const anim of el.getAnimations()) {
          const timing = anim.effect?.getTiming?.();
          if (timing && timing.iterations === Infinity && anim.playState === 'running') {
            infiniteAnims += 1;
          }
        }
      }
      let overlappingCanvases = 0;
      for (const cv of document.querySelectorAll('canvas[data-fx-canvas], canvas[data-testid="ambient-canvas"]')) {
        const cs = getComputedStyle(cv);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
        const r = cv.getBoundingClientRect();
        const overlaps =
          r.width > 0 && r.height > 0 &&
          r.left < zoneRect.right && r.right > zoneRect.left &&
          r.top < zoneRect.bottom && r.bottom > zoneRect.top;
        if (overlaps && Number(cs.zIndex || 0) >= 0) overlappingCanvases += 1;
      }
      return { found: true, infiniteAnims, overlappingCanvases };
    });

    if (report.found && report.infiniteAnims > 0) {
      violations.push({ file: url, selector: '[data-ui="passage"]', detail: `Có ${report.infiniteAnims} animation vô hạn trong vùng đọc` });
    }
    if (report.found && report.overlappingCanvases > 0) {
      violations.push({ file: url, selector: 'canvas', detail: `Có ${report.overlappingCanvases} canvas hạt đè lên vùng đọc` });
    }
  } finally {
    await browser.close();
  }
  return violations;
}

const staticViolations = runStaticChecks();
const liveViolations = targetUrl ? await runLiveChecks(targetUrl) : [];
const all = [...staticViolations, ...liveViolations];

if (args.json) {
  console.log(JSON.stringify({ ok: all.length === 0, mode: targetUrl ? 'static+live' : 'static', violations: all }, null, 2));
} else {
  for (const v of all) console.log(`✖ ${v.file} (${v.selector}): ${v.detail}`);
  console.log(`\nCalm Zone QA (${targetUrl ? 'tĩnh + trình duyệt' : 'tĩnh'}): ${all.length} vi phạm`);
}
process.exit(all.length > 0 ? 1 : 0);
