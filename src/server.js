const fastify = require('fastify');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const app = fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    prettyPrint: process.env.NODE_ENV === 'development'
  }
});

// Register plugins
app.register(require('./plugins/dynamodb'));
app.register(require('./plugins/validation'));

// Register routes
app.register(require('./routes/events'), { prefix: '/api/v1/events' });
app.register(require('./routes/preferences'), { prefix: '/api/v1/preferences' });
app.register(require('./routes/dndWindows'), { prefix: '/api/v1/dnd-windows' });
app.register(require('./routes/health'), { prefix: '/health' });

// Global error handler
app.setErrorHandler((error, request, reply) => {
  app.log.error(error);
  
  if (error.validation) {
    return reply.status(400).send({
      error: 'Validation Error',
      message: error.message,
      details: error.validation
    });
  }
  
  reply.status(500).send({
    error: 'Internal Server Error',
    message: 'Something went wrong'
  });
});

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 3000;
    const host = process.env.HOST || '0.0.0.0';
    
    await app.listen({ port, host });
    app.log.info(`Server listening on ${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
