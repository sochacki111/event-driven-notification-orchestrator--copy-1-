import { FastifyInstance, FastifyReply } from 'fastify';
import { ListTablesCommand } from '@aws-sdk/client-dynamodb';
import { HealthResponse, ReadyResponse } from '../types';

export default async function healthRoutes(fastify: FastifyInstance) {
  // GET /health
  fastify.get('/', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['health'],
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['healthy', 'unhealthy'] },
            timestamp: { type: 'string', format: 'date-time' },
            service: { type: 'string' },
            version: { type: 'string' }
          }
        }
      }
    }
  }, async (_request, reply: FastifyReply) => { // _request to ignore unused parameter
    const response: HealthResponse = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'notification-orchestrator',
      version: '1.0.0'
    };

    return reply.status(200).send(response);
  });

  // GET /health/ready
  fastify.get('/ready', {
    schema: {
      // @ts-ignore: tags property is valid for OpenAPI but not in FastifySchema type
      tags: ['health'],
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['ready', 'not ready'] },
            timestamp: { type: 'string', format: 'date-time' },
            database: { type: 'string', enum: ['connected', 'disconnected'] }
          }
        },
        503: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['ready', 'not ready'] },
            timestamp: { type: 'string', format: 'date-time' },
            database: { type: 'string', enum: ['connected', 'disconnected'] },
            error: { type: 'string' }
          }
        }
      }
    }
  }, async (_request, reply: FastifyReply) => { // _request to ignore unused parameter
    try {
      // Check DynamoDB connection using ListTablesCommand
      await fastify.dynamodbClient.send(new ListTablesCommand({}));

      const response: ReadyResponse = {
        status: 'ready',
        timestamp: new Date().toISOString(),
        database: 'connected'
      };

      return reply.status(200).send(response);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Database connection failed';
      fastify.log.error(`Health check failed: ${errorMessage}`);

      const response: ReadyResponse = {
        status: 'not ready',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: errorMessage
      };

      return reply.status(503).send(response);
    }
  });
}