const { PutCommand, GetCommand, QueryCommand, DeleteCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');

class UserPreferencesService {
  constructor(dynamodb) {
    this.dynamodb = dynamodb;
  }

  async setPreference(preference) {
    try {
      const command = new PutCommand({
        TableName: 'UserPreferences',
        Item: {
          ...preference,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      });

      await this.dynamodb.send(command);
      return preference;
    } catch (error) {
      throw new Error(`Error setting user preference: ${error.message}`);
    }
  }

  async getPreference(userId, eventType) {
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
      throw new Error(`Error getting user preference: ${error.message}`);
    }
  }

  async getUserPreferences(userId) {
    try {
      const command = new QueryCommand({
        TableName: 'UserPreferences',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: {
          ':userId': userId
        }
      });

      const response = await this.dynamodb.send(command);
      return response.Items || [];
    } catch (error) {
      throw new Error(`Error getting user preferences: ${error.message}`);
    }
  }

  async updatePreference(userId, eventType, updates) {
    try {
      const updateExpressions = [];
      const expressionAttributeNames = {};
      const expressionAttributeValues = {};

      Object.keys(updates).forEach((key, index) => {
        if (key !== 'userId' && key !== 'eventType') {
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
        TableName: 'UserPreferences',
        Key: {
          userId,
          eventType
        },
        UpdateExpression: `SET ${updateExpressions.join(', ')}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
        ReturnValues: 'ALL_NEW'
      });

      const response = await this.dynamodb.send(command);
      return response.Attributes;
    } catch (error) {
      throw new Error(`Error updating user preference: ${error.message}`);
    }
  }

  async deletePreference(userId, eventType) {
    try {
      const command = new DeleteCommand({
        TableName: 'UserPreferences',
        Key: {
          userId,
          eventType
        }
      });

      await this.dynamodb.send(command);
      return { success: true };
    } catch (error) {
      throw new Error(`Error deleting user preference: ${error.message}`);
    }
  }
}

module.exports = UserPreferencesService;
