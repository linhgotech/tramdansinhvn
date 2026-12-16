#!/usr/bin/env node
/**
 * Trạm Dân Sinh v2.0 — Production Secret Generator & Seed Re-Encryption Helper
 * Generates fresh unique cryptographic secrets locally (never committed to Git)
 * and prints ready-to-run SQL to re-encrypt the 12 Can Tho V2.0 seed stations.
 *
 * Usage: npm run setup:prod
 */
import crypto from 'node:crypto';

const phoneEncryptionKey = crypto.randomBytes(32).toString('hex');
const cronSecret = crypto.randomBytes(24).toString('hex');
const partnerWebhookSecret = crypto.randomBytes(24).toString('hex');
const adminBootstrapToken = crypto.randomBytes(24).toString('hex');
const keyBuf = Buffer.from(phoneEncryptionKey, 'hex');

function encryptPhone(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${enc.toString('hex')}`;
}

const seedStations = [
  ['tram-cuu-ho-xe-chu-tu-ninh-kieu', '0907100101'],
  ['tiem-sua-xe-anh-tuan-mau-than', '0939100202'],
  ['tram-dien-nuoc-anh-hai-tan-an', '0918100303'],
  ['dien-lanh-thanh-dat-cai-khe', '0907100404'],
  ['tram-tho-khoa-smartkey-ninh-kieu', '0977100505'],
  ['doi-thong-cong-tay-do-an-binh', '0913100606'],
  ['nha-thuoc-truc-dem-nguyen-trai', '0949100707'],
  ['nha-thuoc-binh-thuy-cmtt8', '0908100808'],
  ['tram-gas-nuoc-hung-phu-nam-long', '0909100909'],
  ['dai-ly-nuoc-suoi-cai-rang', '0938101010'],
  ['chao-nong-hu-tieu-dem-ninh-kieu', '0919101111'],
  ['tap-hoa-24h-nguyen-van-cu', '0988101212'],
];

console.log('============================================================================');
console.log('TRẠM DÂN SINH v2.0 — BỘ KHÓA BẢO MẬT PRODUCTION (KHÔNG ĐẨY LÊN GIT!)');
console.log('============================================================================\n');
console.log('1) Dán vào Render Environment Variables (và CRON_SECRET vào GitHub Secrets):');
console.log(`PHONE_ENCRYPTION_KEY=${phoneEncryptionKey}`);
console.log(`CRON_SECRET=${cronSecret}`);
console.log(`PARTNER_WEBHOOK_SECRET=${partnerWebhookSecret}`);
console.log(`ADMIN_BOOTSTRAP_TOKEN=${adminBootstrapToken}`);

console.log('\n----------------------------------------------------------------------------');
console.log('2) Chạy đoạn SQL dưới đây sau supabase/seed/can_tho_seed.sql trong Supabase:');
console.log('----------------------------------------------------------------------------\n');
for (const [slug, phone] of seedStations) {
  console.log(
    `UPDATE public.tramds_stations SET phone_encrypted = '${encryptPhone(phone)}' WHERE slug = '${slug}';`,
  );
}
console.log('\n============================================================================');
