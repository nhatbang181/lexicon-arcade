import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * KIEM-THU §2.2 mục 8 (D2): axe-core ở 2 theme cho Hôm nay, Hub, Cài đặt, V1, R1, R2, R3, W1, S1, N1.
 * Ngưỡng ĐẠT (STRICT mặc định từ Đợt PB / Cổng G4): 0 vi phạm mức serious/critical trên cả desktop & mobile.
 */

const ROUTES = [
  { name: 'today', hash: '#/' },
  { name: 'hub', hash: '#/hub' },
  { name: 'settings', hash: '#/settings' },
  { name: 'play-v1', hash: '#/play/v1' },
  { name: 'play-r1', hash: '#/play/r1' },
  { name: 'play-r2', hash: '#/play/r2' },
  { name: 'play-r3', hash: '#/play/r3' },
  { name: 'play-w1', hash: '#/play/w1' },
  { name: 'play-s1', hash: '#/play/s1' },
  { name: 'play-n1', hash: '#/play/n1' },
] as const;
const THEMES = ['dark', 'light'] as const;

async function setTheme(page: Page, theme: string): Promise<void> {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  await page.waitForTimeout(150);
}

for (const route of ROUTES) {
  for (const theme of THEMES) {
    test(`0 vi phạm axe (serious/critical) · ${route.name} · ${theme}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`/${route.hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      await setTheme(page, theme);

      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const serious = result.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      const counts: Record<string, number> = {};
      for (const v of serious) counts[v.id] = v.nodes.length;
      test.info().annotations.push({ type: 'axe', description: JSON.stringify(counts) });

      expect(
        Object.entries(counts).map(([id, n]) => `${id}: ${n} node (cho phép 0)`),
        `Vi phạm axe serious/critical ở ${route.name}/${theme}`,
      ).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
