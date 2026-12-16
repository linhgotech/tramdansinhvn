import type { ServiceCategoryId } from '@tram-dan-sinh/shared';

export interface KnowledgeDoc {
  doc_id: string;
  category: 'emergency_sop' | 'service_pricing' | 'ward_merger' | 'partner_onboarding';
  keywords: string[];
  answer: string;
  actionCta?: {
    label: string;
    serviceCategory?: ServiceCategoryId;
    href?: string;
    openPartnerForm?: boolean;
  };
}

/**
 * Agent 3 RAG-Ready Knowledge Base for 24/7 Resident Rescue & Partner Onboarding Chat.
 */
export const CHAT_KNOWLEDGE_BASE: readonly KnowledgeDoc[] = [
  {
    doc_id: 'kb-flood-rescue-01',
    category: 'emergency_sop',
    keywords: ['ngập', 'chết máy', 'thủy kích', 'xe máy', 'bể bánh', 'vá vỏ', 'cứu hộ'],
    answer:
      'Cảnh báo an toàn: Nếu xe đã chết máy trong vùng ngập sâu >35cm, TUYỆT ĐỐI không cố đề máy nhiều lần để tránh thủy kích. Hãy dắt lên lề cao và bấm tìm ngay Đội Cứu Hộ 3km có giá niêm yết 50k–180k (sấy bugi, xả nước pô, thay nhớt).',
    actionCta: {
      label: 'Tìm cứu hộ xe ngập 3km ngay',
      serviceCategory: 'flood_rescue',
    },
  },
  {
    doc_id: 'kb-electrical-02',
    category: 'emergency_sop',
    keywords: ['mất điện', 'chập điện', 'rò điện', 'máy bơm', 'cúp điện', 'điện nước', 'nhảy cb'],
    answer:
      'Nếu nhà bị ngập gần ổ cắm hoặc chập điện, hãy ngắt ngay cầu dao tổng (CB tổng) bằng vật khô cách điện. Bạn có thể gọi Tổ Thợ Điện Nước 3km trực 24/7 hoặc gọi Tổng đài Điện lực Cần Thơ (EVNSPC) 19001006.',
    actionCta: {
      label: 'Gọi thợ điện nước 3km',
      serviceCategory: 'plumbing_electrical',
    },
  },
  {
    doc_id: 'kb-locksmith-03',
    category: 'service_pricing',
    keywords: ['khóa', 'smartkey', 'kẹt cửa', 'mất chìa', 'cửa cuốn'],
    answer:
      'Thợ khóa khẩn cấp 24/7 tại Ninh Kiều – Bình Thủy – Cái Răng hỗ trợ mở khóa không phá ổ (80k–150k) và làm lại Smartkey tận nơi trong 15 phút.',
    actionCta: {
      label: 'Tìm thợ khóa 24/7 gần tôi',
      serviceCategory: 'locksmith',
    },
  },
  {
    doc_id: 'kb-drain-04',
    category: 'service_pricing',
    keywords: ['nghẹt cống', 'thông cống', 'hầm cầu', 'trào ngược', 'thoát nước'],
    answer:
      'Sau đỉnh triều cường, cống dễ bị rác bít hoặc trào ngược. Đội thông cống bằng máy lò xo không đục phá có giá niêm yết 200k–750k/lượt.',
    actionCta: {
      label: 'Xem đội thông cống 3km',
      serviceCategory: 'drain_septic',
    },
  },
  {
    doc_id: 'kb-pharmacy-05',
    category: 'emergency_sop',
    keywords: ['thuốc', 'nhà thuốc', 'sốt', 'cảm', 'y tế', 'trực đêm'],
    answer:
      'Các nhà thuốc trực đêm 24/7 khu vực Ninh Kiều và Cần Thơ luôn sẵn thuốc cảm mưa, nước muối sát trùng sau khi lội nước ngập và dụng cụ sơ cứu.',
    actionCta: {
      label: 'Tìm nhà thuốc trực đêm gần nhất',
      serviceCategory: 'night_pharmacy',
    },
  },
  {
    doc_id: 'kb-ward-merger-06',
    category: 'ward_merger',
    keywords: ['sáp nhập', 'phường cũ', 'địa chỉ mới', 'an cư', 'an nghiệp', 'triều cường', 'lịch cắt điện'],
    answer:
      'Trạm Dân Sinh hỗ trợ tra cứu quy đổi địa chỉ cũ – mới cho 34 tỉnh/thành và 3.321 xã/phường kèm giờ đỉnh triều cường & lịch cắt điện/nước từng phường.',
    actionCta: {
      label: 'Mở Sổ Tay Phường Số (34 tỉnh)',
      href: '/dia-phuong',
    },
  },
  {
    doc_id: 'kb-partner-07',
    category: 'partner_onboarding',
    keywords: ['đăng ký thợ', 'đối tác', 'trạm trưởng', 'quảng cáo', 'xác thực', 'gói thợ'],
    answer:
      'Gói Thợ Xác Thực chỉ từ 199k–499k/tháng giúp hiển thị ưu tiên trong bán kính 3km, tích xanh uy tín và bảo vệ SĐT chống cào. Trạm trưởng Địa bàn nhận chia sẻ doanh thu 40% tháng đầu & 25% tái tục!',
    actionCta: {
      label: 'Đăng ký Thợ / Trạm trưởng ngay',
      openPartnerForm: true,
    },
  },
];

export function matchKnowledgeDoc(userMessage: string): KnowledgeDoc {
  const normalized = userMessage.toLowerCase();
  let bestDoc = CHAT_KNOWLEDGE_BASE[0]!;
  let bestScore = 0;

  for (const doc of CHAT_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of doc.keywords) {
      if (normalized.includes(kw)) score += kw.length;
    }
    if (score > bestScore) {
      bestScore = score;
      bestDoc = doc;
    }
  }

  if (bestScore === 0) {
    return {
      doc_id: 'kb-default',
      category: 'emergency_sop',
      keywords: [],
      answer:
        'Chào bạn! Mình là Trợ lý 24/7 của Trạm Dân Sinh. Bạn có thể hỏi về: "cứu hộ xe ngập", "thợ điện nước", "thợ khóa 24/7", "tra cứu phường sáp nhập" hoặc "đăng ký đối tác thợ / Trạm trưởng".',
      actionCta: {
        label: 'Mở danh bạ Thợ 3km',
        serviceCategory: 'flood_rescue',
      },
    };
  }

  return bestDoc;
}
