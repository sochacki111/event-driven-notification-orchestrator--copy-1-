# Event-Driven Notification Orchestrator

A microservice responsible for deciding if and how a user should be notified about various events based on their preferences and Do Not Disturb (DND) windows.

## Features

- **Event Ingestion**: HTTP endpoint to accept incoming events and return notification decisions
- **User Preference Management**: CRUD operations for user notification preferences per event type
- **Do Not Disturb Windows**: Support for multiple DND windows with flexible scheduling
- **Smart Notification Logic**: Determines notification delivery based on preferences, channels, and DND status
- **DynamoDB Storage**: Scalable NoSQL database for user preferences and DND windows

## Architecture

The service follows a clean, layered architecture:

```
┌─────────────────┐
│   API Routes    │  ← HTTP endpoints with validation
├─────────────────┤
│   Services      │  ← Business logic layer
├─────────────────┤
│   DynamoDB      │  ← Data persistence
└─────────────────┘
```

### Core Components

- **NotificationOrchestrator**: Main business logic for processing events and making notification decisions
- **UserPreferencesService**: Manages user notification preferences
- **DndWindowsService**: Handles Do Not Disturb window operations
- **TypeScript**: For type safety and better development experience
- **Fastify Framework**: High-performance web framework with built-in validation

## DynamoDB Schema Design

### Table 1: UserPreferences

**Purpose**: Store user notification preferences for each event type.

**Schema**:
- **Primary Key**: `userId` (String, Hash Key)
- **Sort Key**: `eventType` (String, Range Key)
- **Attributes**:
  - `enabled` (Boolean): Whether notifications are enabled for this event type
  - `channels` (List): Array of notification channels (email, sms, push)
  - `createdAt` (String): ISO timestamp of creation
  - `updatedAt` (String): ISO timestamp of last update

**Justification**:
- Composite key allows efficient queries for specific user-event combinations
- Supports the access pattern: "Get preferences for user X and event type Y"
- Enables easy retrieval of all preferences for a specific user

### Table 2: DoNotDisturbWindows

**Purpose**: Store user-defined DND windows with flexible scheduling.

**Schema**:
- **Primary Key**: `userId` (String, Hash Key)
- **Sort Key**: `windowId` (String, Range Key)
- **Attributes**:
  - `daysOfWeek` (List): Array of days (0=Sunday, 1=Monday, ..., 6=Saturday)
  - `startTime` (String): Start time in HH:MM format
  - `endTime` (String): End time in HH:MM format
  - `timezone` (String): Timezone for the window (defaults to UTC)
  - `createdAt` (String): ISO timestamp of creation
  - `updatedAt` (String): ISO timestamp of last update

**Justification**:
- Composite key allows multiple DND windows per user
- Supports the access pattern: "Get all DND windows for user X"
- Flexible scheduling supports complex time patterns (e.g., cross-midnight ranges)

## API Endpoints

### Event Ingestion

#### POST `/api/v1/events`

Processes an incoming event and returns a notification decision.

**Request Body**:
```json
{
  "eventId": "evt_12345",
  "userId": "usr_abcde",
  "eventType": "item_shipped",
  "timestamp": "2024-05-28T10:00:00Z",
  "payload": {
    "orderId": "ord_67890",
    "shippingCarrier": "Federal Express",
    "trackingNumber": "FX123456789"
  }
}
```

**Response (202 Accepted - Process Notification)**:
```json
{
  "decision": "PROCESS_NOTIFICATION",
  "eventId": "evt_12345",
  "userId": "usr_abcde",
  "channels": ["email", "push"]
}
```

**Response (200 OK - Do Not Notify)**:
```json
{
  "decision": "DO_NOT_NOTIFY",
  "eventId": "evt_12345",
  "userId": "usr_abcde",
  "reason": "DND_ACTIVE"
}
```

**Possible Reasons**:
- `DND_ACTIVE`: User is in a Do Not Disturb window
- `USER_UNSUBSCRIBED`: User has disabled notifications for this event type
- `NO_PREFERENCES_CONFIGURED`: User has no preferences set for this event type
- `NO_CHANNELS_CONFIGURED`: User has no notification channels configured

### User Preferences

#### POST `/api/v1/preferences`
Creates or updates a user's notification preference for an event type.

#### GET `/api/v1/preferences/:userId`
Retrieves all notification preferences for a user.

#### GET `/api/v1/preferences/:userId/:eventType`
Retrieves a specific notification preference.

#### PUT `/api/v1/preferences/:userId/:eventType`
Updates a specific notification preference.

#### DELETE `/api/v1/preferences/:userId/:eventType`
Deletes a specific notification preference.

### Do Not Disturb Windows

#### POST `/api/v1/dnd-windows`
Creates a new DND window.

#### GET `/api/v1/dnd-windows/:userId`
Retrieves all DND windows for a user.

#### GET `/api/v1/dnd-windows/:userId/:windowId`
Retrieves a specific DND window.

#### PUT `/api/v1/dnd-windows/:userId/:windowId`
Updates a specific DND window.

#### DELETE `/api/v1/dnd-windows/:userId/:windowId`
Deletes a specific DND window.

#### GET `/api/v1/dnd-windows/:userId/status`
Checks the current DND status for a user (optional timestamp parameter).

### Health Checks

#### GET `/health`
Basic health check endpoint.

#### GET `/health/ready`
Readiness check that verifies DynamoDB connectivity.

## Setup and Installation

### Prerequisites

- Node.js 18+ (LTS version)
- Docker and Docker Compose
- npm or yarn

### 1. Clone the Repository

