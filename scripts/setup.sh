#!/bin/bash

set -e

echo "🚀 Setting up Telegram Gift Marketplace..."

# Check if .env exists
if [ ! -f .env ]; then
  echo "📝 Creating .env file from .env.example..."
  cp .env.example .env
  echo "⚠️  Please edit .env with your configuration before continuing"
  exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
pnpm install

# Start database services
echo "🐘 Starting PostgreSQL and Redis..."
docker-compose up -d postgres redis

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
sleep 5

# Generate Prisma client
echo "🔧 Generating Prisma client..."
pnpm db:generate

# Run database migrations
echo "📊 Running database migrations..."
pnpm db:migrate

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Start the API: pnpm --filter @repo/api dev"
echo "2. Start the Web: pnpm --filter @repo/web dev"
echo "3. Start the Bot: pnpm --filter @repo/bot dev"
echo ""
echo "Or run all services with Docker:"
echo "docker-compose up -d"
