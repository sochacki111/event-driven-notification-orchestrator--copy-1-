import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';

async function swaggerPlugin(fastify: FastifyInstance) {
  // Register Swagger for OpenAPI spec generation
  await fastify.register(require('@fastify/swagger'), {
    openapi: {
      openapi: '3.0.0',
      info: {
        title: 'Event-Driven Notification Orchestrator API',
        description: 'A microservice for orchestrating notifications based on user preferences and Do Not Disturb windows',
        version: '1.0.0',
        contact: {
          name: 'API Support',
          email: 'support@example.com'
        },
        license: {
          name: 'MIT',
          url: 'https://opensource.org/licenses/MIT'
        }
      },
      servers: [
        {
          url: 'http://localhost:3000',
          description: 'Development server'
        }
      ],
      tags: [
        { name: 'events', description: 'Event processing endpoints' },
        { name: 'preferences', description: 'User preference management' },
        { name: 'dnd-windows', description: 'Do Not Disturb window management' },
        { name: 'health', description: 'Health check endpoints' }
      ]
    }
  });

  // Register Swagger UI for interactive documentation
  await fastify.register(require('@fastify/swagger-ui'), {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false
    },
    staticCSP: true,
    transformStaticCSP: (header: string) => header,
    transformSpecification: (swaggerObject: any) => {
      return swaggerObject;
    },
    transformSpecificationClone: true
  });
}

export default fp(swaggerPlugin, {
  name: 'swagger'
});