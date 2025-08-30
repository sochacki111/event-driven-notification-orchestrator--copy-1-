import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { DndWindow, DndStatus } from '../types';
import { DndWindowsService } from '../services/dndWindowsService';

interface DndWindowRequest {
  Body: DndWindow;
}

interface DndWindowParams {
  userId: string;
  windowId: string;
}

export default async function dndWindowRoutes(fastify: FastifyInstance) {
  const dndWindowsService = new DndWindowsService(fastify.dynamodb);

  // POST /api/v1/dnd-windows
  fastify.post<DndWindowRequest>('/', {
    schema: {
      body: { $ref: 'dndWindow' }
    }
  }, async (request: FastifyRequest<DndWindowRequest>, reply: FastifyReply) => {
    try {
      const window = request.body;
      const result = await dndWindowsService.createWindow(window);
      return reply.status(201).send(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create DND window';
      fastify.log.error(`Error creating DND window: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // GET /api/v1/dnd-windows/:userId
  fastify.get<{ Params: { userId: string } }>('/:userId', async (request, reply) => {
    try {
      const { userId } = request.params;
      const windows = await dndWindowsService.getWindows(userId);
      return reply.status(200).send(windows);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get DND windows';
      fastify.log.error(`Error getting DND windows: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // PUT /api/v1/dnd-windows/:userId/:windowId
  fastify.put<{ Params: DndWindowParams; Body: DndWindow }>('/:userId/:windowId', {
    schema: {
      body: { $ref: 'dndWindow' }
    }
  }, async (request, reply) => {
    try {
      const { userId, windowId } = request.params;
      const window = { ...request.body, userId, windowId };
      const result = await dndWindowsService.updateWindow(window);
      return reply.status(200).send(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update DND window';
      fastify.log.error(`Error updating DND window: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // DELETE /api/v1/dnd-windows/:userId/:windowId
  fastify.delete<{ Params: DndWindowParams }>('/:userId/:windowId', async (request, reply) => {
    try {
      const { userId, windowId } = request.params;
      await dndWindowsService.deleteWindow(userId, windowId);
      return reply.status(204).send();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete DND window';
      fastify.log.error(`Error deleting DND window: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // GET /api/v1/dnd-windows/:userId/status
  fastify.get<{ Params: { userId: string } }>('/:userId/status', async (request, reply) => {
    try {
      const { userId } = request.params;
      const activeWindows = await dndWindowsService.isDndActive(userId);
      
      const status: DndStatus = {
        userId,
        isDndActive: activeWindows.length > 0,
        activeWindows
      };
      
      return reply.status(200).send(status);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to check DND status';
      fastify.log.error(`Error checking DND status: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });
}
