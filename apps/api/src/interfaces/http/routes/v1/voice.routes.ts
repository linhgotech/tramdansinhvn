import type { FastifyInstance } from 'fastify';
import { VoiceResolveSchema } from '@tram-dan-sinh/shared';
import type { VoiceMatchingService } from '../../../../application/services/voice.service.js';

export async function registerVoiceRoutes(
  app: FastifyInstance,
  voiceService: VoiceMatchingService,
): Promise<void> {
  app.post(
    '/voice/resolve',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '5 minutes',
        },
      },
    },
    async (req, reply) => {
      const input = VoiceResolveSchema.parse(req.body);
      const result = await voiceService.resolveVoiceRequest(input, req.ip);
      return reply
        .header('Cache-Control', 'no-store')
        .status(200)
        .send({ data: result });
    },
  );
}
