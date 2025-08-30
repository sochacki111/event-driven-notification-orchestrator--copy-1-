const UserPreferencesService = require('../services/userPreferencesService');

async function preferencesRoutes(fastify, options) {
  const userPreferencesService = new UserPreferencesService(fastify.dynamodb);

  // POST /api/v1/preferences
  fastify.post('/', {
    schema: {
      body: {
        $ref: 'userPreference'
      },
      response: {
        201: {
          $ref: 'userPreference'
        }
      }
    }
  }, async (request, reply) => {
    try {
      const preference = request.body;
      const result = await userPreferencesService.setPreference(preference);
      return reply.status(201).send(result);
    } catch (error) {
      fastify.log.error('Error setting preference:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to set preference'
      });
    }
  });

  // GET /api/v1/preferences/:userId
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
            $ref: 'userPreference'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId } = request.params;
      const preferences = await userPreferencesService.getUserPreferences(userId);
      return reply.status(200).send(preferences);
    } catch (error) {
      fastify.log.error('Error getting preferences:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get preferences'
      });
    }
  });

  // GET /api/v1/preferences/:userId/:eventType
  fastify.get('/:userId/:eventType', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
      },
      response: {
        200: {
          $ref: 'userPreference'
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
      const { userId, eventType } = request.params;
      const preference = await userPreferencesService.getPreference(userId, eventType);
      
      if (!preference) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Preference not found'
        });
      }
      
      return reply.status(200).send(preference);
    } catch (error) {
      fastify.log.error('Error getting preference:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get preference'
      });
    }
  });

  // PUT /api/v1/preferences/:userId/:eventType
  fastify.put('/:userId/:eventType', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
      },
      body: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          channels: { 
            type: 'array',
            items: { type: 'string', enum: ['email', 'sms', 'push'] },
            minItems: 1
          }
        }
      },
      response: {
        200: {
          $ref: 'userPreference'
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { userId, eventType } = request.params;
      const updates = request.body;
      
      const result = await userPreferencesService.updatePreference(userId, eventType, updates);
      return reply.status(200).send(result);
    } catch (error) {
      fastify.log.error('Error updating preference:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update preference'
      });
    }
  });

  // DELETE /api/v1/preferences/:userId/:eventType
  fastify.delete('/:userId/:eventType', {
    schema: {
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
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
      const { userId, eventType } = request.params;
      const result = await userPreferencesService.deletePreference(userId, eventType);
      return reply.status(200).send(result);
    } catch (error) {
      fastify.log.error('Error deleting preference:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete preference'
      });
    }
  });
}

module.exports = preferencesRoutes;
