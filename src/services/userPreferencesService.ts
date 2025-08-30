import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { UserPreference } from '../types';

export class UserPreferencesService {
  constructor(private docClient: DynamoDBDocumentClient) {}

  async setPreference(preference: UserPreference): Promise<UserPreference> {
    const params = {
      TableName: 'UserPreferences',
      Item: preference
    };

    await this.docClient.send(new PutCommand(params));
    return preference;
  }

  async getPreference(userId: string, eventType: string): Promise<UserPreference | null> {
    const params = {
      TableName: 'UserPreferences',
      Key: {
        userId,
        eventType
      }
    };

    const result = await this.docClient.send(new GetCommand(params));
    return result.Item as UserPreference || null;
  }

  async getUserPreferences(userId: string): Promise<UserPreference[]> {
    const params = {
      TableName: 'UserPreferences',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      }
    };

    const result = await this.docClient.send(new QueryCommand(params));
    return result.Items as UserPreference[] || [];
  }

  async updatePreference(preference: UserPreference): Promise<UserPreference> {
    return this.setPreference(preference);
  }

  async deletePreference(userId: string, eventType: string): Promise<void> {
    const params = {
      TableName: 'UserPreferences',
      Key: {
        userId,
        eventType
      }
    };

    await this.docClient.send(new DeleteCommand(params));
  }
}
