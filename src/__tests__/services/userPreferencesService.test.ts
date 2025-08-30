import { UserPreferencesService } from '../../services/userPreferencesService';
import { UserPreference, NotificationChannel } from '../../types';
import { PutCommand, GetCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

// Mock DynamoDB client with proper typing
const mockDynamodb = {
  send: jest.fn()
} as any; // Using any to bypass strict typing for test mocks

describe('UserPreferencesService', () => {
  let service: UserPreferencesService;

  beforeEach(() => {
    service = new UserPreferencesService(mockDynamodb);
    jest.clearAllMocks();
  });

  describe('setPreference', () => {
    it('should create a new preference', async () => {
      const preference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.setPreference(preference);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual(preference);
    });

    it('should handle errors gracefully', async () => {
      const preference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockDynamodb.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      await expect(service.setPreference(preference)).rejects.toThrow('DynamoDB error');
    });
  });

  describe('getPreference', () => {
    it('should retrieve a preference by userId and eventType', async () => {
      const mockPreference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({ Item: mockPreference });

      const result = await service.getPreference('usr_abcde', 'item_shipped');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(GetCommand)
      );

      expect(result).toEqual(mockPreference);
    });

    it('should return null when preference not found', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Item: undefined });

      const result = await service.getPreference('usr_abcde', 'item_shipped');

      expect(result).toBeNull();
    });
  });

  describe('getUserPreferences', () => {
    it('should retrieve all preferences for a user', async () => {
      const mockPreferences: UserPreference[] = [
        {
          userId: 'usr_abcde',
          eventType: 'item_shipped',
          enabled: true,
          channels: ['email', 'push'] as NotificationChannel[]
        },
        {
          userId: 'usr_abcde',
          eventType: 'invoice_generated',
          enabled: false,
          channels: ['email'] as NotificationChannel[]
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockPreferences });

      const result = await service.getUserPreferences('usr_abcde');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(QueryCommand)
      );

      expect(result).toEqual(mockPreferences);
    });

    it('should return empty array when no preferences exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: undefined });

      const result = await service.getUserPreferences('usr_abcde');

      expect(result).toEqual([]);
    });
  });

  describe('updatePreference', () => {
    it('should update an existing preference', async () => {
      const preference: UserPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: false,
        channels: ['email'] as NotificationChannel[]
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.updatePreference(preference);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual(preference);
    });
  });

  describe('deletePreference', () => {
    it('should delete a preference', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      await service.deletePreference('usr_abcde', 'item_shipped');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(DeleteCommand)
      );
    });
  });
});