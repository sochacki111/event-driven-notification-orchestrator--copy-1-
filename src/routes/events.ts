import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { Event, EventDecision } from '../types';
import { NotificationOrchestrator } from '../services/notificationOrchestrator';
import { UserPreferencesService } from '../services/userPreferencesService';
import { DndWindowsService } from '../services/dndWindowsService';

interface EventRequest {
  Body: Event;
}

export default async function eventRoutes(fastify: FastifyInstance) {
  const userPreferencesService = new UserPreferencesService(fastify.dynamodb);
  const dndWindowsService = new DndWindowsService(fastify.dynamodb);
  const orchestrator = new NotificationOrchestrator(userPreferencesService, dndWindowsService);

  // POST /api/v1/events
  fastify.post<EventRequest>('/', {
    schema: {
      body: { $ref: 'event' }
    }
  }, async (request: FastifyRequest<EventRequest>, reply: FastifyReply) => {
    try {
      const event = request.body;
      const decision: EventDecision = await orchestrator.processEvent(event);

      if (decision.decision === 'PROCESS_NOTIFICATION') {
        return reply.status(202).send(decision);
      } else {
        return reply.status(200).send(decision);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to process event';
      fastify.log.error(`Error processing event: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });
}
