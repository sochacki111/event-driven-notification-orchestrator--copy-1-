#!/bin/bash

echo "🚀 Setting up Event-Driven Notification Orchestrator development environment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

echo "✅ Docker is running"

# Install dependencies
echo "📦 Installing npm dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "🔧 Creating .env file from template..."
    cp env.example .env
    echo "✅ .env file created. Please review and update if needed."
else
    echo "✅ .env file already exists"
fi

# Start DynamoDB Local
echo "🗄️  Starting DynamoDB Local..."
docker compose up -d

# Wait for DynamoDB to be ready
echo "⏳ Waiting for DynamoDB Local to be ready..."
sleep 5

# Check if DynamoDB is responding
if curl -s http://localhost:8000 > /dev/null; then
    echo "✅ DynamoDB Local is running on http://localhost:8000"
else
    echo "❌ Failed to start DynamoDB Local. Check docker-compose logs."
    exit 1
fi

echo ""
echo "🎉 Development environment setup complete!"
echo ""
echo "Next steps:"
echo "1. Review and update .env file if needed"
echo "2. Build the project: npm run build"
echo "3. Run the service: npm run dev"
echo "4. Run tests: npm test"
echo "5. Check health: curl http://localhost:3000/health"
echo ""
echo "Happy coding! 🚀"
