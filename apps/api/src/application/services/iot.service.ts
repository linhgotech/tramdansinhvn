import { classifyIoTWaterSeverity, type IoTIngestInput } from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { TramdsRepository } from '../../domain/repository.js';
import { verifyIoTHmacSignature } from '../../infrastructure/crypto/hmac.js';
import { sha256Hex, timingSafeEqualHex } from '../../infrastructure/crypto/phone-cipher.js';

export class IoTIngestService {
  constructor(
    private readonly repo: TramdsRepository,
    private readonly defaultHmacSecret: string,
  ) {}

  async ingestWaterReading(params: {
    stationCodeHeader: string | undefined;
    apiKeyHeader: string | undefined;
    timestampHeader: string | undefined;
    signatureHeader: string | undefined;
    rawBody: string;
    payload: IoTIngestInput;
  }): Promise<{
    stationCode: string;
    waterLevelCm: number;
    computedSeverity: 0 | 1 | 2 | 3;
    incidentId: string | null;
  }> {
    const stationCode = params.stationCodeHeader?.trim() || params.payload.stationCode;
    if (stationCode !== params.payload.stationCode) {
      throw new AppError(401, 'IOT_STATION_MISMATCH', 'Mã trạm ở header không khớp payload.');
    }

    const station = await this.repo.getIoTStationByCode(stationCode);
    if (!station || station.status !== 'active') {
      throw new AppError(401, 'IOT_STATION_UNAUTHORIZED', 'Trạm cảm biến không tồn tại hoặc đã khóa.');
    }

    // Verify API Key if supplied OR enforce HMAC secret lookup
    if (params.apiKeyHeader) {
      const providedKeyHash = sha256Hex(params.apiKeyHeader.trim());
      if (!timingSafeEqualHex(providedKeyHash, station.api_key_hash)) {
        throw new AppError(401, 'IOT_API_KEY_INVALID', 'API Key trạm cảm biến không hợp lệ.');
      }
    }

    // Resolve station-specific HMAC secret from env reference (falling back to configured default)
    const secretFromEnv = process.env[station.hmac_secret_ref];
    const hmacSecret =
      secretFromEnv && secretFromEnv.length >= 16 ? secretFromEnv : this.defaultHmacSecret;

    const hmacCheck = verifyIoTHmacSignature({
      secret: hmacSecret,
      timestampHeader: params.timestampHeader,
      signatureHeader: params.signatureHeader,
      rawBody: params.rawBody,
    });

    if (!hmacCheck.valid) {
      throw new AppError(
        401,
        'IOT_SIGNATURE_INVALID',
        hmacCheck.reason ?? 'Xác thực chữ ký HMAC-SHA256 thất bại.',
      );
    }

    const computedSeverity = classifyIoTWaterSeverity(params.payload.waterLevelCm, {
      warningCm: Number(station.warning_threshold_cm),
      dangerCm: Number(station.danger_threshold_cm),
      criticalCm: Number(station.critical_threshold_cm),
    });

    const synced = await this.repo.recordIoTReadingAndSyncIncident({
      station,
      payload: params.payload,
      computedSeverity,
    });

    return {
      stationCode: station.station_code,
      waterLevelCm: params.payload.waterLevelCm,
      computedSeverity,
      incidentId: synced.incidentId,
    };
  }
}
