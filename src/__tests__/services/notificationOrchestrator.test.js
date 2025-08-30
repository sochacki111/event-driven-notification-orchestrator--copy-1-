const NotificationOrchestrator = require('../../services/notificationOrchestrator');

// Mock DynamoDB client
const mockDynamodb = {
  send: jest.fn()
};

describe('NotificationOrchestrator', () => {
  let orchestrator;

  beforeEach(() => {
    orchestrator = new NotificationOrchestrator(mockDynamodb);
    jest.clearAllMocks();
  });

  describe('processEvent', () => {
    const mockEvent = {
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

    it('should return PROCESS_NOTIFICATION when all conditions are met', async () => {
      const mockPreferences = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: mockPreferences }) // getUserPreferences
        .mockResolvedValueOnce({ Items: [] }); // isDndActive

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'PROCESS_NOTIFICATION',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        channels: ['email', 'push']
      });
    });

    it('should return DO_NOT_NOTIFY when user has no preferences', async () => {
      mockDynamodb.send
        .mockResolvedValueOnce({ Item: null }); // getUserPreferences

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'NO_PREFERENCES_CONFIGURED'
      });
    });

    it('should return DO_NOT_NOTIFY when notifications are disabled', async () => {
      const mockPreferences = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: false,
        channels: ['email', 'push']
      };

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: mockPreferences }); // getUserPreferences

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'USER_UNSUBSCRIBED'
      });
    });

    it('should return DO_NOT_NOTIFY when no channels are configured', async () => {
      const mockPreferences = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: []
      };

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: mockPreferences }); // getUserPreferences

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'NO_CHANNELS_CONFIGURED'
      });
    });

    it('should return DO_NOT_NOTIFY when DND is active', async () => {
      const mockPreferences = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send
        .mockResolvedValueOnce({ Item: mockPreferences }) // getUserPreferences
        .mockResolvedValueOnce({ Items: [{ 
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }] }); // isDndActive

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'DND_ACTIVE'
      });
    });
  });

  describe('isDndActive', () => {
    it('should return false when no DND windows exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: [] });

      const result = await orchestrator.isDndActive('usr_abcde', '2024-05-28T10:00:00Z');

      expect(result).toBe(false);
    });

    it('should return true when DND window is active', async () => {
      const mockDndWindows = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockDndWindows });

      // Tuesday at 10:00 AM
      const result = await orchestrator.isDndActive('usr_abcde', '2024-05-28T10:00:00Z');

      expect(result).toBe(true);
    });

    it('should return false when DND window is not active', async () => {
      const mockDndWindows = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockDndWindows });

      // Monday at 10:00 AM (not Tuesday)
      const result = await orchestrator.isDndActive('usr_abcde', '2024-05-27T10:00:00Z');

      expect(result).toBe(false);
    });
  });

  describe('isWindowActive', () => {
    it('should handle same-day time ranges correctly', () => {
      const window = {
        daysOfWeek: [2], // Tuesday
        startTime: '09:00',
        endTime: '17:00'
      };

      // Tuesday at 10:00 AM (within range)
      expect(orchestrator.isWindowActive(window, 2, '10:00')).toBe(true);
      
      // Tuesday at 08:00 AM (before range)
      expect(orchestrator.isWindowActive(window, 2, '08:00')).toBe(false);
      
      // Tuesday at 18:00 PM (after range)
      expect(orchestrator.isWindowActive(window, 2, '18:00')).toBe(false);
    });

    it('should handle cross-midnight time ranges correctly', () => {
      const window = {
        daysOfWeek: [2], // Tuesday
        startTime: '22:00',
        endTime: '06:00'
      };

      // Tuesday at 23:00 PM (within range)
      expect(orchestrator.isWindowActive(window, 2, '23:00')).toBe(true);
      
      // Tuesday at 03:00 AM (within range)
      expect(orchestrator.isWindowActive(window, 2, '03:00')).toBe(true);
      
      // Tuesday at 10:00 AM (outside range)
      expect(orchestrator.isWindowActive(window, 2, '10:00')).toBe(false);
    });

    it('should return false for wrong day of week', () => {
      const window = {
        daysOfWeek: [2], // Tuesday
        startTime: '09:00',
        endTime: '17:00'
      };

      // Monday at 10:00 AM
      expect(orchestrator.isWindowActive(window, 1, '10:00')).toBe(false);
    });
  });
});
