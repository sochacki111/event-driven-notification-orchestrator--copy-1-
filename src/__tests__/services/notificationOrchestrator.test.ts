import { NotificationOrchestrator } from '../../services/notificationOrchestrator';
import { UserPreferencesService } from '../../services/userPreferencesService';
import { DndWindowsService } from '../../services/dndWindowsService';
import { Event, UserPreference, DndWindow, NotificationChannel } from '../../types';

// Mock the service classes
jest.mock('../../services/userPreferencesService');
jest.mock('../../services/dndWindowsService');

const MockedUserPreferencesService = UserPreferencesService as jest.MockedClass<typeof UserPreferencesService>;
const MockedDndWindowsService = DndWindowsService as jest.MockedClass<typeof DndWindowsService>;

describe('NotificationOrchestrator', () => {
  let orchestrator: NotificationOrchestrator;
  let mockUserPreferencesService: jest.Mocked<UserPreferencesService>;
  let mockDndWindowsService: jest.Mocked<DndWindowsService>;

  beforeEach(() => {
    mockUserPreferencesService = new MockedUserPreferencesService({} as any) as jest.Mocked<UserPreferencesService>;
    mockDndWindowsService = new MockedDndWindowsService({} as any) as jest.Mocked<DndWindowsService>;
    
    orchestrator = new NotificationOrchestrator(mockUserPreferencesService, mockDndWindowsService);
    jest.clearAllMocks();
  });

  describe('processEvent', () => {
    const mockEvent: Event = {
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
      const mockPreferences: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockUserPreferencesService.getPreference.mockResolvedValueOnce(mockPreferences);
      mockDndWindowsService.isDndActive.mockResolvedValueOnce([]); // No active DND windows

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'PROCESS_NOTIFICATION',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        channels: ['email', 'push']
      });
    });

    it('should return DO_NOT_NOTIFY when user has no preferences', async () => {
      mockUserPreferencesService.getPreference.mockResolvedValueOnce(null);

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'USER_UNSUBSCRIBED'
      });
    });

    it('should return DO_NOT_NOTIFY when notifications are disabled', async () => {
      const mockPreferences: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: false,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockUserPreferencesService.getPreference.mockResolvedValueOnce(mockPreferences);

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'USER_UNSUBSCRIBED'
      });
    });

    it('should return DO_NOT_NOTIFY when no channels are configured', async () => {
      const mockPreferences: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: [] as NotificationChannel[]
      };

      mockUserPreferencesService.getPreference.mockResolvedValueOnce(mockPreferences);
      mockDndWindowsService.isDndActive.mockResolvedValueOnce([]);

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'NO_CHANNELS_CONFIGURED'
      });
    });

    it('should return DO_NOT_NOTIFY when DND is active', async () => {
      const mockPreferences: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      const mockActiveDndWindow: DndWindow = {
        userId: 'usr_abcde',
        windowId: 'dnd_1',
        daysOfWeek: [2], // Tuesday
        startTime: '09:00',
        endTime: '17:00',
        timezone: 'UTC'
      };

      mockUserPreferencesService.getPreference.mockResolvedValueOnce(mockPreferences);
      mockDndWindowsService.isDndActive.mockResolvedValueOnce([mockActiveDndWindow]);

      const result = await orchestrator.processEvent(mockEvent);

      expect(result).toEqual({
        decision: 'DO_NOT_NOTIFY',
        eventId: 'evt_12345',
        userId: 'usr_abcde',
        reason: 'DND_ACTIVE'
      });
    });

    it('should handle errors gracefully', async () => {
      mockUserPreferencesService.getPreference.mockRejectedValueOnce(new Error('Database error'));

      await expect(orchestrator.processEvent(mockEvent)).rejects.toThrow(
        'Failed to process event: Database error'
      );
    });
  });
});