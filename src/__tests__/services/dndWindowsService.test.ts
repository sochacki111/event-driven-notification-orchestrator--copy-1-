import { DndWindowsService } from '../../services/dndWindowsService';
import { DndWindow } from '../../types';
import { PutCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import MockDate from 'mockdate';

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

  afterEach(() => {
    MockDate.reset();
  });

  describe('createWindow', () => {
    it('should create a new DND window with generated windowId and timestamps', async () => {
      const dndWindow: DndWindow = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3], // Monday, Tuesday, Wednesday
        startTime: '22:00',
        endTime: '06:00'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.createWindow(dndWindow);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual({
        ...dndWindow,
        windowId: expect.any(String),
        createdAt: expect.any(String),
        updatedAt: expect.any(String)
      });
    });

    it('should use provided windowId if present', async () => {
      const dndWindow: DndWindow = {
        userId: 'usr_abcde',
        windowId: 'custom_window_id',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00'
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
        endTime: '06:00'
      };

      mockDynamodb.send.mockResolvedValueOnce({});

      const result = await service.updateWindow(window);

      expect(mockDynamodb.send).toHaveBeenCalledWith(
        expect.any(PutCommand)
      );

      expect(result).toEqual({
        ...window,
        updatedAt: expect.any(String)
      });
    });

    it('should throw error if windowId is missing', async () => {
      const window: DndWindow = {
        userId: 'usr_abcde',
        daysOfWeek: [1, 2, 3],
        startTime: '22:00',
        endTime: '06:00'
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

  describe('isDndActive - Regular Windows', () => {
    it('should return empty array when no DND windows exist', async () => {
      mockDynamodb.send.mockResolvedValueOnce({ Items: [] });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });

    it('should return active windows when regular DND window is active', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      // Mock current time as Tuesday 10:00 AM
      MockDate.set(new Date(2024, 4, 28, 10, 0)); // May 28, 2024 (Tuesday) 10:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should return empty array when regular DND window is not active (wrong day)', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      // Mock current time as Monday 10:00 AM (not Tuesday)
      MockDate.set(new Date(2024, 4, 27, 10, 0)); // May 27, 2024 (Monday) 10:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });

    it('should return empty array when regular DND window is not active (wrong time)', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_1',
          daysOfWeek: [2], // Tuesday
          startTime: '09:00',
          endTime: '17:00'
        }
      ];

      // Mock current time as Tuesday 18:00 (after window)
      MockDate.set(new Date(2024, 4, 28, 18, 0)); // May 28, 2024 (Tuesday) 18:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });
  });

  describe('isDndActive - iPhone Style Overnight Windows', () => {
    it('should be active during evening part of overnight window', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [1], // Monday only (iPhone style)
          startTime: '22:00',
          endTime: '19:00' // Next day 7 PM
        }
      ];

      // Mock current time as Monday 23:00 (evening part)
      MockDate.set(new Date(2024, 4, 27, 23, 0)); // May 27, 2024 (Monday) 23:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should be active during morning part of overnight window', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [1], // Monday only (iPhone style)
          startTime: '22:00',
          endTime: '19:00' // Next day 7 PM
        }
      ];

      // Mock current time as Tuesday 10:00 (morning part, extends from Monday)
      MockDate.set(new Date(2024, 4, 28, 10, 0)); // May 28, 2024 (Tuesday) 10:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should be active until end time in morning part', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [1], // Monday only
          startTime: '22:00',
          endTime: '19:00' // Next day 7 PM
        }
      ];

      // Mock current time as Tuesday 19:00 (exactly at end time)
      MockDate.set(new Date(2024, 4, 28, 19, 0)); // May 28, 2024 (Tuesday) 19:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should NOT be active after end time in morning part', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [1], // Monday only
          startTime: '22:00',
          endTime: '19:00' // Next day 7 PM
        }
      ];

      // Mock current time as Tuesday 20:00 (after end time)
      MockDate.set(new Date(2024, 4, 28, 20, 0)); // May 28, 2024 (Tuesday) 20:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });

    it('should NOT be active on day not in daysOfWeek', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [1], // Monday only
          startTime: '22:00',
          endTime: '19:00'
        }
      ];

      // Mock current time as Wednesday 02:00 (not extends from Monday)
      MockDate.set(new Date(2024, 4, 29, 2, 0)); // May 29, 2024 (Wednesday) 02:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual([]);
    });

    it('should handle multi-day overnight windows', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_multi_overnight',
          daysOfWeek: [1, 3, 5], // Monday, Wednesday, Friday
          startTime: '23:00',
          endTime: '07:00'
        }
      ];

      // Test Friday evening part
      MockDate.set(new Date(2024, 4, 31, 23, 30)); // May 31, 2024 (Friday) 23:30
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });
      
      let result = await service.isDndActive('usr_abcde');
      expect(result).toEqual(mockWindows);
      
      // Test Saturday morning part (extends from Friday)
      MockDate.set(new Date(2024, 5, 1, 6, 0)); // June 1, 2024 (Saturday) 06:00
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });
      
      result = await service.isDndActive('usr_abcde');
      expect(result).toEqual(mockWindows);
      
      // Test Saturday evening (Saturday not in daysOfWeek)
      MockDate.set(new Date(2024, 5, 1, 23, 30)); // June 1, 2024 (Saturday) 23:30
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });
      
      result = await service.isDndActive('usr_abcde');
      expect(result).toEqual([]);
    });
  });

  describe('isDndActive - Edge Cases', () => {
    it('should handle Sunday to Monday overnight transition', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_sunday_overnight',
          daysOfWeek: [0], // Sunday only
          startTime: '23:00',
          endTime: '06:00'
        }
      ];

      // Test Monday morning (extends from Sunday)
      MockDate.set(new Date(2024, 4, 27, 5, 0)); // May 27, 2024 (Monday) 05:00 (extends from Sunday)
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should handle Saturday to Sunday overnight transition', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_saturday_overnight',
          daysOfWeek: [6], // Saturday only
          startTime: '22:00',
          endTime: '08:00'
        }
      ];

      // Test Sunday morning (extends from Saturday)
      MockDate.set(new Date(2024, 5, 2, 7, 0)); // June 2, 2024 (Sunday) 07:00 (extends from Saturday)
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toEqual(mockWindows);
    });

    it('should handle multiple overlapping windows', async () => {
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_regular',
          daysOfWeek: [1], // Monday regular window
          startTime: '09:00',
          endTime: '17:00'
        },
        {
          userId: 'usr_abcde',
          windowId: 'dnd_overnight',
          daysOfWeek: [0], // Sunday overnight extending to Monday
          startTime: '23:00',
          endTime: '10:00'
        }
      ];

      // Test Monday 09:30 - both windows should be active
      MockDate.set(new Date(2024, 4, 27, 9, 30)); // May 27, 2024 (Monday) 09:30
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      const result = await service.isDndActive('usr_abcde');

      expect(result).toHaveLength(2);
      expect(result).toEqual(mockWindows);
    });

    it('should handle invalid time format gracefully', async () => {
      // This test ensures timeToMinutes throws proper error
      const mockWindows: DndWindow[] = [
        {
          userId: 'usr_abcde',
          windowId: 'dnd_invalid',
          daysOfWeek: [1],
          startTime: 'invalid:time',
          endTime: '17:00'
        }
      ];

      MockDate.set(new Date(2024, 4, 27, 10, 0)); // May 27, 2024 (Monday) 10:00
      
      mockDynamodb.send.mockResolvedValueOnce({ Items: mockWindows });

      await expect(service.isDndActive('usr_abcde')).rejects.toThrow('Invalid time format');
    });
  });
});