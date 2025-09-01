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
app.setErrorHandler((error: any, _request, reply) => {
  // Handle validation errors with 400 status
  if (error.statusCode === 400 || error.code === 'FST_ERR_VALIDATION') {
    app.log.warn(error);
    return reply.status(400).send({
      error: 'Bad Request',
      message: error.message,
      details: error.validation || undefined
    });
  }
  
  // Handle other client errors (4xx)
  if (error.statusCode >= 400 && error.statusCode < 500) {
    app.log.warn(error);
    return reply.status(error.statusCode).send({
      error: error.name || 'Client Error',
      message: error.message
    });
  }

  // Handle server errors (5xx)
  app.log.error(error);
  return reply.status(error.statusCode || 500).send({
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
