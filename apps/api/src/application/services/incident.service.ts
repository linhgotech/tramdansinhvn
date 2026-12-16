import {
  getInitialIncidentScore,
  isWithinVietnamBounds,
  TRAMDS_STORAGE,
  type ConfirmIncidentInput,
  type CreateIncidentInput,
  type IncidentPublicRecord,
  type NearbyIncidentsQuery,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { ConfirmIncidentResult, TramdsRepository } from '../../domain/repository.js';

const BLOCKED_TERMS = ['cờ bạc', 'cá độ', 'lô đề', 'tín dụng đen', 'vay nóng', 'sex'];

export class IncidentService {
  constructor(
    private readonly repo: TramdsRepository,
    private readonly supabaseUrl: string,
  ) {}

  async listNearby(query: NearbyIncidentsQuery): Promise<IncidentPublicRecord[]> {
    return this.repo.getNearbyIncidents(query);
  }

  async reportIncident(input: CreateIncidentInput): Promise<IncidentPublicRecord> {
    if (!isWithinVietnamBounds(input.lat, input.lng)) {
      throw new AppError(400, 'COORDINATES_OUT_OF_BOUNDS', 'Tọa độ GPS nằm ngoài lãnh thổ Việt Nam.');
    }

    const contentLower = `${input.title} ${input.description ?? ''}`.toLowerCase();
    if (BLOCKED_TERMS.some((word) => contentLower.includes(word))) {
      throw new AppError(400, 'CONTENT_MODERATION_REJECTED', 'Nội dung chứa từ khóa bị chặn kiểm duyệt.');
    }

    // Validate uploaded image URL belongs to our dedicated Supabase Storage bucket `tramds-incidents`
    if (input.imageUrl) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(input.imageUrl);
      } catch {
        throw new AppError(400, 'INVALID_IMAGE_URL', 'Đường dẫn ảnh không hợp lệ.');
      }
      const allowedHost = this.supabaseUrl ? new URL(this.supabaseUrl).host : null;
      if (
        parsedUrl.protocol !== 'https:' ||
        (allowedHost && parsedUrl.host !== allowedHost) ||
        !parsedUrl.pathname.includes(TRAMDS_STORAGE.INCIDENTS_BUCKET)
      ) {
        throw new AppError(
          400,
          'UNTRUSTED_IMAGE_ORIGIN',
          'Ảnh hiện trường phải được tải qua kho lưu trữ chính thức của Trạm Dân Sinh.',
        );
      }
    }

    const hasPhoto = Boolean(input.imageUrl);
    const { baseConfidence, ttlMinutes } = getInitialIncidentScore('community', hasPhoto);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString();

    return this.repo.createIncident({
      ...input,
      baseConfidence,
      expiresAt,
      sourceType: 'community',
    });
  }

  async confirmIncident(
    incidentId: string,
    input: ConfirmIncidentInput,
  ): Promise<ConfirmIncidentResult> {
    if (
      (input.voterLat !== undefined && input.voterLng === undefined) ||
      (input.voterLat === undefined && input.voterLng !== undefined)
    ) {
      throw new AppError(400, 'INCOMPLETE_GPS', 'Cần cung cấp đủ cả vĩ độ và kinh độ GPS.');
    }
    return this.repo.confirmIncident(incidentId, input);
  }
}
