import type { FastifyInstance } from 'fastify';
import {
  AcceptBidRequestSchema,
  ExpandWaveRequestSchema,
  SubmitBidRequestSchema,
  SubmitDispatchReviewSchema,
  VoiceDispatchRequestSchema,
} from '@tram-dan-sinh/shared';
import type { ReverseDispatchService } from '../../../../application/services/dispatch.service.js';
import { AppError } from '../../../../domain/errors.js';
import type { TramdsV3Repository } from '../../../../domain/repository.js';

export function registerV3DispatchRoutes(
  app: FastifyInstance,
  deps: {
    dispatchService: ReverseDispatchService;
    repo: TramdsV3Repository;
  },
) {
  // 1. Broadcast Voice / Text / Quick-Chip Reverse Dispatch (Wave 1: 2km Top 5)
  app.post(
    '/api/v3/dispatches/voice',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) => {
      const parsed = VoiceDispatchRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Dữ liệu phát sóng không hợp lệ.',
        );
      }
      return deps.dispatchService.broadcastVoiceDispatch(parsed.data, req.ip);
    },
  );

  // 2. Get live dispatch session + top pending/accepted bids
  app.get('/api/v3/dispatches/:id', async (req) => {
    const { id } = req.params as { id: string };
    const dispatch = await deps.repo.getDispatchById(id);
    if (!dispatch) {
      throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
    }
    return { dispatch };
  });

  // 3. Expand Wave 1 -> Wave 2 (5km at 15s) or Safe Fallback + Demand Gap (at 30s)
  app.post('/api/v3/dispatches/:id/expand-wave', async (req) => {
    const { id } = req.params as { id: string };
    const parsed = ExpandWaveRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Thiếu deviceHash hợp lệ.');
    }
    return deps.dispatchService.expandWaveOrFallback(id, parsed.data);
  });

  // 4. Partner / Micro-Pro submits 1-tap bid with automatic Price Shield check
  app.post(
    '/api/v3/dispatches/:id/bids',
    { config: { rateLimit: { max: 40, timeWindow: '1 minute' } } },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = SubmitBidRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Dữ liệu báo giá không hợp lệ.',
        );
      }
      const bid = await deps.dispatchService.submitProviderBid(id, parsed.data);
      return { bid };
    },
  );

  // 5. Atomic Lock (FOR UPDATE) + AES-256-GCM Reveal Details
  app.post(
    '/api/v3/dispatches/:id/accept',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) => {
      const { id } = req.params as { id: string };
      const parsed = AcceptBidRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Thiếu bidId hoặc deviceHash hợp lệ.');
      }
      return deps.dispatchService.acceptBidAndReveal(id, parsed.data, req.ip);
    },
  );

  // 6. Verified 1-tap Review + Auto Dispute Inbox when isPriceHonest = false
  app.post('/api/v3/dispatches/:id/review', async (req) => {
    const { id } = req.params as { id: string };
    const parsed = SubmitDispatchReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu đánh giá không hợp lệ.');
    }
    return deps.dispatchService.submitVerifiedReview(id, parsed.data);
  });
}
