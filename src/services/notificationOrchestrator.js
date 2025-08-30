const { QueryCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');

class NotificationOrchestrator {
  constructor(dynamodb) {
    this.dynamodb = dynamodb;
  }

  async processEvent(event) {
    try {
      // Check if user has preferences for this event type
      const preferences = await this.getUserPreferences(event.userId, event.eventType);
      
      if (!preferences || !preferences.enabled) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: preferences ? 'USER_UNSUBSCRIBED' : 'NO_PREFERENCES_CONFIGURED'
        };
      }

      // Check if any channels are configured
      if (!preferences.channels || preferences.channels.length === 0) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: 'NO_CHANNELS_CONFIGURED'
        };
      }

      // Check if user is in DND window
      const isDndActive = await this.isDndActive(event.userId, event.timestamp);
      
      if (isDndActive) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: 'DND_ACTIVE'
        };
      }

      // All checks passed, notification should be processed
      return {
        decision: 'PROCESS_NOTIFICATION',
        eventId: event.eventId,
        userId: event.userId,
        channels: preferences.channels
      };
    } catch (error) {
      throw new Error(`Error processing event: ${error.message}`);
    }
  }

  async getUserPreferences(userId, eventType) {
    try {
      const command = new GetCommand({
        TableName: 'UserPreferences',
        Key: {
          userId,
          eventType
        }
      });

      const response = await this.dynamodb.send(command);
      return response.Item;
    } catch (error) {
      throw new Error(`Error fetching user preferences: ${error.message}`);
    }
  }

  async isDndActive(userId, timestamp) {
    try {
      // Get all DND windows for the user
      const command = new QueryCommand({
        TableName: 'DoNotDisturbWindows',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: {
          ':userId': userId
        }
      });

      const response = await this.dynamodb.send(command);
      const dndWindows = response.Items || [];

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

module.exports = NotificationOrchestrator;