```bash
git clone <repository-url>
cd event-driven-notification-orchestrator
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

Copy the environment example file and configure your settings:

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
PORT=3000
HOST=0.0.0.0
DYNAMODB_ENDPOINT=http://localhost:8000
DYNAMODB_REGION=us-east-1
DYNAMODB_ACCESS_KEY_ID=local
DYNAMODB_SECRET_ACCESS_KEY=local
NODE_ENV=development
```

### 4. Start DynamoDB Local

```bash
docker-compose up -d
```

This starts DynamoDB Local on port 8000.

### 5. Build the Project

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

### 6. Run the Service

**Development mode** (with hot reload):
```bash
npm run dev
```

**Production mode**:
```bash
npm start
```

The service will be available at `http://localhost:3000`.

## Testing

**Note**: Tests are currently being converted to TypeScript. The test suite will be updated in the next iteration.

### Run All Tests

```bash
npm test
```

### Run Tests with Coverage

```bash
npm run test:coverage
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

### Test Structure

- **Unit Tests**: Test individual service methods in isolation
- **Integration Tests**: Test API endpoints with mocked dependencies
- **Coverage**: Comprehensive test coverage for business logic

## Usage Examples

### Setting Up User Preferences

```bash
# Enable email and push notifications for item_shipped events
curl -X POST http://localhost:3000/api/v1/preferences \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "usr_abcde",
    "eventType": "item_shipped",
    "enabled": true,
    "channels": ["email", "push"]
  }'
```

### Creating a DND Window

```bash
# Create a DND window for Monday-Wednesday 10 PM to 6 AM
curl -X POST http://localhost:3000/api/v1/dnd-windows \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "usr_abcde",
    "daysOfWeek": [1, 2, 3],
    "startTime": "22:00",
    "endTime": "06:00"
  }'
```

### Processing an Event

```bash
# Send an item_shipped event
curl -X POST http://localhost:3000/api/v1/events \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "evt_12345",
    "userId": "usr_abcde",
    "eventType": "item_shipped",
    "timestamp": "2024-05-28T10:00:00Z",
    "payload": {
      "orderId": "ord_67890",
      "shippingCarrier": "Federal Express",
      "trackingNumber": "FX123456789"
    }
  }'
```

## Development

### Project Structure

```
src/
├── types/            # TypeScript type definitions
│   └── index.ts      # Main type definitions
├── plugins/          # Fastify plugins
│   ├── dynamodb.ts   # DynamoDB connection and table creation
│   └── validation.ts # Request validation schemas
├── services/         # Business logic services
│   ├── notificationOrchestrator.ts # Core notification logic
│   ├── userPreferencesService.ts   # User preferences management
│   └── dndWindowsService.ts        # DND window management
├── routes/           # API route handlers
│   ├── events.ts     # Event ingestion endpoint
│   ├── preferences.ts # User preferences endpoints
│   ├── dndWindows.ts # DND window endpoints
│   └── health.ts     # Health check endpoints
└── server.ts         # Main application entry point
```

### TypeScript Configuration

The project uses TypeScript with strict mode enabled for better type safety:

- **Target**: ES2022
- **Module**: CommonJS
- **Strict Mode**: Enabled with additional safety checks
- **Source Maps**: Enabled for debugging
- **Declaration Files**: Generated for better IDE support

## Assumptions and Design Decisions

### 1. Time Handling
- **UTC Timezone**: All timestamps are processed in UTC for consistency
- **Day of Week**: Uses JavaScript's getUTCDay() (0=Sunday, 1=Monday, ..., 6=Saturday)
- **Time Format**: HH:MM format for DND window times (e.g., "22:00", "06:00")

### 2. DND Window Logic
- **Cross-Midnight Support**: Handles DND windows that span midnight (e.g., 22:00 to 06:00)
- **Multiple Windows**: Users can have multiple overlapping DND windows
- **Real-time Evaluation**: DND status is evaluated at event processing time

### 3. Notification Channels
- **Supported Channels**: email, sms, push
- **Channel Validation**: Ensures at least one channel is configured when preferences are enabled
- **Flexible Configuration**: Users can mix and match channels per event type

### 4. Error Handling
- **Graceful Degradation**: Service continues to function even if individual operations fail
- **Detailed Error Messages**: Clear error responses for debugging
- **Validation**: Comprehensive input validation using Joi schemas

### 5. Performance Considerations
- **DynamoDB Optimization**: Uses efficient query patterns and composite keys
- **Minimal Database Calls**: Optimizes database operations to reduce latency
- **Stateless Design**: Service can be horizontally scaled

## Production Deployment

### Environment Variables

For production, ensure these environment variables are properly configured:

```env
NODE_ENV=production
DYNAMODB_ENDPOINT=<your-dynamodb-endpoint>
DYNAMODB_REGION=<your-aws-region>
DYNAMODB_ACCESS_KEY_ID=<your-access-key>
DYNAMODB_SECRET_ACCESS_KEY=<your-secret-key>
```

### Build and Deploy

1. **Build the project**:
   ```bash
   npm run build
   ```

2. **Start the service**:
   ```bash
   npm start
   ```

The compiled JavaScript will be in the `dist/` directory.

### Health Checks

The service provides health check endpoints that can be used by load balancers and monitoring systems:

- `/health` - Basic health check
- `/health/ready` - Readiness check with database connectivity verification

### Monitoring

Consider implementing:
- Application metrics (request rate, response time, error rate)
- Database performance monitoring
- Log aggregation and analysis
- Alerting for service failures

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. **Ensure TypeScript compilation passes**: `npm run build`
5. Add tests for new functionality
6. Ensure all tests pass: `npm test`
7. Submit a pull request

### Development Workflow

- **TypeScript**: All new code must be written in TypeScript
- **Types**: Define proper types for all new interfaces and functions
- **Build**: Always run `npm run build` before committing
- **Tests**: Maintain test coverage for new functionality

## License

MIT License - see LICENSE file for details.
