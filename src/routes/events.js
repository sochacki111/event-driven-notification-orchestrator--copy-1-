const NotificationOrchestrator = require('../services/notificationOrchestrator');

async function eventsRoutes(fastify, options) {
  const notificationOrchestrator = new NotificationOrchestrator(fastify.dynamodb);

  // POST /api/v1/events
  fastify.post('/', {
    schema: {
      body: {
        $ref: 'event'
      },
      response: {
        200: {
          type: 'object',
          properties: {
            decision: { type: 'string', enum: ['DO_NOT_NOTIFY'] },
            eventId: { type: 'string' },
            userId: { type: 'string' },
            reason: { type: 'string' }
          },
          required: ['decision', 'eventId', 'userId', 'reason']
        },
        202: {
          type: 'object',
          properties: {
            decision: { type: 'string', enum: ['PROCESS_NOTIFICATION'] },
            eventId: { type: 'string' },
            userId: { type: 'string' },
            channels: { 
              type: 'array',
              items: { type: 'string', enum: ['email', 'sms', 'push'] }
            }
          },
          required: ['decision', 'eventId', 'userId', 'channels']
        }
      }
    }
  }, async (request, reply) => {
    try {
      const event = request.body;
      
      // Validate event timestamp
      const eventDate = new Date(event.timestamp);
      if (isNaN(eventDate.getTime())) {
        return reply.status(400).send({
          error: 'Invalid timestamp format',
          message: 'Timestamp must be a valid ISO 8601 date string'
        });
      }

      // Process the event and get notification decision
      const decision = await notificationOrchestrator.processEvent(event);
      
      // Return appropriate response based on decision
      if (decision.decision === 'PROCESS_NOTIFICATION') {
        return reply.status(202).send(decision);
      } else {
        return reply.status(200).send(decision);
      }
    } catch (error) {
      fastify.log.error('Error processing event:', error);
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Failed to process event'
      });
    }
  });
}

module.exports = eventsRoutes;
