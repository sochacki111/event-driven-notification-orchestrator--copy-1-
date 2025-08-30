const { ListTablesCommand } = require('@aws-sdk/client-dynamodb');

async function healthRoutes(fastify, options) {
  // GET /health
  fastify.get('/', async (request, reply) => {
    return reply.status(200).send({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'notification-orchestrator',
      version: '1.0.0'
    });
  });

  // GET /health/ready
  fastify.get('/ready', async (request, reply) => {
    try {
      // Check DynamoDB connection using ListTablesCommand
      await fastify.dynamodbClient.send(new ListTablesCommand({}));
      
      return reply.status(200).send({
        status: 'ready',
        timestamp: new Date().toISOString(),
        database: 'connected'
      });
    } catch (error) {
      fastify.log.error('Health check failed:', error);
      return reply.status(503).send({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error.message
      });
    }
  });
}

module.exports = healthRoutes;
