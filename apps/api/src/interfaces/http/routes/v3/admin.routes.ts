import type { FastifyInstance } from 'fastify';
import {
  AdminResolveDisputeSchema,
  AdminUpsertPriceShieldSchema,
  AdminVerifyProviderSchema,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../../../domain/errors.js';
import type { TramdsV3Repository } from '../../../../domain/repository.js';
import type { RbacAuthGuard } from '../../../../infrastructure/security/auth-rbac.js';

export function registerV3AdminRoutes(
  app: FastifyInstance,
  deps: {
    repo: TramdsV3Repository;
    authGuard: RbacAuthGuard;
  },
) {
  app.get('/api/v3/admin/dashboard', async (req) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const dashboard = await deps.repo.getAdminBentoDashboard(actor.assignedProvinceCodes);
    return { actor, dashboard };
  });

  app.patch('/api/v3/admin/providers/:id/verify', async (req) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = req.params as { id: string };
    const parsed = AdminVerifyProviderSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu duyệt Trạm/Micro-Pro không hợp lệ.');
    }
    const provider = await deps.repo.verifyProvider(id, parsed.data);
    if (!provider) {
      throw new AppError(404, 'PROVIDER_NOT_FOUND', 'Không tìm thấy đối tác.');
    }
    return { provider };
  });

  app.post('/api/v3/admin/price-shields', async (req) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const parsed = AdminUpsertPriceShieldSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Khung Khiên Giá không hợp lệ.');
    }
    if (parsed.data.maxPriceVnd < parsed.data.minPriceVnd) {
      throw new AppError(400, 'INVALID_PRICE_RANGE', 'Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.');
    }
    const priceShield = await deps.repo.upsertPriceShield(parsed.data);
    return { priceShield };
  });

  app.patch('/api/v3/admin/disputes/:id', async (req) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = req.params as { id: string };
    const parsed = AdminResolveDisputeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Trạng thái xử lý tranh chấp không hợp lệ.');
    }
    const dispute = await deps.repo.updateDisputeStatus(id, parsed.data);
    if (!dispute) {
      throw new AppError(404, 'DISPUTE_NOT_FOUND', 'Không tìm thấy hồ sơ khiếu nại.');
    }
    return { dispute };
  });

  app.patch('/api/v3/admin/demand-gaps/:id/resolve', async (req) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = req.params as { id: string };
    const gap = await deps.repo.resolveDemandGap(id);
    if (!gap) {
      throw new AppError(404, 'DEMAND_GAP_NOT_FOUND', 'Không tìm thấy điểm nóng nhu cầu.');
    }
    return { demandGap: gap };
  });
}
