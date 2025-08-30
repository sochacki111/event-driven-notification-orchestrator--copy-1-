const { PutCommand, GetCommand, QueryCommand, DeleteCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const crypto = require('crypto');

class DndWindowsService {
  constructor(dynamodb) {
    this.dynamodb = dynamodb;
  }

  async createDndWindow(dndWindow) {
    try {
      const windowId = dndWindow.windowId || crypto.randomUUID();
      const command = new PutCommand({
        TableName: 'DoNotDisturbWindows',
        Item: {
          ...dndWindow,
          windowId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      });

      await this.dynamodb.send(command);
      return { ...dndWindow, windowId };
    } catch (error) {
      throw new Error(`Error creating DND window: ${error.message}`);
    }
  }

  async getDndWindow(userId, windowId) {
    try {
      const command = new GetCommand({
        TableName: 'DoNotDisturbWindows',
        Key: {
          userId,
          windowId
        }
      });

      const response = await this.dynamodb.send(command);
      return response.Item;
    } catch (error) {
      throw new Error(`Error getting DND window: ${error.message}`);
    }
  }

  async getUserDndWindows(userId) {
    try {
      const command = new QueryCommand({
        TableName: 'DoNotDisturbWindows',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: {
          ':userId': userId
        }
      });

      const response = await this.dynamodb.send(command);
      return response.Items || [];
    } catch (error) {
      throw new Error(`Error getting user DND windows: ${error.message}`);
    }
  }

  async updateDndWindow(userId, windowId, updates) {
    try {
      const updateExpressions = [];
      const expressionAttributeNames = {};
      const expressionAttributeValues = {};

      Object.keys(updates).forEach((key) => {
        if (key !== 'userId' && key !== 'windowId') {
          updateExpressions.push(`#${key} = :${key}`);
          expressionAttributeNames[`#${key}`] = key;
          expressionAttributeValues[`:${key}`] = updates[key];
        }
      });

      // Always update the updatedAt timestamp
      updateExpressions.push('#updatedAt = :updatedAt');
      expressionAttributeNames['#updatedAt'] = 'updatedAt';
      expressionAttributeValues[':updatedAt'] = new Date().toISOString();

      const command = new UpdateCommand({
        TableName: 'DoNotDisturbWindows',
        Key: {
          userId,
          windowId
        },
        UpdateExpression: `SET ${updateExpressions.join(', ')}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
        ReturnValues: 'ALL_NEW'
      });

      const response = await this.dynamodb.send(command);
      return response.Attributes;
    } catch (error) {
      throw new Error(`Error updating DND window: ${error.message}`);
    }
  }

  async deleteDndWindow(userId, windowId) {
    try {
      const command = new DeleteCommand({
        TableName: 'DoNotDisturbWindows',
        Key: {
          userId,
          windowId
        }
      });

      await this.dynamodb.send(command);
      return { success: true };
    } catch (error) {
      throw new Error(`Error deleting DND window: ${error.message}`);
    }
  }

  async isDndActive(userId, timestamp) {
    try {
      const dndWindows = await this.getUserDndWindows(userId);
      
      if (dndWindows.length === 0) {
        return false;
      }

      const eventDate = new Date(timestamp);
      const eventDay = eventDate.getUTCDay();
      const eventTime = eventDate.toTimeString().slice(0, 5); // HH:MM format

      // Check if any DND window is active
      return dndWindows.some(window => this.isWindowActive(window, eventDay, eventTime));
    } catch (error) {
      throw new Error(`Error checking DND status: ${error.message}`);
    }
  }

  isWindowActive(window, eventDay, eventTime) {
    // Check if current day is in the window's days
    if (!window.daysOfWeek.includes(eventDay)) {
      return false;
    }

    const startTime = window.startTime;
    const endTime = window.endTime;

    // Handle time ranges that span midnight
    if (startTime <= endTime) {
      // Same day range (e.g., 09:00 to 17:00)
      return eventTime >= startTime && eventTime <= endTime;
    } else {
      // Cross-midnight range (e.g., 22:00 to 06:00)
      return eventTime >= startTime || eventTime <= endTime;
    }
  }
}

module.exports = DndWindowsService;
