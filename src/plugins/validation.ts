import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';
import { EventType } from '../types';

async function validationPlugin(fastify: FastifyInstance) {
  
  const validEventTypes: EventType[] = [
    'item_shipped',
    'invoice_generated', 
    'new_feature_announcement',
    'security_alert',
    'payment_completed',
    'account_updated',
    'order_cancelled',
    'subscription_renewed'
  ];

  
  fastify.addSchema({
    $id: 'event',
    type: 'object',
    properties: {
      eventId: { type: 'string' },
      userId: { type: 'string' },
      eventType: { type: 'string', enum: validEventTypes },
      timestamp: { type: 'string', format: 'date-time' },
      payload: { type: 'object' }
    },
    required: ['eventId', 'userId', 'eventType', 'timestamp', 'payload']
  });

  fastify.addSchema({
    $id: 'userPreference',
    type: 'object',
    properties: {
      userId: { type: 'string' },
      eventType: { type: 'string', enum: validEventTypes },
      enabled: { type: 'boolean' },
      channels: {
        type: 'array',
        items: { type: 'string', enum: ['email', 'sms', 'push'] },
        minItems: 1
      }
    },
    required: ['userId', 'eventType', 'enabled', 'channels']
  });

  fastify.addSchema({
    $id: 'dndWindow',
    type: 'object',
    properties: {
      userId: { type: 'string' },
      windowId: { type: 'string' },
      daysOfWeek: {
        type: 'array',
        items: { type: 'number', minimum: 0, maximum: 6 },
        minItems: 1
      },
      startTime: { type: 'string', pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' },
      endTime: { type: 'string', pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' }
    },
    required: ['userId', 'daysOfWeek', 'startTime', 'endTime']
  });

  
  // Fastify automatically handles JSON Schema validation for routes
  // The schemas are now available for route validation via the schema property
  // No need for manual validation functions as Fastify handles this automatically
}

export default fp(validationPlugin);
