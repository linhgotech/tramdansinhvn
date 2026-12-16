import { expect, test } from '@playwright/test';

test.describe('Trạm Dân Sinh — Core Production E2E Flows (TP. Cần Thơ)', () => {
  test('1. Opens Can Tho Radar map and displays active flood hotspots', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Trạm Dân Sinh/i })).toBeVisible();

    // Either MapLibre WebGL canvas OR accessible fallback list must render cleanly
    const mapCanvas = page.getByTestId('radar-map-canvas');
    const fallbackList = page.getByTestId('radar-fallback-list');
    await expect(mapCanvas.or(fallbackList)).toBeVisible();

    // Bottom thumb-zone emergency dock must be visible immediately
    await expect(page.getByTestId('open-report-btn')).toBeVisible();
    await expect(page.getByTestId('open-providers-btn')).toBeVisible();
  });

  test('2. Reports a new flood incident in 5 seconds and confirms consensus vote', async ({
    page,
  }) => {
    await page.goto('/');

    // Open 5s report modal
    await page.getByTestId('open-report-btn').click();
    await expect(page.getByTestId('report-incident-modal')).toBeVisible();

    await page.getByTestId('severity-btn-3').click();
    await page
      .getByTestId('input-incident-address')
      .fill('Đường Nguyễn Văn Linh, Ninh Kiều, Cần Thơ');
    await page
      .getByTestId('input-incident-title')
      .fill('Ngập sâu 38cm đoạn trước Bệnh viện Đa khoa Trung ương Cần Thơ');
    await page.getByTestId('submit-incident-btn').click();

    // Incident detail sheet should appear via Optimistic UI once created
    await expect(page.getByTestId('incident-detail-sheet')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Bệnh viện Đa khoa Trung ương/i)).toBeVisible();

    // Vote confirm on an existing seeded incident card after closing
    await page.getByLabel('Đóng chi tiết sự cố').click();
    const firstQuickCard = page.getByTestId('incident-quick-card').first();
    if (await firstQuickCard.isVisible()) {
      await firstQuickCard.click();
      await expect(page.getByTestId('btn-confirm-incident')).toBeVisible();
      await page.getByTestId('btn-confirm-incident').click();
      await expect(page.getByText(/Đã xác nhận|đã xác nhận/i)).toBeVisible({ timeout: 8_000 });
    }
  });

  test('3. Filters 3km service providers without leaking plaintext phones until reveal-phone', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByTestId('open-providers-btn').click();
    await expect(page.getByTestId('providers-drawer')).toBeVisible();

    // Filter specifically to flood_rescue
    await page.getByTestId('filter-cat-flood_rescue').click();
    const firstCard = page.getByTestId('provider-card').first();
    await expect(firstCard).toBeVisible();

    // Public list MUST ONLY display masked phone numbers (contains ***)
    await expect(firstCard.getByTestId('reveal-phone-btn')).toContainText('***');
    await expect(firstCard.getByTestId('revealed-phone-number')).toHaveCount(0);

    // Clicking "Hiện số & Gọi ngay" triggers protected POST /api/v1/providers/:id/reveal-phone
    await firstCard.getByTestId('reveal-phone-btn').click();
    await expect(firstCard.getByTestId('revealed-phone-number')).toBeVisible({ timeout: 10_000 });
    await expect(firstCard.getByTestId('revealed-phone-number')).toContainText(/^0[0-9]{9,10}$/);
  });

  test('4. Validates Programmatic SEO metadata, canonical URL, and JSON-LD schemas', async ({
    page,
  }) => {
    await page.goto('/dia-phuong/can-tho/phuong-ninh-kieu');

    await expect(page).toHaveTitle(/Phường Ninh Kiều, TP\. Cần Thơ.*Trạm Dân Sinh/);

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', /\/dia-phuong\/can-tho\/phuong-ninh-kieu$/);

    const metaDesc = page.locator('meta[name="description"]');
    await expect(metaDesc).toHaveAttribute('content', /triều cường|địa chỉ cũ/i);

    const jsonLdScripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLdScripts.length).toBeGreaterThanOrEqual(1);

    const parsed = JSON.parse(jsonLdScripts[0]!) as { '@graph': Array<{ '@type': string }> };
    const types = parsed['@graph'].map((node) => node['@type']);
    expect(types).toContain('BreadcrumbList');
    expect(types).toContain('FAQPage');
    expect(types).toContain('ItemList');
    expect(types).toContain('SpecialAnnouncement');

    // Security check: ensure JSON-LD never leaks plaintext telephone field
    expect(jsonLdScripts[0]).not.toContain('"telephone"');

    // Check hyperlocal service SEO page as well
    await page.goto('/tho-uy-tin/cuu-ho-xe-ngap/can-tho/phuong-ninh-kieu');
    await expect(page).toHaveTitle(/Cứu hộ xe ngập.*Phường Ninh Kiều/);
  });
});
