import 'dotenv/config';
import { maskVietnamesePhone, PhoneCipher } from '../infrastructure/crypto/phone-cipher.js';

const phone = process.argv[2];
const key = process.env.PHONE_ENCRYPTION_KEY;

if (!phone || !key) {
  console.error('Usage: PHONE_ENCRYPTION_KEY=<64-hex> npm run encrypt-phone --workspace=@tram-dan-sinh/api -- 0907123456');
  process.exit(1);
}

const cipher = new PhoneCipher(key);
console.log(
  JSON.stringify(
    {
      phone_masked: maskVietnamesePhone(phone),
      phone_encrypted: cipher.encrypt(phone),
    },
    null,
    2,
  ),
);
