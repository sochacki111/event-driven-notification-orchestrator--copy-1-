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
    // Check if current day is in the window's days
    if (!window.daysOfWeek.includes(currentDay)) return false;
    
    const startMinutes = this.timeToMinutes(window.startTime);
    const endMinutes = this.timeToMinutes(window.endTime);
    
    // Handle cross-midnight windows
    if (endMinutes < startMinutes) {
      return currentMinutesFromMidnight >= startMinutes || currentMinutesFromMidnight <= endMinutes;
    } else {
      return currentMinutesFromMidnight >= startMinutes && currentMinutesFromMidnight <= endMinutes;
    }
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    if (hours === undefined || minutes === undefined) {
      throw new Error(`Invalid time format: ${time}`);
    }
    return hours * 60 + minutes;
  }
}
