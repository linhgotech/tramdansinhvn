import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  ConfirmIncidentSchema,
  CreateIncidentSchema,
  NearbyIncidentsQuerySchema,
} from '@tram-dan-sinh/shared';
import type { IncidentService } from '../../../../application/services/incident.service.js';

const IdParamSchema = z.object({ id: z.string().uuid('ID sự cố không hợp lệ') });

export async function registerIncidentRoutes(
  app: FastifyInstance,
  incidentService: IncidentService,
): Promise<void> {
  app.get('/incidents/nearby', async (req, reply) => {
    const query = NearbyIncidentsQuerySchema.parse(req.query);
    const incidents = await incidentService.listNearby(query);
    return reply
      .header('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60')
      .send({ data: incidents, count: incidents.length });
  });

  app.post(
    '/incidents',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '15 minutes',
        },
      },
    },
    async (req, reply) => {
      const input = CreateIncidentSchema.parse(req.body);
      const created = await incidentService.reportIncident(input);
      return reply.status(201).send({ data: created });
    },
  );

  app.post(
    '/incidents/:id/confirm',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '15 minutes',
        },
      },
    },
    async (req, reply) => {
      const { id } = IdParamSchema.parse(req.params);
      const input = ConfirmIncidentSchema.parse(req.body);
      const result = await incidentService.confirmIncident(id, input);
      return reply.status(200).send({ data: result });
    },
  );
}
