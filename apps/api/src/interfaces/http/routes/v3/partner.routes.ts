import type { FastifyInstance } from 'fastify';
import { PartnerDutyToggleSchema, RegisterMicroProSchema } from '@tram-dan-sinh/shared';
import { AppError } from '../../../../domain/errors.js';
import type { TramdsV3Repository } from '../../../../domain/repository.js';
import { maskVietnamesePhone, type PhoneCipher } from '../../../../infrastructure/crypto/phone-cipher.js';

export function registerV3PartnerRoutes(
  app: FastifyInstance,
  deps: {
    repo: TramdsV3Repository;
    cipher: PhoneCipher;
  },
) {
  app.get('/api/v3/partner/providers', async (req) => {
    const query = req.query as { provinceCode?: string };
    const providers = await deps.repo.listProviders(query.provinceCode);
    return { providers };
  });

  app.get('/api/v3/partner/live-waves', async (req) => {
    const query = req.query as { provinceCode?: string };
    const dispatches = await deps.repo.listLiveDispatches(query.provinceCode);
    return { dispatches };
  });

  app.patch('/api/v3/partner/duty', async (req) => {
    const parsed = PartnerDutyToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu bật/tắt Trực chiến không hợp lệ.');
    }
    const updated = await deps.repo.updateProviderDuty(parsed.data);
    if (!updated) {
      throw new AppError(404, 'PROVIDER_NOT_FOUND', 'Không tìm thấy hồ sơ đối tác.');
    }
    return { provider: updated };
  });

  app.post(
    '/api/v3/partner/register',
    { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } },
    async (req) => {
      const parsed = RegisterMicroProSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Thông tin đăng ký Micro-Pro chưa đầy đủ.',
        );
      }
      const phoneMasked = maskVietnamesePhone(parsed.data.plainPhone);
      const phoneEncrypted = deps.cipher.encrypt(parsed.data.plainPhone);
      const provider = await deps.repo.registerProvider(parsed.data, phoneMasked, phoneEncrypted);
      return {
        provider,
        message: 'Đã gửi hồ sơ Micro-Pro! Admin Địa bàn sẽ đối chiếu CCCD và kích hoạt sớm nhất.',
      };
    },
  );
}
