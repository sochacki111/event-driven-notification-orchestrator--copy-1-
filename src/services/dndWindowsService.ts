import { DynamoDBDocumentClient, PutCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { DndWindow } from '../types';
import crypto from 'crypto';

export class DndWindowsService {
  constructor(private docClient: DynamoDBDocumentClient) {}

  async createWindow(window: DndWindow): Promise<DndWindow> {
    const windowWithId: DndWindow = {
      ...window,
      windowId: window.windowId || crypto.randomUUID(),
      timezone: window.timezone || 'UTC'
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

    return this.createWindow(window);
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

  async isDndActive(userId: string): Promise<DndWindow[]> {
    const windows = await this.getWindows(userId);
    const now = new Date();
    const currentDay = now.getUTCDay();
    const currentTime = now.getUTCHours() * 60 + now.getUTCMinutes(); // Convert to minutes
    
    return windows.filter(window => this.isWindowActive(window, currentDay, currentTime));
  }

  private isWindowActive(window: DndWindow, currentDay: number, currentTime: number): boolean {
    // Check if current day is in the window's days
    if (!window.daysOfWeek.includes(currentDay)) return false;
    
    const startMinutes = this.timeToMinutes(window.startTime);
    const endMinutes = this.timeToMinutes(window.endTime);
    
    // Handle cross-midnight windows
    if (endMinutes < startMinutes) {
      return currentTime >= startMinutes || currentTime <= endMinutes;
    } else {
      return currentTime >= startMinutes && currentTime <= endMinutes;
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
