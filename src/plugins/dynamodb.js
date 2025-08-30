const fp = require('fastify-plugin');
const { DynamoDBClient, CreateTableCommand, DescribeTableCommand } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');

async function dynamodbPlugin(fastify, options) {
  const client = new DynamoDBClient({
    endpoint: process.env.DYNAMODB_ENDPOINT || 'http://localhost:8000',
    region: process.env.DYNAMODB_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.DYNAMODB_ACCESS_KEY_ID || 'local',
      secretAccessKey: process.env.DYNAMODB_SECRET_ACCESS_KEY || 'local'
    }
  });

  const docClient = DynamoDBDocumentClient.from(client);

  // Store the client in fastify instance
  fastify.decorate('dynamodb', docClient);
  fastify.decorate('dynamodbClient', client);

  // Create tables if they don't exist (for local development)
  if (process.env.NODE_ENV === 'development') {
    try {
      await createTablesIfNotExist(docClient, client);
      fastify.log.info('DynamoDB tables initialized');
    } catch (error) {
      fastify.log.error('Error creating DynamoDB tables:', error);
    }
  }
}

async function createTablesIfNotExist(docClient, client) {
  const tables = [
    {
      TableName: 'UserPreferences',
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'eventType', KeyType: 'RANGE' }
      ],
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' },
        { AttributeName: 'eventType', AttributeType: 'S' }
      ],
      BillingMode: 'PAY_PER_REQUEST'
    },
    {
      TableName: 'DoNotDisturbWindows',
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'windowId', KeyType: 'RANGE' }
      ],
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' },
        { AttributeName: 'windowId', AttributeType: 'S' }
      ],
      BillingMode: 'PAY_PER_REQUEST'
    }
  ];

  for (const table of tables) {
    try {
      await client.send(new DescribeTableCommand({ TableName: table.TableName }));
      console.log(`Table ${table.TableName} already exists`);
    } catch (error) {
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

module.exports = fp(dynamodbPlugin);
