import fastify, { FastifyInstance } from 'fastify';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app: FastifyInstance = fastify({
  logger: {
    level: process.env['LOG_LEVEL'] || 'info'
  }
});

// Register plugins
app.register(import('./plugins/dynamodb'));
app.register(import('./plugins/validation'));
app.register(import('./plugins/swagger'));

// Register routes
app.register(import('./routes/events'), { prefix: '/api/v1/events' });
app.register(import('./routes/preferences'), { prefix: '/api/v1/preferences' });
app.register(import('./routes/dndWindows'), { prefix: '/api/v1/dnd-windows' });
app.register(import('./routes/health'), { prefix: '/health' });

// Global error handler
app.setErrorHandler((error, _request, reply) => {
  app.log.error(error);
  reply.status(500).send({
    error: 'Internal Server Error',
    message: error.message
  });
});

// Start server
const start = async () => {
  try {
    const port = parseInt(process.env['PORT'] || '3000');
    const host = process.env['HOST'] || '0.0.0.0';
    
    await app.listen({ port, host });
    app.log.info(`Server listening on ${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
