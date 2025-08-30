const UserPreferencesService = require('../../services/userPreferencesService');

// Mock DynamoDB client
const mockDynamodb = {
  send: jest.fn()
};

describe('UserPreferencesService', () => {
  let service;

  beforeEach(() => {
    service = new UserPreferencesService(mockDynamodb);
    jest.clearAllMocks();
  });

  describe('setPreference', () => {
    it('should create a new preference with timestamps', async () => {
      const preference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.setPreference(preference);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'UserPreferences',
            Item: expect.objectContaining({
              ...preference,
              createdAt: expect.any(String),
              updatedAt: expect.any(String)
            })
          }
        })
      );

      expect(result).toEqual(preference);
    });

    it('should handle errors gracefully', async () => {
      const preference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      await expect(service.setPreference(preference)).rejects.toThrow(
        'Error setting user preference: DynamoDB error'
      );
    });
  });

  describe('getPreference', () => {
    it('should retrieve a preference by userId and eventType', async () => {
      const mockPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: true,
        channels: ['email', 'push']
      };

      mockDynamodb.send.mockResolvedValueOnce({ Item: mockPreference });

      const result = await service.getPreference('usr_abcde', 'item_shipped');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'UserPreferences',
            Key: {
              userId: 'usr_abcde',
              eventType: 'item_shipped'
            }
          }
        })
      );

      expect(result).toEqual(mockPreference);
    });

    it('should return null when preference not found', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Item: null });

      const result = await service.getPreference('usr_abcde', 'item_shipped');

      expect(result).toBeNull();
    });
  });

  describe('getUserPreferences', () => {
    it('should retrieve all preferences for a user', async () => {
      const mockPreferences = [
        {
          userId: 'usr_abcde',
          eventType: 'item_shipped',
          enabled: true,
          channels: ['email', 'push']
        },
        {
          userId: 'usr_abcde',
          eventType: 'invoice_generated',
          enabled: false,
          channels: ['email']
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockPreferences });

      const result = await service.getUserPreferences('usr_abcde');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'UserPreferences',
            KeyConditionExpression: 'userId = :userId',
            ExpressionAttributeValues: {
              ':userId': 'usr_abcde'
            }
          }
        })
      );

      expect(result).toEqual(mockPreferences);
    });

    it('should return empty array when no preferences exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: null });

      const result = await service.getUserPreferences('usr_abcde');

      expect(result).toEqual([]);
    });
  });

  describe('updatePreference', () => {
    it('should update an existing preference', async () => {
      const updates = {
        enabled: false,
        channels: ['email']
      };

      const mockUpdatedPreference = {
        userId: 'usr_abcde',
        eventType: 'item_shipped',
        enabled: false,
        channels: ['email'],
        updatedAt: '2024-05-28T10:00:00Z'
      };

      mockDynamodb.send.mockResolvedValueOnce({ Attributes: mockUpdatedPreference });

      const result = await service.updatePreference('usr_abcde', 'item_shipped', updates);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'UserPreferences',
            Key: {
              userId: 'usr_abcde',
              eventType: 'item_shipped'
            },
            UpdateExpression: expect.stringContaining('SET'),
            ExpressionAttributeNames: expect.objectContaining({
              '#enabled': 'enabled',
              '#channels': 'channels',
              '#updatedAt': 'updatedAt'
            }),
            ExpressionAttributeValues: expect.objectContaining({
              ':enabled': false,
              ':channels': ['email'],
              ':updatedAt': expect.any(String)
            }),
            ReturnValues: 'ALL_NEW'
          }
        })
      );

      expect(result).toEqual(mockUpdatedPreference);
    });

    it('should always update the updatedAt timestamp', async () => {
      const updates = {
        enabled: true
      };

      mockDynamodb.send.mockResolvedValueOnce({ Attributes: {} });

      await service.updatePreference('usr_abcde', 'item_shipped', updates);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            UpdateExpression: expect.stringContaining('#updatedAt = :updatedAt'),
            ExpressionAttributeNames: expect.objectContaining({
              '#updatedAt': 'updatedAt'
            }),
            ExpressionAttributeValues: expect.objectContaining({
              ':updatedAt': expect.any(String)
            })
          })
        })
      );
    });
  });

  describe('deletePreference', () => {
    it('should delete a preference', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.deletePreference('usr_abcde', 'item_shipped');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'UserPreferences',
            Key: {
              userId: 'usr_abcde',
              eventType: 'item_shipped'
            }
          }
        })
      );

      expect(result).toEqual({ success: true });
    });
  });
});
