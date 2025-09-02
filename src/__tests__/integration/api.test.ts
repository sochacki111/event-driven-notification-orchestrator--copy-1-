import { test, describe, beforeEach, afterEach } from '@jest/globals';
import fastify, { FastifyInstance } from 'fastify';
import request from 'supertest';
import { Event, UserPreference, DndWindow, NotificationChannel } from '../../types';

// Mock DynamoDB for integration tests
const mockDynamodb = {
  send: jest.fn()
} as any; // Using any to bypass strict typing for test mocks

const mockDynamodbClient = {
  send: jest.fn()
} as any; // Using any to bypass strict typing for test mocks

// Create a test server instance
const createTestServer = async (): Promise<FastifyInstance> => {
  const app = fastify({
    logger: false
  });

  // Mock DynamoDB - using any to bypass strict typing for tests
  app.decorate('dynamodb', mockDynamodb);
  app.decorate('dynamodbClient', mockDynamodbClient);

  // Register validation plugin first
  await app.register(import('../../plugins/validation'));

  // Register routes
  await app.register(import('../../routes/events'), { prefix: '/api/v1/events' });
  await app.register(import('../../routes/preferences'), { prefix: '/api/v1/preferences' });
  await app.register(import('../../routes/dndWindows'), { prefix: '/api/v1/dnd-windows' });
  await app.register(import('../../routes/health'), { prefix: '/health' });

  return app;
};

