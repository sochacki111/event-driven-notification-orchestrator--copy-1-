const DndWindowsService = require('../services/dndWindowsService');

async function dndWindowsRoutes(fastify, options) {
  const dndWindowsService = new DndWindowsService(fastify.dynamodb);

  // POST /api/v1/dnd-windows
  fastify.post('/', {
    schema: {
      body: {
        $ref: 'dndWindow'
      },
      response: {
        201: {
          $ref: 'dndWindow'
        }
      }
    }
  }, async (request, reply) => {
    try {
      const dndWindow = request.body;
      const result = await dndWindowsService.createDndWindow(dndWindow);
      return reply.status(201).send(result);
    } catch (error) {
      fastify.log.error('Error creating DND window:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create DND window'
      });
    }
  });

  // GET /api/v1/dnd-windows/:userId
  fastify.get('/:userId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' }
        },
        required: ['userId']
      },
      response: {
        200: {
          type: 'array',
          items: {
            $ref: 'dndWindow'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId } = request.params;
      const dndWindows = await dndWindowsService.getUserDndWindows(userId);
      return reply.status(200).send(dndWindows);
    } catch (error) {
      fastify.log.error('Error getting DND windows:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get DND windows'
      });
    }
  });

  // GET /api/v1/dnd-windows/:userId/:windowId
  fastify.get('/:userId/:windowId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          windowId: { type: 'string' }
        },
        required: ['userId', 'windowId']
      },
      response: {
        200: {
          $ref: 'dndWindow'
        },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId, windowId } = request.params;
      const dndWindow = await dndWindowsService.getDndWindow(userId, windowId);
      
      if (!dndWindow) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'DND window not found'
        });
      }
      
      return reply.status(200).send(dndWindow);
    } catch (error) {
      fastify.log.error('Error getting DND window:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get DND window'
      });
    }
  });

  // PUT /api/v1/dnd-windows/:userId/:windowId
  fastify.put('/:userId/:windowId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          windowId: { type: 'string' }
        },
        required: ['userId', 'windowId']
      },
      body: {
        type: 'object',
        properties: {
          daysOfWeek: { 
            type: 'array',
            items: { type: 'number', minimum: 0, maximum: 6 },
            minItems: 1
          },
          startTime: { type: 'string', pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' },
          endTime: { type: 'string', pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' },
          timezone: { type: 'string' }
        }
      },
      response: {
        200: {
          $ref: 'dndWindow'
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId, windowId } = request.params;
      const updates = request.body;
      
      const result = await dndWindowsService.updateDndWindow(userId, windowId, updates);
      return reply.status(200).send(result);
    } catch (error) {
      fastify.log.error('Error updating DND window:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update DND window'
      });
    }
  });

  // DELETE /api/v1/dnd-windows/:userId/:windowId
  fastify.delete('/:userId/:windowId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          windowId: { type: 'string' }
        },
        required: ['userId', 'windowId']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId, windowId } = request.params;
      const result = await dndWindowsService.deleteDndWindow(userId, windowId);
      return reply.status(200).send(result);
    } catch (error) {
      fastify.log.error('Error deleting DND window:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete DND window'
      });
    }
  });

  // GET /api/v1/dnd-windows/:userId/status
  fastify.get('/:userId/status', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' }
        },
        required: ['userId']
      },
      querystring: {
        type: 'object',
        properties: {
          timestamp: { type: 'string', format: 'date-time' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
            isDndActive: { type: 'boolean' },
            activeWindows: { 
              type: 'array',
              items: { type: 'string' }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId } = request.params;
      const { timestamp } = request.query;
      
      const checkTime = timestamp || new Date().toISOString();
      const isDndActive = await dndWindowsService.isDndActive(userId, checkTime);
      
      // Get active windows if DND is active
      let activeWindows = [];
      if (isDndActive) {
        const allWindows = await dndWindowsService.getUserDndWindows(userId);
        const checkDate = new Date(checkTime);
        const checkDay = checkDate.getUTCDay();
        const checkTimeStr = checkDate.toTimeString().slice(0, 5);
        
        activeWindows = allWindows
          .filter(window => dndWindowsService.isWindowActive(window, checkDay, checkTimeStr))
          .map(window => window.windowId);
      }
      
      return reply.status(200).send({
        userId,
        isDndActive,
        activeWindows
      });
    } catch (error) {
      fastify.log.error('Error checking DND status:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to check DND status'
      });
    }
  });
}

module.exports = dndWindowsRoutes;
