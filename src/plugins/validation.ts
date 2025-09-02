import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';
import Joi from 'joi';
import { Event, UserPreference, DndWindow, EventType } from '../types';

async function validationPlugin(fastify: FastifyInstance) {
  // Valid event types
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

  // Event schema
  const eventSchema = Joi.object<Event>({
    eventId: Joi.string().required(),
    userId: Joi.string().required(),
    eventType: Joi.string().valid(...validEventTypes).required(),
    timestamp: Joi.string().isoDate().required(),
    payload: Joi.object().required()
  });

  // User preference schema
  const userPreferenceSchema = Joi.object<UserPreference>({
    userId: Joi.string().required(),
    eventType: Joi.string().valid(...validEventTypes).required(),
    enabled: Joi.boolean().required(),
    channels: Joi.array().items(Joi.string().valid('email', 'sms', 'push')).min(1).required()
  });

  // DND window schema (floating time - always local to user)
  const dndWindowSchema = Joi.object<DndWindow>({
    userId: Joi.string().required(),
    windowId: Joi.string().optional(),
    daysOfWeek: Joi.array().items(Joi.number().min(0).max(6)).min(1).required(),
    startTime: Joi.string().pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
    endTime: Joi.string().pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
    createdAt: Joi.string().isoDate().optional(),
    updatedAt: Joi.string().isoDate().optional()
  });

  // Add schemas to fastify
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

  // Store schemas for use in routes
  fastify.decorate('schemas', {
    event: eventSchema,
    userPreference: userPreferenceSchema,
    dndWindow: dndWindowSchema
  });
}

export default fp(validationPlugin);
