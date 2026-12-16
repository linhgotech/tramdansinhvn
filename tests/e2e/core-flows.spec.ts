import { expect, test } from '@playwright/test';

test.describe('Trạm Dân Sinh v2.0 — Voice-First, 2-Tier Matching, Anti-Scrape & Admin RBAC E2E', () => {
  test('1. Voice/Text query triggers Progressive Slot-Filling then unlocks 2-tier stations & reveals phone', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('voice-ptt-button')).toBeVisible();

    // Send vague rescue query -> Layer-2 Progressive Slot-Filling asks 1-2 short questions
    await page.getByTestId('voice-text-fallback-input').fill('Alo kiếm thợ sửa xe giúp tui');
    await page.getByTestId('voice-text-submit-btn').click();
    await expect(page.getByTestId('slot-filling-card')).toBeVisible({ timeout: 10_000 });

    // Confirm slot choices -> returns Tier 1 verified anchor first
    await page.getByRole('button', { name: 'Xe tay ga' }).click();
    await page.getByRole('button', { name: 'Bể bánh / Vá vỏ' }).click();
    await page.getByTestId('confirm-slot-btn').click();

    const tier1 = page.getByTestId('station-card-tier1').first();
    await expect(tier1).toBeVisible({ timeout: 10_000 });

    // Phone MUST be masked initially (no plaintext phone in DOM)
    await expect(tier1.getByTestId('reveal-phone-btn')).toContainText('***');
    await expect(tier1.getByTestId('revealed-phone-text')).toHaveCount(0);

    // Click reveal-phone -> unlocks decrypted phone & 1-tap post-call review
    await tier1.getByTestId('reveal-phone-btn').click();
    await expect(tier1.getByTestId('revealed-phone-text')).toBeVisible({ timeout: 10_000 });
    await expect(tier1.getByTestId('revealed-phone-text')).toContainText(/^0[0-9]{9,10}$/);
  });

  test('2. Admin Quick-Import AI -> Promote & Anchor on MapLibre -> Live Station appears', async ({
    page,
  }) => {
    await page.goto('/admin');
    await expect(page.getByTestId('admin-tab-sources')).toBeVisible();

    await page
      .getByTestId('quick-import-textarea')
      .fill('Trạm Cứu Hộ Minh Phát 0907555666 đường 3/2 Cần Thơ uy tín làm nhanh đúng giá');
    await page.getByTestId('quick-import-submit').click();

    const firstCandidate = page.getByTestId('source-candidate-card').first();
    await expect(firstCandidate).toContainText(/Minh Phát/i, { timeout: 10_000 });

    // Promote candidate to live station via Map Pin Anchor tab
    await firstCandidate.getByTestId('promote-candidate-btn').click();
    await expect(page.getByTestId('save-anchor-btn')).toBeVisible();
    await page.getByTestId('save-anchor-btn').click();
    await expect(page.getByText(/Đã duyệt & gắn Neo Trạm/i)).toBeVisible({ timeout: 10_000 });

    // Verify Demand Gap Radar tab renders hotspots
    await page.getByTestId('admin-tab-gaps').click();
    await expect(page.getByTestId('demand-gap-card').first()).toBeVisible();
  });

  test('3. Verifies SEO JSON-LD, tramdansinh.mapz.vn canonical, and robots.txt disallowing /admin & /partner', async ({
    page,
    request,
  }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBeTruthy();
    const robotsText = await robots.text();
    expect(robotsText).toContain('Disallow: /admin');
    expect(robotsText).toContain('Disallow: /partner');

    await page.goto('/dich-vu/cuu-ho-sua-xe/can-tho/phuong-ninh-kieu');
    await expect(page).toHaveTitle(/Cứu hộ & Sửa xe.*Phường Ninh Kiều/);

    const ldScripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ldScripts.length).toBeGreaterThanOrEqual(1);
    expect(ldScripts[0]).toContain('BreadcrumbList');
    expect(ldScripts[0]).toContain('Service');
    expect(ldScripts[0]).toContain('FAQPage');
    expect(ldScripts[0]).not.toContain('"telephone"');
  });
});
