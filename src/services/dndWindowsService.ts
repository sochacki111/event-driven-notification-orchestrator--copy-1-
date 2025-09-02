import { DynamoDBDocumentClient, PutCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { DndWindow } from '../types';
import { getDay, getHours, getMinutes } from 'date-fns';
import crypto from 'crypto';

export class DndWindowsService {
  constructor(private docClient: DynamoDBDocumentClient) {}

  async createWindow(window: DndWindow): Promise<DndWindow> {
    const windowWithId: DndWindow = {
      ...window,
      windowId: window.windowId || crypto.randomUUID(),
      createdAt: window.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const params = {
      TableName: 'DoNotDisturbWindows',
      Item: windowWithId
    };

    await this.docClient.send(new PutCommand(params));
    return windowWithId;
  }

  async getWindows(userId: string): Promise<DndWindow[]> {
    const params = {
      TableName: 'DoNotDisturbWindows',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      }
    };

    const result = await this.docClient.send(new QueryCommand(params));
    return result.Items as DndWindow[] || [];
  }

  async updateWindow(window: DndWindow): Promise<DndWindow> {
    if (!window.windowId) {
      throw new Error('Window ID is required for updates');
    }

    const updatedWindow: DndWindow = {
      ...window,
      updatedAt: new Date().toISOString()
    };

    const params = {
      TableName: 'DoNotDisturbWindows',
      Item: updatedWindow
    };

    await this.docClient.send(new PutCommand(params));
    return updatedWindow;
  }

  async deleteWindow(userId: string, windowId: string): Promise<void> {
    const params = {
      TableName: 'DoNotDisturbWindows',
      Key: {
        userId,
        windowId
      }
    };

    await this.docClient.send(new DeleteCommand(params));
  }

  /**
   * Floating Time DND Check
   * Checks if user is in DND based on their current LOCAL time
   * wherever they are in the world.
   * 
   * Example: User sets DND 22:00-06:00 in Poland, travels to Vietnam
   * → DND is active 22:00-06:00 Vietnam time (floating)
   * 
   * OVERNIGHT WINDOWS SUPPORT - iPhone Style:
   * When endTime < startTime, the window automatically spans to the NEXT day.
   * This matches iPhone DND behavior exactly.
   * 
   * Test Scenarios:
   * 
   * 1. Regular Window [1,2,3] Mon-Wed 09:00-17:00:
   *    - Mon 10:00 ✅ (same day, within hours)
   *    - Mon 18:00 ❌ (same day, after hours)
   *    - Thu 10:00 ❌ (not in daysOfWeek)
   * 
   * 2. iPhone-style Overnight [1] Monday 22:00-19:00:
   *    - Mon 21:00 ❌ (before start)
   *    - Mon 23:00 ✅ (evening part)
   *    - Tue 02:00 ✅ (morning part, extends from Monday)
   *    - Tue 18:00 ✅ (still active until 19:00)
   *    - Tue 20:00 ❌ (after end)
   *    - Wed 02:00 ❌ (Wednesday not configured)
   * 
   * 3. Multi-day Overnight [1,3,5] Mon/Wed/Fri 23:00-07:00:
   *    - Mon 23:30 ✅ (Monday evening)
   *    - Tue 01:00 ✅ (extends from Monday)
   *    - Tue 08:00 ❌ (after 07:00 end)
   *    - Wed 00:30 ❌ (Tuesday not configured, so no extension)
   *    - Wed 23:30 ✅ (Wednesday evening)
   *    - Thu 06:00 ✅ (extends from Wednesday)
   *    - Fri 23:30 ✅ (Friday evening)
   *    - Sat 06:00 ✅ (extends from Friday)
   */
  async isDndActive(userId: string): Promise<DndWindow[]> {
    const windows = await this.getWindows(userId);
    const now = new Date();
    
    // Use LOCAL time wherever user currently is
    const currentDay = getDay(now); // 0=Sunday, 1=Monday, etc.
    const currentHour = getHours(now);
    const currentMinute = getMinutes(now);
    const currentMinutesFromMidnight = currentHour * 60 + currentMinute;
    
    return windows.filter(window => this.isWindowActive(window, currentDay, currentMinutesFromMidnight));
  }

  private isWindowActive(window: DndWindow, currentDay: number, currentMinutesFromMidnight: number): boolean {
    const startMinutes = this.timeToMinutes(window.startTime);
    const endMinutes = this.timeToMinutes(window.endTime);
    
    // Handle overnight windows (cross-midnight) - iPhone style
    if (endMinutes < startMinutes) {
      return this.isOvernightWindowActive(window, currentDay, currentMinutesFromMidnight, startMinutes, endMinutes);
    } else {
      // Regular same-day window
      return window.daysOfWeek.includes(currentDay) && 
             currentMinutesFromMidnight >= startMinutes && 
             currentMinutesFromMidnight <= endMinutes;
    }
  }

  /**
   * Handle overnight windows - iPhone Style (e.g., [1] Monday 22:00-19:00)
   * 
   * iPhone Logic: When endTime < startTime, the window spans to the NEXT day
   * 
   * Example: [1] Monday 22:00-19:00
   * - Monday 22:00-23:59 ✅ ACTIVE (evening part)
   * - Tuesday 00:00-19:00 ✅ ACTIVE (morning part) 
   * - Tuesday 19:01-21:59 ❌ INACTIVE
   * 
   * Key insight: The window "belongs" to the START day, but extends to next day
   */
  private isOvernightWindowActive(
    window: DndWindow, 
    currentDay: number, 
    currentMinutesFromMidnight: number, 
    startMinutes: number, 
    endMinutes: number
  ): boolean {
    // Check each configured day to see if we're in its overnight window
    for (const configuredDay of window.daysOfWeek) {
      // Evening part: Are we in the evening of the configured day?
      if (currentDay === configuredDay && currentMinutesFromMidnight >= startMinutes) {
        return true;
      }
      
      // Morning part: Are we in the morning of the day AFTER the configured day?
      const nextDay = configuredDay === 6 ? 0 : configuredDay + 1;
      if (currentDay === nextDay && currentMinutesFromMidnight <= endMinutes) {
        return true;
      }
    }
    
    return false;
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    if (hours === undefined || minutes === undefined || isNaN(hours) || isNaN(minutes)) {
      throw new Error(`Invalid time format: ${time}`);
    }
    return hours * 60 + minutes;
  }
}
