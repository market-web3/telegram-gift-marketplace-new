# Deployment Guide

## Prerequisites

- Domain name
- SSL certificate
- VPS or Cloud Server (4GB+ RAM recommended)
- Docker & Docker Compose installed
- Telegram Bot Token

## Production Setup

### 1. Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo apt install docker-compose -y

# Create app user
sudo useradd -m -s /bin/bash telegram-marketplace
sudo usermod -aG docker telegram-marketplace
```

### 2. Clone Repository

```bash
sudo su - telegram-marketplace
git clone https://github.com/your-org/telegram-gift-marketplace.git
cd telegram-gift-marketplace
```

### 3. Configure Environment

```bash
cp .env.example .env
nano .env
```

Update these values:

```env
# Use strong passwords
POSTGRES_PASSWORD=your_strong_password_here

# Your bot token from @BotFather
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrSTUvwxYZ

# Your production domain
WEBAPP_URL=https://your-domain.com
NEXT_PUBLIC_API_URL=https://api.your-domain.com/api

# Restrict origins in production
ALLOWED_ORIGINS=https://your-domain.com

# Production mode
NODE_ENV=production
```

### 4. Setup Database

```bash
# Start database services
docker-compose up -d postgres redis

# Wait for database to be ready
sleep 10

# Run migrations
docker-compose run --rm api pnpm --filter @repo/db db:migrate

# Optional: Seed with demo data
docker-compose run --rm api pnpm --filter @repo/db db:seed
```

### 5. Build and Start Services

```bash
# Build all containers
docker-compose build

# Start all services
docker-compose up -d

# Check logs
docker-compose logs -f
```

### 6. Setup Nginx Reverse Proxy

```bash
sudo apt install nginx -y
```

Create `/etc/nginx/sites-available/telegram-marketplace`:

```nginx
# API
server {
    listen 80;
    server_name api.your-domain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Web App
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/telegram-marketplace /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 7. Setup SSL with Let's Encrypt

```bash
sudo apt install certbot python3-certbot-nginx -y

# Get certificates
sudo certbot --nginx -d your-domain.com -d api.your-domain.com

# Auto-renewal
sudo certbot renew --dry-run
```

### 8. Configure Telegram Bot

1. Open [@BotFather](https://t.me/botfather)
2. Send `/setmenubutton`
3. Select your bot
4. Send button text: "Open Marketplace"
5. Send Web App URL: `https://your-domain.com`

Set bot commands:

```
start - Start the bot and open marketplace
balance - Check your balance
deposit - Get deposit instructions
```

### 9. Setup Monitoring

#### Docker Stats

```bash
docker stats
```

#### Database Monitoring

```bash
docker-compose exec postgres psql -U postgres -d telegram_marketplace -c "
SELECT schemaname,relname,n_live_tup 
FROM pg_stat_user_tables 
ORDER BY n_live_tup DESC;
"
```

#### Logs

```bash
# View all logs
docker-compose logs -f

# View specific service
docker-compose logs -f api

# Save logs to file
docker-compose logs --no-color > app.log
```

### 10. Backup Strategy

#### Database Backup

```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/telegram-marketplace/backups"

mkdir -p $BACKUP_DIR

docker-compose exec -T postgres pg_dump -U postgres telegram_marketplace | \
  gzip > $BACKUP_DIR/db_backup_$DATE.sql.gz

# Keep only last 7 days
find $BACKUP_DIR -name "db_backup_*.sql.gz" -mtime +7 -delete

echo "Backup completed: $BACKUP_DIR/db_backup_$DATE.sql.gz"
```

Setup cron:

```bash
crontab -e

# Add this line for daily backups at 2 AM
0 2 * * * /home/telegram-marketplace/telegram-gift-marketplace/backup.sh
```

#### Restore Backup

```bash
gunzip < backup.sql.gz | docker-compose exec -T postgres psql -U postgres telegram_marketplace
```

## Scaling

### Horizontal Scaling

Run multiple API instances behind a load balancer:

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  api-1:
    extends:
      file: docker-compose.yml
      service: api
    container_name: telegram-marketplace-api-1

  api-2:
    extends:
      file: docker-compose.yml
      service: api
    container_name: telegram-marketplace-api-2
    ports:
      - "3002:3001"

  api-3:
    extends:
      file: docker-compose.yml
      service: api
    container_name: telegram-marketplace-api-3
    ports:
      - "3003:3001"
```

Update Nginx:

```nginx
upstream api_backend {
    least_conn;
    server localhost:3001;
    server localhost:3002;
    server localhost:3003;
}

server {
    listen 80;
    server_name api.your-domain.com;

    location / {
        proxy_pass http://api_backend;
        # ... rest of config
    }
}
```

### Database Optimization

```sql
-- Add connection pooling
-- In .env
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=20&pool_timeout=10"

-- Create indexes for common queries
CREATE INDEX CONCURRENTLY idx_listings_status_price ON listings(status, price);
CREATE INDEX CONCURRENTLY idx_gifts_owner_status ON gifts(owner_id, status);
CREATE INDEX CONCURRENTLY idx_transactions_user_created ON transactions(from_user_id, created_at);
```

### Redis Cluster

For high availability:

```yaml
redis-master:
  image: redis:7-alpine
  command: redis-server --appendonly yes

redis-replica:
  image: redis:7-alpine
  command: redis-server --slaveof redis-master 6379
```

## Security Checklist

- [ ] Change default passwords
- [ ] Enable firewall (ufw)
- [ ] Use SSL/TLS for all connections
- [ ] Restrict database access
- [ ] Set up fail2ban
- [ ] Regular security updates
- [ ] Enable Docker content trust
- [ ] Use secrets management
- [ ] Regular backups
- [ ] Monitor logs for suspicious activity

## Health Checks

```bash
# API Health
curl https://api.your-domain.com/health

# Database connection
docker-compose exec postgres pg_isready

# Redis connection
docker-compose exec redis redis-cli ping
```

## Troubleshooting

### Container won't start

```bash
docker-compose logs api
docker-compose ps
```

### Database connection issues

```bash
docker-compose exec api ping postgres
docker-compose exec postgres psql -U postgres -c "SELECT 1"
```

### High memory usage

```bash
docker stats
docker-compose restart
```

### Reset everything

```bash
docker-compose down -v
docker-compose up -d
```

## Performance Tuning

### Prisma Connection Pooling

```typescript
// packages/db/src/index.ts
export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pooling
  connectionLimit: 20,
});
```

### PostgreSQL Settings

Edit `docker-compose.yml`:

```yaml
postgres:
  command: >
    postgres
    -c max_connections=200
    -c shared_buffers=256MB
    -c effective_cache_size=1GB
    -c maintenance_work_mem=64MB
    -c checkpoint_completion_target=0.9
    -c wal_buffers=16MB
    -c default_statistics_target=100
```

### Redis Settings

```yaml
redis:
  command: >
    redis-server
    --maxmemory 512mb
    --maxmemory-policy allkeys-lru
    --save 60 1000
```

## Maintenance

### Update Application

```bash
git pull
docker-compose build
docker-compose up -d
```

### Vacuum Database

```bash
docker-compose exec postgres psql -U postgres telegram_marketplace -c "VACUUM ANALYZE;"
```

### Clear Redis Cache

```bash
docker-compose exec redis redis-cli FLUSHALL
```

## Support

For issues:
1. Check logs: `docker-compose logs -f`
2. Verify configuration: `cat .env`
3. Test connectivity: `curl https://api.your-domain.com/health`
4. Check GitHub Issues
5. Contact support
