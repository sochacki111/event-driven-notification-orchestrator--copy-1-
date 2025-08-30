import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';
import { DynamoDBClient, CreateTableCommand, DescribeTableCommand, AttributeDefinition, KeySchemaElement, ScalarAttributeType, BillingMode } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

declare module 'fastify' {
  interface FastifyInstance {
    dynamodb: DynamoDBDocumentClient;
    dynamodbClient: DynamoDBClient;
  }
}

async function dynamodbPlugin(fastify: FastifyInstance) {
  const client = new DynamoDBClient({
    endpoint: process.env['DYNAMODB_ENDPOINT'] || 'http://localhost:8000',
    region: process.env['DYNAMODB_REGION'] || 'us-east-1',
    credentials: {
      accessKeyId: process.env['DYNAMODB_ACCESS_KEY_ID'] || 'local',
      secretAccessKey: process.env['DYNAMODB_SECRET_ACCESS_KEY'] || 'local'
    }
  });

  const docClient = DynamoDBDocumentClient.from(client);

  // Store the client in fastify instance
  fastify.decorate('dynamodb', docClient);
  fastify.decorate('dynamodbClient', client);

  // Create tables if they don't exist (for local development)
  if (process.env['NODE_ENV'] === 'development') {
    try {
      await createTablesIfNotExist(docClient, client);
      fastify.log.info('DynamoDB tables initialized');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      fastify.log.error(`Error creating DynamoDB tables: ${errorMessage}`);
    }
  }
}

async function createTablesIfNotExist(docClient: DynamoDBDocumentClient, client: DynamoDBClient) {
  const tables = [
    {
      TableName: 'UserPreferences',
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'eventType', KeyType: 'RANGE' }
      ] as KeySchemaElement[],
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' as ScalarAttributeType },
        { AttributeName: 'eventType', AttributeType: 'S' as ScalarAttributeType }
      ] as AttributeDefinition[],
      BillingMode: 'PAY_PER_REQUEST' as BillingMode
    },
    {
      TableName: 'DoNotDisturbWindows',
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'windowId', KeyType: 'RANGE' }
      ] as KeySchemaElement[],
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' as ScalarAttributeType },
        { AttributeName: 'windowId', AttributeType: 'S' as ScalarAttributeType }
      ] as AttributeDefinition[],
      BillingMode: 'PAY_PER_REQUEST' as BillingMode
    }
  ];

  for (const table of tables) {
    try {
      await client.send(new DescribeTableCommand({ TableName: table.TableName }));
      console.log(`Table ${table.TableName} already exists`);
    } catch (error: any) {
      if (error.name === 'ResourceNotFoundException') {
        console.log(`Creating table ${table.TableName}...`);
        // Use docClient for CreateTableCommand
        await docClient.send(new CreateTableCommand(table));
        console.log(`Table ${table.TableName} created successfully`);
      } else {
        throw error;
      }
    }
  }
}

export default fp(dynamodbPlugin, {
  name: 'dynamodb'
});
