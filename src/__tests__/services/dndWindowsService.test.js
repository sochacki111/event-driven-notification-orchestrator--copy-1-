const DndWindowsService = require('../../services/dndWindowsService');

// Mock DynamoDB client
const mockDynamodb = {
  send: jest.fn()
};

describe('DndWindowsService', () => {
  let service;

  beforeEach(() => {
    service = new DndWindowsService(mockDynamodb);
    jest.clearAllMocks();
  });

  describe('createDndWindow', () => {
    it('should create a new DND window with generated windowId', async () => {
      const dndWindow = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3], // Monday, Tuesday, Wednesday
        startTime: '22:00',
        endTime: '06:00',
        timezone: 'UTC'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.createDndWindow(dndWindow);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'DoNotDisturbWindows',
            Item: expect.objectContaining({
              ...dndWindow,
              windowId: expect.any(String),
              createdAt: expect.any(String),
              updatedAt: expect.any(String)
            })
          }
        })
      );

      expect(result).toEqual({
        ...dndWindow,
        windowId: expect.any(String)
      });
    });

    it('should use provided windowId if present', async () => {
      const dndWindow = {
        userId: 'usr_abcde',
        windowId: 'custom_window_id',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.createDndWindow(dndWindow);

      expect(result.windowId).toBe('custom_window_id');
    });
  });

  describe('getDndWindow', () => {
    it('should retrieve a DND window by userId and windowId', async () => {
      const mockWindow = {
        userId: 'usr_abcde',
        windowId: 'dnd_1',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00'
      };

      mockDynamodb.send.mockResolvedValueOnce({ Item: mockWindow });

      const result = await service.getDndWindow('usr_abcde', 'dnd_1');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'DoNotDisturbWindows',
            Key: {
              userId: 'usr_abcde',
              windowId: 'dnd_1'
            }
          }
        })
      );

      expect(result).toEqual(mockWindow);
    });
  });

  describe('getUserDndWindows', () => {
    it('should retrieve all DND windows for a user', async () => {
      const mockWindows = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [1, 2, 3],
          startTime: '22:00',
          endTime: '06:00'
        },
        {
          userId: 'usr_abcde',
          windowId: 'dnd_2',
          daysOfWeek: [0], // Sunday
          startTime: '00:00',
          endTime: '23:59'
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.getUserDndWindows('usr_abcde');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'DoNotDisturbWindows',
            KeyConditionExpression: 'userId = :userId',
            ExpressionAttributeValues: {
              ':userId': 'usr_abcde'
            }
          }
        })
      );

      expect(result).toEqual(mockWindows);
    });
  });

  describe('updateDndWindow', () => {
    it('should update an existing DND window', async () => {
      const updates = {
        daysOfWeek: [1, 2, 3, 4], // Monday through Thursday
        startTime: '21:00'
      };

      const mockUpdatedWindow = {
        userId: 'usr_abcde',
        windowId: 'dnd_1',
        daysOfWeek: [1, 2, 3, 4],
        startTime: '21:00',
        endTime: '06:00',
        updatedAt: '2024-05-28T10:00:00Z'
      };

      mockDynamodb.send.mockResolvedValueOnce({ Attributes: mockUpdatedWindow });

      const result = await service.updateDndWindow('usr_abcde', 'dnd_1', updates);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'DoNotDisturbWindows',
            Key: {
              userId: 'usr_abcde',
              windowId: 'dnd_1'
            },
            UpdateExpression: expect.stringContaining('SET'),
            ExpressionAttributeNames: expect.objectContaining({
              '#daysOfWeek': 'daysOfWeek',
              '#startTime': 'startTime',
              '#updatedAt': 'updatedAt'
            }),
            ExpressionAttributeValues: expect.objectContaining({
              ':daysOfWeek': [1, 2, 3, 4],
              ':startTime': '21:00',
              ':updatedAt': expect.any(String)
            }),
            ReturnValues: 'ALL_NEW'
          }
        })
      );

      expect(result).toEqual(mockUpdatedWindow);
    });
  });

  describe('deleteDndWindow', () => {
    it('should delete a DND window', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.deleteDndWindow('usr_abcde', 'dnd_1');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.objectContaining({
          input: {
            TableName: 'DoNotDisturbWindows',
            Key: {
              userId: 'usr_abcde',
              windowId: 'dnd_1'
            }
          }
        })
      );

      expect(result).toEqual({ success: true });
    });
  });

  describe('isDndActive', () => {
    it('should return false when no DND windows exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: [] });

      const result = await service.isDndActive('usr_abcde', '2024-05-28T10:00:00Z');

      expect(result).toBe(false);
    });

    it('should return true when a DND window is active', async () => {
      const mockWindows = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      // Mock the getUserDndWindows call
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      // Tuesday at 10:00 AM
      const result = await service.isDndActive('usr_abcde', '2024-05-28T10:00:00Z');

      expect(result).toBe(true);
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
      expect(service.isWindowActive(window, 2, '10:00')).toBe(true);
      
      // Tuesday at 08:00 AM (before range)
      expect(service.isWindowActive(window, 2, '08:00')).toBe(false);
      
      // Tuesday at 18:00 PM (after range)
      expect(service.isWindowActive(window, 2, '18:00')).toBe(false);
    });

    it('should handle cross-midnight time ranges correctly', () => {
      const window = {
        daysOfWeek: [2], // Tuesday
        startTime: '22:00',
        endTime: '06:00'
      };

      // Tuesday at 23:00 PM (within range)
      expect(service.isWindowActive(window, 2, '23:00')).toBe(true);
      
      // Tuesday at 03:00 AM (within range)
      expect(service.isWindowActive(window, 2, '03:00')).toBe(true);
      
      // Tuesday at 10:00 AM (outside range)
      expect(service.isWindowActive(window, 2, '10:00')).toBe(false);
    });

    it('should return false for wrong day of week', () => {
      const window = {
        daysOfWeek: [2], // Tuesday
        startTime: '09:00',
        endTime: '17:00'
      };

      // Monday at 10:00 AM
      expect(service.isWindowActive(window, 1, '10:00')).toBe(false);
    });
  });
});
