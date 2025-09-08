# Event-Driven Notification Orchestrator

A microservice for managing user notification preferences and processing events based on Do Not Disturb windows.

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd event-driven-notification-orchestrator
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment**
   ```bash
   cp env.example .env
   ```

4. **Start DynamoDB Local**
   ```bash
   docker-compose up -d
   ```

## Running the Application

### Development Mode
```bash
npm run dev
```

### Demo + database seed
./scripts/demo.sh

The application will be available at `http://localhost:3000`

## Testing

### Run all tests
```bash
npm test
```

### Run tests with coverage
```bash
npm run test:coverage
```

### Run tests in watch mode
```bash
npm run test:watch
```

## Health Check

Check if the service is running:
```bash
curl http://localhost:3000/health
```

## Potential Improvements

### 1. DynamoDB Single Table Design
### 2. Dependency Injection
### 3. Vertical Slice Architecture
