import { computePartnerLeadScore, type CreatePartnerLeadInput } from '@tram-dan-sinh/shared';
import type { TramdsRepository } from '../../domain/repository.js';
import { maskVietnamesePhone, PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';

export class PartnerLeadService {
  constructor(
    private readonly repo: TramdsRepository,
    private readonly phoneCipher: PhoneCipher,
  ) {}

  async submitLead(input: CreatePartnerLeadInput): Promise<{
    id: string;
    leadScore: number;
    leadTier: 'hot' | 'warm' | 'cold';
    nextActionMessage: string;
  }> {
    const scored = computePartnerLeadScore({
      leadType: input.leadType,
      provinceSlug: input.provinceSlug,
      serviceCategory: input.serviceCategory,
      hasPhysicalShop: input.hasPhysicalShop,
      yearsExperience: input.yearsExperience,
      responseSpeedMins: input.responseSpeedMins,
      hasTransparentPricingNote: (input.notes?.trim().length ?? 0) >= 10,
    });

    const phoneEncrypted = this.phoneCipher.encrypt(input.phone);
    const phoneMasked = maskVietnamesePhone(input.phone);

    const saved = await this.repo.createPartnerLead({
      input,
      phoneEncrypted,
      phoneMasked,
      leadScore: scored.score,
      leadTier: scored.tier,
    });

    const nextActionMessage =
      saved.leadTier === 'hot'
        ? 'Hồ sơ ưu tiên cao! Trạm trưởng địa bàn sẽ gọi xác minh trong vòng 2 giờ (tặng 14 ngày Gói Thợ Xác Thực).'
        : saved.leadTier === 'warm'
          ? 'Đã tiếp nhận hồ sơ! Bộ phận xác minh sẽ liên hệ Zalo trong vòng 24 giờ.'
          : 'Đã ghi nhận vào danh sách chờ mở địa bàn! Hệ thống sẽ tự động mời kích hoạt khi khu vực đạt lưu lượng.';

    return {
      ...saved,
      nextActionMessage,
    };
  }
}
