import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  PartnerToggleOnDutySchema,
  PartnerWebhookToggleSchema,
} from '@tram-dan-sinh/shared';
import type { StationService } from '../../../../application/services/station.service.js';
import { AppError } from '../../../../domain/errors.js';
import { verifyWebhookSignature } from '../../../../infrastructure/crypto/hmac.js';

const IdParamSchema = z.object({ id: z.string().uuid('ID Trạm không hợp lệ') });

export async function registerPartnerRoutes(
  app: FastifyInstance,
  deps: {
    stationService: StationService;
    partnerWebhookSecret: string;
  },
): Promise<void> {
  // Partner Web Portal 1-tap On-Duty Toggle
  app.patch(
    '/partner/stations/:id/on-duty',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '15 minutes',
        },
      },
    },
    async (req, reply) => {
      const { id } = IdParamSchema.parse(req.params);
      const input = PartnerToggleOnDutySchema.parse(req.body);
      const result = await deps.stationService.toggleOnDuty(id, input.isOnDuty);
      return reply.status(200).send({ data: result });
    },
  );

  // Zalo / Telegram Bot HMAC-SHA256 Protected Webhook for Instant On-Duty Toggle
  await app.register(async (hookScope) => {
    hookScope.addContentTypeParser(
      'application/json',
      { parseAs: 'string' },
      (_req, body, done) => {
        const raw = typeof body === 'string' ? body : body.toString('utf8');
        try {
          done(null, { raw, parsed: JSON.parse(raw) as unknown });
        } catch {
          done(new AppError(400, 'INVALID_JSON', 'Payload JSON không hợp lệ.'), undefined);
        }
      },
    );

    hookScope.post(
      '/webhooks/partner-toggle',
      {
        config: {
          rateLimit: { max: 60, timeWindow: '1 minute' },
        },
      },
      async (req, reply) => {
        const wrapper = req.body as { raw: string; parsed: unknown } | undefined;
        if (!wrapper) throw new AppError(400, 'EMPTY_BODY', 'Thiếu dữ liệu webhook.');

        const sigCheck = verifyWebhookSignature({
          secret: deps.partnerWebhookSecret,
          timestampHeader: req.headers['x-webhook-timestamp'] as string | undefined,
          signatureHeader: req.headers['x-webhook-signature'] as string | undefined,
          rawBody: wrapper.raw,
        });
        if (!sigCheck.valid) {
          throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', sigCheck.reason ?? 'Chữ ký không hợp lệ.');
        }

        const payload = PartnerWebhookToggleSchema.parse(wrapper.parsed);
        const result = await deps.stationService.toggleOnDuty(
          payload.stationId,
          payload.isOnDuty,
        );
        return reply.status(200).send({
          data: {
            ...result,
            channel: payload.channel,
          },
        });
      },
    );
  });
}
