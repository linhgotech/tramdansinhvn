import { expect, test } from '@playwright/test';

const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:4000';

test.describe('Trạm Dân Sinh V3.0 — Reverse Voice-Dispatch, Atomic Lock, Reveal Details & Bento Admin E2E', () => {
  test('1. Citizen broadcasts -> 2 providers bid concurrently -> Citizen accepts -> Reveal Details unlocks phone -> Admin Bento shows live row', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('voice-ptt-button')).toBeVisible();

    // Citizen broadcasts emergency via text fallback
    await page.getByTestId('voice-text-fallback-input').fill('Xe tay ga bể bánh đường 30/4 Cần Thơ');
    await page.getByTestId('voice-text-submit-btn').click();
    await expect(page.getByTestId('live-dispatch-panel')).toBeVisible({ timeout: 10_000 });

    // Extract live dispatch ID from API live-waves and submit 2 competing provider bids
    const wavesRes = await request.get(`${API_URL}/api/v3/partner/live-waves`);
    expect(wavesRes.ok()).toBeTruthy();
    const waves = (await wavesRes.json()).dispatches as Array<{ id: string }>;
    expect(waves.length).toBeGreaterThanOrEqual(1);
    const dispatchId = waves[0]!.id;

    const b1 = await request.post(`${API_URL}/api/v3/dispatches/${dispatchId}/bids`, {
      data: {
        providerId: '32000000-0000-4000-8000-000000000001',
        quotedPriceVnd: 90_000,
        etaMinutes: 7,
        note: 'Có mặt 7 phút, chuẩn Khiên Giá',
      },
    });
    expect(b1.ok()).toBeTruthy();

    const b2 = await request.post(`${API_URL}/api/v3/dispatches/${dispatchId}/bids`, {
      data: {
        providerId: '32000000-0000-4000-8000-000000000002',
        quotedPriceVnd: 130_000,
        etaMinutes: 10,
        note: 'Đang gần Mậu Thân',
      },
    });
    expect(b2.ok()).toBeTruthy();

    // Live bid cards appear on Citizen screen -> Citizen clicks Chốt Trạm Này
    const firstBid = page.getByTestId('live-bid-card').first();
    await expect(firstBid).toBeVisible({ timeout: 10_000 });
    await firstBid.getByTestId('accept-bid-btn').click();

    // Holographic Virtual Card appears with masked phone -> click Reveal details
    await expect(page.getByTestId('matched-reveal-card')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('revealed-phone-text')).toContainText('***');
    await page.getByTestId('reveal-details-btn').click();
    await expect(page.getByTestId('revealed-phone-text')).toContainText(/^0[0-9]{9,10}$/);

    // Verify Fintech Bento Admin Control Center displays updated dispatch table
    await page.goto('/admin');
    await expect(page.getByTestId('admin-nav-overview')).toBeVisible();
    await expect(page.getByTestId('admin-dispatch-row').first()).toBeVisible({ timeout: 10_000 });
  });

  test('2. Verifies Lean SEO /goi-tho/[category]/[province] JSON-LD (no telephone) & strict robots.txt', async ({
    page,
    request,
  }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBeTruthy();
    const txt = await robots.text();
    expect(txt).toContain('Disallow: /admin');
    expect(txt).toContain('Disallow: /partner');

    await page.goto('/goi-tho/cuu-ho-sua-xe/can-tho');
    await expect(page).toHaveTitle(/Cứu hộ xe.*Cần Thơ/i);
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(ld).toContain('Service');
    expect(ld).toContain('LocalBusiness');
    expect(ld).not.toContain('"telephone"');
  });
});
