# 🚀 Quick Start Guide

Get your Telegram Gift Marketplace running in 5 minutes!

## Prerequisites

- [Node.js 20+](https://nodejs.org/)
- [pnpm](https://pnpm.io/installation) (`npm install -g pnpm`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Telegram Bot Token from [@BotFather](https://t.me/botfather)

## Step 1: Clone and Install

```bash
# Clone the repository
git clone https://github.com/your-org/telegram-gift-marketplace.git
cd telegram-gift-marketplace

# Install dependencies
pnpm install
```

## Step 2: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your values
nano .env
```

**Required Configuration:**
```env
# Get this from @BotFather
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrSTUvwxYZ

# Your local development URL
WEBAPP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## Step 3: Start Database Services

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Wait a few seconds for services to start
sleep 5
```

## Step 4: Setup Database

```bash
# Generate Prisma client
pnpm db:generate

# Run database migrations
pnpm db:migrate

# (Optional) Seed with demo data
pnpm --filter @repo/db db:seed
```

## Step 5: Start Development Servers

Open 3 terminal windows:

**Terminal 1 - API Server:**
```bash
pnpm --filter @repo/api dev
```

**Terminal 2 - Web App:**
```bash
pnpm --filter @repo/web dev
```

**Terminal 3 - Telegram Bot:**
```bash
pnpm --filter @repo/bot dev
```

## Step 6: Configure Telegram Bot

1. Open [@BotFather](https://t.me/botfather) in Telegram
2. Send `/mybots`
3. Select your bot
4. Choose "Menu Button"
5. Enter button text: `Open Marketplace`
6. Enter Web App URL: `http://localhost:3000` (or use ngrok for testing)

Set bot commands:
```
/setcommands

start - Start the bot and open marketplace
balance - Check your balance
deposit - Get deposit instructions
```

## Step 7: Test It Out!

1. Open your bot in Telegram
2. Send `/start`
3. Click "Open Marketplace" button
4. You should see the marketplace interface!

## Using Docker (Alternative)

Instead of running each service separately, use Docker Compose:

```bash
# Start everything
docker-compose up -d

# View logs
docker-compose logs -f

# Stop everything
docker-compose down
```

## Common Issues

### Port Already in Use

```bash
# Check what's using the port
lsof -i :3000
lsof -i :3001

# Kill the process
kill -9 <PID>
```

### Database Connection Error

```bash
# Restart database
docker-compose restart postgres

# Check database is running
docker-compose ps postgres
```

### Bot Not Responding

1. Check BOT_TOKEN is correct
2. Verify bot is running: `pnpm --filter @repo/bot dev`
3. Check bot logs for errors

### Telegram WebApp Not Loading

For local development, you need HTTPS:

```bash
# Install ngrok
brew install ngrok  # macOS
# or download from https://ngrok.com/

# Create tunnel
ngrok http 3000

# Use the HTTPS URL in @BotFather
# Example: https://abc123.ngrok.io
```

Update `.env`:
```env
WEBAPP_URL=https://abc123.ngrok.io
NEXT_PUBLIC_API_URL=https://abc123.ngrok.io/api
```

## Next Steps

- 📖 Read the [full README](README.md)
- 🏗️ Check the [Architecture docs](docs/ARCHITECTURE.md)
- 🚀 See [Deployment guide](docs/DEPLOYMENT.md)
- 🧪 Run [tests](docs/TESTING.md)
- 🤝 Learn how to [contribute](CONTRIBUTING.md)

## Scripts Reference

```bash
# Database
pnpm db:generate      # Generate Prisma client
pnpm db:migrate       # Create and apply migration
pnpm db:push          # Push schema without migration
pnpm db:studio        # Open Prisma Studio
pnpm db:seed          # Seed database with test data

# Development
pnpm dev              # Start all services (Turbo)
pnpm build            # Build all packages
pnpm typecheck        # Run TypeScript checks
pnpm lint             # Lint code

# Individual services
pnpm --filter @repo/api dev      # Start API only
pnpm --filter @repo/web dev      # Start Web only
pnpm --filter @repo/bot dev      # Start Bot only

# Docker
docker-compose up -d              # Start all services
docker-compose logs -f            # View logs
docker-compose restart api        # Restart specific service
docker-compose down -v            # Stop and remove volumes
```

## Development Tips

### Hot Reload

All services have hot reload enabled:
- API: Changes to `apps/api/src/**/*.ts` automatically restart
- Web: Changes to `apps/web/src/**/*.tsx` automatically refresh
- Bot: Changes to `packages/bot/src/**/*.ts` automatically restart

### Database Changes

After modifying `schema.prisma`:

```bash
# Create migration
pnpm db:migrate

# Or push without migration (dev only)
pnpm db:push
```

### View Database

```bash
# Open Prisma Studio
pnpm db:studio
```

Visit http://localhost:5555

### View Logs

```bash
# API logs
pnpm --filter @repo/api dev 2>&1 | tee api.log

# Database logs
docker-compose logs -f postgres

# Redis logs
docker-compose logs -f redis
```

## Production Checklist

Before deploying to production:

- [ ] Change all default passwords
- [ ] Set NODE_ENV=production
- [ ] Use strong BOT_TOKEN
- [ ] Configure ALLOWED_ORIGINS
- [ ] Setup SSL certificates
- [ ] Enable backups
- [ ] Setup monitoring
- [ ] Review security settings

See the [Deployment Guide](docs/DEPLOYMENT.md) for details.

## Getting Help

- 📚 Check the [documentation](docs/)
- 🐛 Report bugs via [GitHub Issues](https://github.com/your-org/telegram-gift-marketplace/issues)
- 💬 Ask questions in [Discussions](https://github.com/your-org/telegram-gift-marketplace/discussions)
- 📧 Email: support@your-domain.com

## Success! 🎉

You now have a fully functional Telegram Gift Marketplace running locally!

Start building your features or explore the codebase to understand how it works.
