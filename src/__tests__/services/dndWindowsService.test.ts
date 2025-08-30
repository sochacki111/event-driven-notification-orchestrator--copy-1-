import { DndWindowsService } from '../../services/dndWindowsService';
import { DndWindow } from '../../types';
import { PutCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

// Mock DynamoDB client with proper typing
const mockDynamodb = {
  send: jest.fn()
} as any; // Using any to bypass strict typing for test mocks

describe('DndWindowsService', () => {
  let service: DndWindowsService;

  beforeEach(() => {
    service = new DndWindowsService(mockDynamodb);
    jest.clearAllMocks();
  });

  describe('createWindow', () => {
    it('should create a new DND window with generated windowId', async () => {
      const dndWindow: DndWindow = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3], // Monday, Tuesday, Wednesday
        startTime: '22:00',
        endTime: '06:00',
        timezone: 'UTC'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.createWindow(dndWindow);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual({
        ...dndWindow,
        windowId: expect.any(String),
        timezone: 'UTC'
      });
    });

    it('should use provided windowId if present', async () => {
      const dndWindow: DndWindow = {
        userId: 'usr_abcde',
        windowId: 'custom_window_id',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00',
        timezone: 'UTC'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.createWindow(dndWindow);

      expect(result.windowId).toBe('custom_window_id');
    });
  });

  describe('getWindows', () => {
    it('should retrieve all DND windows for a user', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [1, 2, 3],
          startTime: '22:00',
          endTime: '06:00',
          timezone: 'UTC'
        },
        {
          userId: 'usr_abcde',
          windowId: 'dnd_2',
          daysOfWeek: [0], // Sunday
          startTime: '00:00',
          endTime: '23:59',
          timezone: 'UTC'
        }
      ];

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.getWindows('usr_abcde');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(QueryCommand)
      );

      expect(result).toEqual(mockWindows);
    });

    it('should return empty array when no windows exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: undefined });

      const result = await service.getWindows('usr_abcde');

      expect(result).toEqual([]);
    });
  });

  describe('updateWindow', () => {
    it('should update an existing DND window', async () => {
      const window: DndWindow = {
        userId: 'usr_abcde',
        windowId: 'dnd_1',
        daysOfWeek: [1, 2, 3, 4], // Monday through Thursday
        startTime: '21:00',
        endTime: '06:00',
        timezone: 'UTC'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.updateWindow(window);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual(window);
    });

    it('should throw error if windowId is missing', async () => {
      const window: DndWindow = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00',
        timezone: 'UTC'
      };

      await expect(service.updateWindow(window)).rejects.toThrow(
        'Window ID is required for updates'
      );
    });
  });

  describe('deleteWindow', () => {
    it('should delete a DND window', async () => {
      mockDynamodb.send.mockResolvedValueOnce({});

      await service.deleteWindow('usr_abcde', 'dnd_1');

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(DeleteCommand)
      );
    });
  });

  describe('isDndActive', () => {
    it('should return empty array when no DND windows exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: [] });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });

    it('should return active windows when DND window is active', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00',
          timezone: 'UTC'
        }
      ];

      // Mock current time as Tuesday 10:00 AM UTC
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
      } as any;

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);

      // Restore original Date
      global.Date = originalDate;
    });

    it('should return empty array when DND window is not active', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00',
          timezone: 'UTC'
        }
      ];

      // Mock current time as Monday 10:00 AM UTC (not Tuesday)
      const originalDate = Date;
      const mockDate = new Date('2024-05-27T10:00:00Z'); // Monday
      global.Date = class extends originalDate {
        constructor() {
          super();
          return mockDate;
        }
        static override now() {
          return mockDate.getTime();
        }
      } as any;

      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);

      // Restore original Date
      global.Date = originalDate;
    });
  });
});