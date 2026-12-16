import type { FastifyInstance } from 'fastify';
import { IoTIngestSchema } from '@tram-dan-sinh/shared';
import type { IoTIngestService } from '../../../../application/services/iot.service.js';
import { AppError } from '../../../../domain/errors.js';

export async function registerIoTRoutes(
  app: FastifyInstance,
  iotService: IoTIngestService,
): Promise<void> {
  await app.register(async (iotScope) => {
    // Preserve exact UTF-8 raw JSON body string for cryptographic HMAC-SHA256 verification
    iotScope.addContentTypeParser(
      'application/json',
      { parseAs: 'string' },
      (_req, body, done) => {
        const raw = typeof body === 'string' ? body : body.toString('utf8');
        try {
          const parsed = JSON.parse(raw) as unknown;
          done(null, { raw, parsed });
        } catch {
          done(new AppError(400, 'INVALID_JSON', 'Payload JSON không hợp lệ.'), undefined);
        }
      },
    );

    iotScope.post(
      '/iot/ingest',
      {
        config: {
          rateLimit: {
            max: 120,
            timeWindow: '1 minute',
          },
        },
      },
      async (req, reply) => {
        const wrapper = req.body as { raw: string; parsed: unknown } | undefined;
        if (!wrapper || typeof wrapper.raw !== 'string') {
          throw new AppError(400, 'EMPTY_IOT_PAYLOAD', 'Thiếu dữ liệu cảm biến.');
        }

        const payload = IoTIngestSchema.parse(wrapper.parsed);
        const result = await iotService.ingestWaterReading({
          stationCodeHeader: req.headers['x-tramds-station-code'] as string | undefined,
          apiKeyHeader: req.headers['x-tramds-api-key'] as string | undefined,
          timestampHeader: req.headers['x-tramds-timestamp'] as string | undefined,
          signatureHeader: req.headers['x-tramds-signature'] as string | undefined,
          rawBody: wrapper.raw,
          payload,
        });

        return reply.status(202).send({ data: result });
      },
    );
  });
}
