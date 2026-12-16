import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  AdminCreateDemandTaskSchema,
  AdminParseImportSchema,
  AdminPromoteCandidateSchema,
  AdminUpdateCandidateSchema,
  AdminUpdateStationAnchorSchema,
  RootAdminUpsertProfileSchema,
} from '@tram-dan-sinh/shared';
import type { AdminPortalService } from '../../../../application/services/admin.service.js';
import type { RbacAuthGuard } from '../../../../infrastructure/security/auth-rbac.js';

const IdParamSchema = z.object({ id: z.string().uuid('ID không hợp lệ') });

export async function registerAdminRoutes(
  app: FastifyInstance,
  deps: {
    adminService: AdminPortalService;
    authGuard: RbacAuthGuard;
  },
): Promise<void> {
  // Tab 1: List Source Candidates Queue (province-scoped for local_admin, national for root_admin)
  app.get('/admin/sources', async (req, reply) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const qs = req.query as { status?: string; provinceSlug?: string };
    const scopedProvince =
      actor.role === 'root_admin'
        ? qs.provinceSlug
        : actor.assignedProvinceSlugs[0] ?? 'can-tho';

    const items = await deps.adminService.listCandidates(qs.status, scopedProvince);
    return reply.send({ data: items, count: items.length, actorRole: actor.role });
  });

  // Tab 1: Quick-Import AI (Gemini Flash structured extraction from pasted public text)
  app.post('/admin/sources/parse-import', async (req, reply) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const input = AdminParseImportSchema.parse(req.body);
    const provinceSlug =
      actor.role === 'root_admin'
        ? input.provinceSlug
        : actor.assignedProvinceSlugs[0] ?? input.provinceSlug;

    const created = await deps.adminService.parseAndImportSource({
      ...input,
      provinceSlug,
    });
    return reply.status(201).send({ data: created });
  });

  // Tab 1: Update Candidate Status (watching / contacted / rejected / notes)
  app.patch('/admin/sources/:id', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = IdParamSchema.parse(req.params);
    const input = AdminUpdateCandidateSchema.parse(req.body);
    const updated = await deps.adminService.updateCandidate(id, input);
    return reply.send({ data: updated });
  });

  // Tab 1 & 2: Promote Reviewed Candidate -> Live Anchored Station
  app.post('/admin/sources/:id/promote', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = IdParamSchema.parse(req.params);
    const input = AdminPromoteCandidateSchema.parse(req.body);
    const station = await deps.adminService.promoteCandidate(id, input);
    return reply.status(201).send({ data: station });
  });

  // Tab 2: List All Stations & Interactive Map Pin Anchor Editor
  app.get('/admin/stations', async (req, reply) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const scopedProvince =
      actor.role === 'root_admin' ? undefined : actor.assignedProvinceSlugs[0] ?? 'can-tho';
    const stations = await deps.adminService.listStations(scopedProvince);
    return reply.send({ data: stations, count: stations.length });
  });

  app.patch('/admin/stations/:id/anchor', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const { id } = IdParamSchema.parse(req.params);
    const input = AdminUpdateStationAnchorSchema.parse(req.body);
    const updated = await deps.adminService.updateStationAnchor(id, input);
    return reply.send({ data: updated });
  });

  // Tab 3: Demand Gap Radar (Unmet Demands Hotspots + 1-Click Task Creation)
  app.get('/admin/demand-gaps', async (req, reply) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const scopedProvince =
      actor.role === 'root_admin' ? undefined : actor.assignedProvinceSlugs[0] ?? 'can-tho';
    const gaps = await deps.adminService.getDemandGapHotspots(scopedProvince, 30);
    return reply.send({ data: gaps, count: gaps.length });
  });

  app.post('/admin/demand-gaps/create-task', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'local_admin');
    const input = AdminCreateDemandTaskSchema.parse(req.body);
    const task = await deps.adminService.createDemandGapTask(input);
    return reply.status(201).send({ data: task });
  });

  // Tab 4: Root Admin RBAC & Telemetry Governance
  app.get('/admin/telemetry', async (req, reply) => {
    const actor = await deps.authGuard.requireAdmin(req, 'local_admin');
    const stats = await deps.adminService.getTelemetry();
    return reply.send({ data: stats, actorRole: actor.role });
  });

  app.get('/admin/root/profiles', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'root_admin');
    const profiles = await deps.adminService.listAdminProfiles();
    return reply.send({ data: profiles, count: profiles.length });
  });

  app.post('/admin/root/profiles', async (req, reply) => {
    await deps.authGuard.requireAdmin(req, 'root_admin');
    const input = RootAdminUpsertProfileSchema.parse(req.body);
    const saved = await deps.adminService.upsertAdminProfile(input);
    return reply.status(201).send({ data: saved });
  });
}
