import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { UserPreference, EventType } from '../types';
import { UserPreferencesService } from '../services/userPreferencesService';

interface PreferenceRequest {
  Body: UserPreference;
}

interface PreferenceParams {
  userId: string;
  eventType: EventType;
}

export default async function preferenceRoutes(fastify: FastifyInstance) {
  const userPreferencesService = new UserPreferencesService(fastify.dynamodb);

  // POST /api/v1/preferences
  fastify.post<PreferenceRequest>('/', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['preferences'],
      body: { $ref: 'userPreference' },
      response: {
        201: { $ref: 'userPreference' },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        },
        500: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        }
      }
    }
  }, async (request: FastifyRequest<PreferenceRequest>, reply: FastifyReply) => {
    try {
      const preference = request.body;
      const result = await userPreferencesService.setPreference(preference);
      return reply.status(201).send(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to set preference';
      fastify.log.error(`Error setting preference: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // GET /api/v1/preferences/:userId
  fastify.get<{ Params: { userId: string } }>('/:userId', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['preferences'],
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
          items: { $ref: 'userPreference' }
        },
        500: {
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
      const { userId } = request.params;
      const preferences = await userPreferencesService.getUserPreferences(userId);
      return reply.status(200).send(preferences);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get preferences';
      fastify.log.error(`Error getting preferences: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // GET /api/v1/preferences/:userId/:eventType
  fastify.get<{ Params: PreferenceParams }>('/:userId/:eventType', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['preferences'],
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
      },
      response: {
        200: { $ref: 'userPreference' },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        },
        500: {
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
      const errorMessage = error instanceof Error ? error.message : 'Failed to get preference';
      fastify.log.error(`Error getting preference: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // PUT /api/v1/preferences/:userId/:eventType
  fastify.put<{ Params: PreferenceParams; Body: UserPreference }>('/:userId/:eventType', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['preferences'],
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
      },
      body: { $ref: 'userPreference' },
      response: {
        200: { $ref: 'userPreference' },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        },
        500: {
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
      const preference = { ...request.body, userId, eventType };
      const result = await userPreferencesService.updatePreference(preference);
      return reply.status(200).send(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update preference';
      fastify.log.error(`Error updating preference: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });

  // DELETE /api/v1/preferences/:userId/:eventType
  fastify.delete<{ Params: PreferenceParams }>('/:userId/:eventType', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['preferences'],
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          eventType: { type: 'string' }
        },
        required: ['userId', 'eventType']
      },
      response: {
        204: {
          type: 'null'
        },
        500: {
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
      await userPreferencesService.deletePreference(userId, eventType);
      return reply.status(204).send();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete preference';
      fastify.log.error(`Error deleting preference: ${errorMessage}`);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: errorMessage
      });
    }
  });
}