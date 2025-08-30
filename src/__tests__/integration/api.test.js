const { test, describe, beforeEach, afterEach } = require('@jest/globals');
const fastify = require('fastify');
const request = require('supertest');

// Mock DynamoDB for integration tests
const mockDynamodb = {
  send: jest.fn()
};

// Create a test server instance
const createTestServer = () => {
  const app = fastify({
    logger: false
  });

  // Mock DynamoDB
  app.decorate('dynamodb', mockDynamodb);
  app.decorate('dynamodbClient', {});

  // Register validation plugin first
  app.register(require('../../plugins/validation'));

  // Register routes
  app.register(require('../../routes/events'), { prefix: '/api/v1/events' });
  app.register(require('../../routes/preferences'), { prefix: '/api/v1/preferences' });
  app.register(require('../../routes/dndWindows'), { prefix: '/api/v1/dnd-windows' });
  app.register(require('../../routes/health'), { prefix: '/health' });

  return app;
};

describe('API Integration Tests', () => {
  let app;

  beforeEach(async () => {
    app = createTestServer();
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
      mockDynamodb.send.mockResolvedValueOnce({});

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
      mockDynamodb.send.mockRejectedValueOnce(new Error('Connection failed'));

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
      const event = {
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
      const event = {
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
        reason: 'NO_PREFERENCES_CONFIGURED'
      });
    });

    test('POST /api/v1/events should return DO_NOT_NOTIFY when DND is active', async () => {
      const event = {
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        timestamp: '2024-05-28T10:00:00Z',
        payload: {}
      };

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: { enabled: true, channels: ['email'] } })
        .mockResolvedValueOnce({ Items: [{ 
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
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
      const preference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const response = await request(app.server)
        .post('/api/v1/preferences')
        .send(preference)
        .expect(201);

      expect(response.body).toEqual(preference);
    });

    test('GET /api/v1/preferences/:userId should return user preferences', async () => {
      const mockPreferences = [
        { userId: 'usr_abcde', eventType: 'item_shipped', enabled: true, channels: ['email'] }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockPreferences });

      const response = await request(app.server)
        .get('/api/v1/preferences/usr_abcde')
        .expect(200);

      expect(response.body).toEqual(mockPreferences);
    });

    test('PUT /api/v1/preferences/:userId/:eventType should update preference', async () => {
      const updates = { enabled: false };
      const mockUpdated = { userId: 'usr_abcde', eventType: 'item_shipped', enabled: false, channels: ['email'] };

      mockDynamodb.send.mockResolvedValueOnce({ Attributes: mockUpdated });

      const response = await request(app.server)
        .put('/api/v1/preferences/usr_abcde/item_shipped')
        .send(updates)
        .expect(200);

      expect(response.body).toEqual(mockUpdated);
    });
  });

  describe('DND Windows Endpoints', () => {
    test('POST /api/v1/dnd-windows should create a new DND window', async () => {
      const dndWindow = {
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
        timezone: 'UTC',
        windowId: expect.any(String)
      });
    });

    test('GET /api/v1/dnd-windows/:userId should return user DND windows', async () => {
      const mockWindows = [
        { userId: 'usr_abcde', windowId: 'dnd_1', daysOfWeek: [1], startTime: '22:00', endTime: '06:00', timezone: 'UTC' }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const response = await request(app.server)
        .get('/api/v1/dnd-windows/usr_abcde')
        .expect(200);

      expect(response.body).toEqual(mockWindows);
    });

    test('GET /api/v1/dnd-windows/:userId/status should return DND status', async () => {
      mockDynamodb.send
        .mockResolvedValueOnce({ Items: [] }) // No DND windows
        .mockResolvedValueOnce({ Items: [] });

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
