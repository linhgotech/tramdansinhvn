#!/usr/bin/env node
/**
 * Trạm Dân Sinh — Production Secret Generator & Seed Re-Encryption Helper
 * Generates unique cryptographic secrets locally (never committed to Git!)
 * and outputs ready-to-run SQL to re-encrypt the 10 Can Tho seed provider phones
 * using your new production PHONE_ENCRYPTION_KEY.
 *
 * Usage: npm run setup:prod
 */
import crypto from 'node:crypto';

const phoneEncryptionKey = crypto.randomBytes(32).toString('hex');
const cronSecret = crypto.randomBytes(24).toString('hex');
const iotHmacSecret = crypto.randomBytes(24).toString('hex');

const keyBuf = Buffer.from(phoneEncryptionKey, 'hex');

function encryptPhone(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

const seedProviders = [
  ['cuu-ho-xe-ngap-chu-tu-ninh-kieu', '0907100101'],
  ['cuu-ho-xe-may-luu-dong-binh-thuy', '0939100202'],
  ['tho-dien-nuoc-anh-hai-tan-an', '0918100303'],
  ['dien-lanh-thanh-dat-cai-khe', '0907100404'],
  ['tho-khoa-24h-ninh-kieu-smartkey', '0977100505'],
  ['thong-cong-sach-tay-do', '0913100606'],
  ['dai-ly-gas-nuoc-uong-hung-phu', '0909100707'],
  ['chong-dot-nang-nen-can-tho', '0938100808'],
  ['nha-thuoc-truc-dem-ninh-kieu', '0949100909'],
  ['sua-xe-may-anh-tuan-mau-than', '0919101010'],
];

console.log('============================================================================');
console.log('TRẠM DÂN SINH — BỘ KHÓA BẢO MẬT PRODUCTION (KHÔNG LƯU LÊN GIT!)');
console.log('============================================================================\n');
console.log('1) Dán vào Render Environment Variables (và CRON_SECRET vào GitHub Secrets):');
console.log(`PHONE_ENCRYPTION_KEY=${phoneEncryptionKey}`);
console.log(`CRON_SECRET=${cronSecret}`);
console.log(`IOT_HMAC_SECRET_DEFAULT=${iotHmacSecret}`);

console.log('\n----------------------------------------------------------------------------');
console.log('2) Nếu bạn chạy supabase/seed/can_tho_seed.sql, hãy chạy thêm đoạn SQL này');
console.log('   trong Supabase SQL Editor để đồng bộ mã hóa 10 SĐT mẫu với key mới ở trên:');
console.log('----------------------------------------------------------------------------\n');

for (const [slug, phone] of seedProviders) {
  console.log(
    `UPDATE public.tramds_service_providers SET phone_encrypted = '${encryptPhone(phone)}' WHERE slug = '${slug}';`,
  );
}

console.log('\n============================================================================');
console.log('Hoàn tất! Hãy lưu giữ 3 khóa trên ở nơi an toàn (Password Manager).');
console.log('============================================================================');