describe('API Integration Tests', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await createTestServer();
    await app.ready();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('Health Endpoints', () => {
    test('GET /health should return healthy status', async () => {
      const response = await request(app.server)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'healthy',
        timestamp: expect.any(String),
        service: 'notification-orchestrator',
        version: '1.0.0'
      });
    });

    test('GET /health/ready should return ready status when DB is connected', async () => {
      mockDynamodbClient.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .get('/health/ready')
        .expect(200);

      expect(response.body).toEqual({
        status: 'ready',
        timestamp: expect.any(String),
        database: 'connected'
      });
    });

    test('GET /health/ready should return not ready when DB is disconnected', async () => {
      mockDynamodbClient.send.mockRejectedValueOnce(new Error('Connection failed'));

      const response = await request(app.server)
        .get('/health/ready')
        .expect(503);

      expect(response.body).toEqual({
        status: 'not ready',
        timestamp: expect.any(String),
        database: 'disconnected',
        error: 'Connection failed'
      });
    });
  });

  describe('Events Endpoint', () => {
    test('POST /api/v1/events should return PROCESS_NOTIFICATION when all conditions are met', async () => {
      const event: Event = {
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        timestamp: '2024-05-28T10:00:00Z',
        payload: {
          orderId: 'ord_67890',
          shippingCarrier: 'Federal Express',
          trackingNumber: 'FX123456789'
        }
      };

      // Mock successful preference lookup and no DND
      mockDynamodb.send
        .mockResolvedValueOnce({ Item: { enabled: true, channels: ['email', 'push'] } })
        .mockResolvedValueOnce({ Items: [] });

      const response = await request(app.server)
        .post('/api/v1/events')
        .send(event)
        .expect(202);

      expect(response.body).toEqual({
        decision: 'PROCESS_NOTIFICATION',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        channels: ['email', 'push']
      });
    });

    test('POST /api/v1/events should return DO_NOT_NOTIFY when user has no preferences', async () => {
      const event: Event = {
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        timestamp: '2024-05-28T10:00:00Z',
        payload: {}
      };

      mockDynamodb.send.mockResolvedValueOnce({ Item: null });

      const response = await request(app.server)
        .post('/api/v1/events')
        .send(event)
        .expect(200);

      expect(response.body).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'USER_UNSUBSCRIBED'
      });
    });

    test('POST /api/v1/events should return DO_NOT_NOTIFY when DND is active', async () => {
      const event: Event = {
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        timestamp: '2024-05-28T10:00:00Z',
        payload: {}
      };

      // Mock current time to be Tuesday 10:00 AM UTC (within DND window)
      const originalDate = Date;
      const mockDate = new Date('2024-05-28T10:00:00Z'); // Tuesday
      global.Date = class extends originalDate {
        constructor() {
          super();
          return mockDate;
        }
        static override now() {
          return mockDate.getTime();
        }
        override getUTCDay() {
          return 2; // Tuesday
        }
        override getUTCHours() {
          return 10;
        }
        override getUTCMinutes() {
          return 0;
        }
      } as any;

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: { enabled: true, channels: ['email'] } })
        .mockResolvedValueOnce({ Items: [{ 
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00',
  
        }] });

      const response = await request(app.server)
        .post('/api/v1/events')
        .send(event)
        .expect(200);

      expect(response.body).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'DND_ACTIVE'
      });

      // Restore original Date
      global.Date = originalDate;
    });

    test('POST /api/v1/events should return 400 for invalid timestamp', async () => {
      const event = {
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        timestamp: 'invalid-timestamp',
        payload: {}
      };

      await request(app.server)
        .post('/api/v1/events')
        .send(event)
        .expect(400);
    });
  });

  describe('Preferences Endpoints', () => {
    test('POST /api/v1/preferences should create a new preference', async () => {
      const preference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .post('/api/v1/preferences')
        .send(preference)
        .expect(201);

      expect(response.body).toEqual(preference);
    });

    test('GET /api/v1/preferences/:userId should return user preferences', async () => {
      const mockPreferences: UserPreference[] = [
        { userId: 'usr_abcde', eventType: 'item_shipped', enabled: true, channels: ['email'] as NotificationChannel[] }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockPreferences });

      const response = await request(app.server)
        .get('/api/v1/preferences/usr_abcde')
        .expect(200);

      expect(response.body).toEqual(mockPreferences);
    });

    test('GET /api/v1/preferences/:userId/:eventType should return specific preference', async () => {
      const mockPreference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({ Item: mockPreference });

      const response = await request(app.server)
        .get('/api/v1/preferences/usr_abcde/item_shipped')
        .expect(200);

      expect(response.body).toEqual(mockPreference);
    });

    test('GET /api/v1/preferences/:userId/:eventType should return 404 when not found', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Item: null });

      await request(app.server)
        .get('/api/v1/preferences/usr_abcde/nonexistent')
        .expect(404);
    });

    test('PUT /api/v1/preferences/:userId/:eventType should update preference', async () => {
      const preference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: false,
        channels: ['email'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .put('/api/v1/preferences/usr_abcde/item_shipped')
        .send(preference)
        .expect(200);

      expect(response.body).toEqual(preference);
    });

    test('DELETE /api/v1/preferences/:userId/:eventType should delete preference', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      await request(app.server)
        .delete('/api/v1/preferences/usr_abcde/item_shipped')
        .expect(204);
    });
  });

  describe('DND Windows Endpoints', () => {
    test('POST /api/v1/dnd-windows should create a new DND window', async () => {
      const dndWindow: Omit<DndWindow, 'windowId'> = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00'

      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .post('/api/v1/dnd-windows')
        .send(dndWindow)
        .expect(201);

      expect(response.body).toEqual({
        ...dndWindow,
        windowId: expect.any(String),
        createdAt: expect.any(String),
        updatedAt: expect.any(String)
      });
    });

    test('GET /api/v1/dnd-windows/:userId should return user DND windows', async () => {
      const mockWindows: DndWindow[] = [
        { 
          userId: 'usr_abcde', 
          windowId: 'dnd_1', 
          daysOfWeek: [1], 
          startTime: '22:00', 
          endTime: '06:00' 
   
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const response = await request(app.server)
        .get('/api/v1/dnd-windows/usr_abcde')
        .expect(200);

      expect(response.body).toEqual(mockWindows);
    });

    test('PUT /api/v1/dnd-windows/:userId/:windowId should update DND window', async () => {
      const dndWindow: DndWindow = {
        userId: 'usr_abcde',
        windowId: 'dnd_1',
        daysOfWeek: [1, 2, 3, 4],
        startTime: '21:00',
        endTime: '06:00'

      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .put('/api/v1/dnd-windows/usr_abcde/dnd_1')
        .send(dndWindow)
        .expect(200);

      expect(response.body).toEqual({
        ...dndWindow,
        updatedAt: expect.any(String)
      });
    });

    test('DELETE /api/v1/dnd-windows/:userId/:windowId should delete DND window', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      await request(app.server)
        .delete('/api/v1/dnd-windows/usr_abcde/dnd_1')
        .expect(204);
    });

    test('GET /api/v1/dnd-windows/:userId/status should return DND status', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: [] }); // No DND windows

      const response = await request(app.server)
        .get('/api/v1/dnd-windows/usr_abcde/status')
        .expect(200);

      expect(response.body).toEqual({
        userId: 'usr_abcde',
        isDndActive: false,
        activeWindows: []
      });
    });
  });
});