#!/bin/bash

set -e

echo "🔍 Validating environment configuration..."

# Check if .env exists
if [ ! -f .env ]; then
  echo "❌ .env file not found. Please create one from .env.example"
  exit 1
fi

# Load .env
source .env

# Required variables
REQUIRED_VARS=(
  "DATABASE_URL"
  "REDIS_URL"
  "BOT_TOKEN"
  "WEBAPP_URL"
  "NEXT_PUBLIC_API_URL"
)

# Check each required variable
for var in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var}" ]; then
    echo "❌ $var is not set in .env"
    exit 1
  else
    echo "✅ $var is set"
  fi
done

# Validate BOT_TOKEN format
if [[ ! $BOT_TOKEN =~ ^[0-9]+:[A-Za-z0-9_-]+$ ]]; then
  echo "⚠️  BOT_TOKEN format looks suspicious. Should be: 123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
fi

# Validate URLs
if [[ ! $WEBAPP_URL =~ ^https?:// ]]; then
  echo "⚠️  WEBAPP_URL should start with http:// or https://"
fi

if [[ ! $NEXT_PUBLIC_API_URL =~ ^https?:// ]]; then
  echo "⚠️  NEXT_PUBLIC_API_URL should start with http:// or https://"
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "❌ Docker is not running. Please start Docker."
  exit 1
else
  echo "✅ Docker is running"
fi

# Check if PostgreSQL is accessible
if docker-compose ps postgres | grep -q "Up"; then
  echo "✅ PostgreSQL container is running"
else
  echo "⚠️  PostgreSQL container is not running. Run: docker-compose up -d postgres"
fi

# Check if Redis is accessible
if docker-compose ps redis | grep -q "Up"; then
  echo "✅ Redis container is running"
else
  echo "⚠️  Redis container is not running. Run: docker-compose up -d redis"
fi

echo ""
echo "✅ Environment validation complete!"
