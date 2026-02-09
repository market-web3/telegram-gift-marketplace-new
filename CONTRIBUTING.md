# Contributing Guide

Thank you for your interest in contributing to the Telegram Gift Marketplace!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/telegram-gift-marketplace.git`
3. Install dependencies: `pnpm install`
4. Create a branch: `git checkout -b feature/your-feature-name`

## Development Workflow

### Setup Development Environment

```bash
# Copy environment file
cp .env.example .env

# Edit with your values
nano .env

# Start services
docker-compose up -d postgres redis

# Generate Prisma client
pnpm db:generate

# Run migrations
pnpm db:migrate

# Seed database (optional)
pnpm db:seed
```

### Running in Development

```bash
# Terminal 1: API
pnpm --filter @repo/api dev

# Terminal 2: Web
pnpm --filter @repo/web dev

# Terminal 3: Bot
pnpm --filter @repo/bot dev
```

## Code Style

### TypeScript

- Use TypeScript strict mode
- Prefer `interface` over `type` for object shapes
- Use explicit return types for functions
- Avoid `any`, use `unknown` if needed

### Naming Conventions

- **Files**: kebab-case (`user-service.ts`)
- **Components**: PascalCase (`GiftCard.tsx`)
- **Functions**: camelCase (`createListing`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_PRICE`)
- **Interfaces**: PascalCase with `I` prefix optional (`User` or `IUser`)

### Code Organization

```
src/
  ├── components/       # React components
  ├── hooks/           # Custom React hooks
  ├── lib/             # Utility functions
  ├── services/        # Business logic
  ├── routes/          # API routes
  └── middleware/      # API middleware
```

## Database Changes

### Creating a Migration

```bash
# Make changes to prisma/schema.prisma
# Then run:
pnpm db:migrate

# Name your migration descriptively
# Example: add_gift_rating_field
```

### Migration Guidelines

- One migration per feature
- Test migrations before committing
- Write reversible migrations when possible
- Document breaking changes

## Testing

### Before Submitting

- [ ] Code follows style guide
- [ ] All TypeScript types are correct
- [ ] No linting errors: `pnpm lint`
- [ ] No type errors: `pnpm typecheck`
- [ ] Tested manually in development
- [ ] Added/updated tests if needed
- [ ] Updated documentation if needed

### Writing Tests

```typescript
// tests/services/marketplace.test.ts
import { describe, it, expect } from 'vitest';
import { marketplaceService } from '@/services/marketplace';

describe('MarketplaceService', () => {
  describe('createListing', () => {
    it('should create listing successfully', async () => {
      // Arrange
      const input = {
        giftId: 'test-gift-id',
        sellerId: 'test-seller-id',
        price: 100,
      };

      // Act
      const result = await marketplaceService.createListing(input);

      // Assert
      expect(result).toBeDefined();
      expect(result.price).toBe(100);
    });

    it('should throw error if gift not found', async () => {
      // Arrange
      const input = {
        giftId: 'non-existent',
        sellerId: 'test-seller-id',
        price: 100,
      };

      // Act & Assert
      await expect(marketplaceService.createListing(input))
        .rejects
        .toThrow('Gift not found');
    });
  });
});
```

## Pull Request Process

### Before Opening PR

1. Update from main: `git pull origin main`
2. Resolve conflicts if any
3. Test thoroughly
4. Update documentation
5. Write clear commit messages

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add gift filtering by rarity
fix: prevent double-spending in purchase flow
docs: update API documentation
refactor: simplify marketplace service logic
test: add tests for offer system
chore: update dependencies
```

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Tested locally
- [ ] Added/updated tests
- [ ] All tests pass

## Screenshots (if applicable)
Add screenshots here

## Checklist
- [ ] Code follows style guide
- [ ] Self-reviewed code
- [ ] Commented complex logic
- [ ] Updated documentation
- [ ] No breaking changes (or documented)
```

## Areas for Contribution

### High Priority

- [ ] Gift withdrawal to Telegram
- [ ] Real TON blockchain integration
- [ ] Comprehensive test suite
- [ ] Performance optimizations
- [ ] Security audit

### Features

- [ ] Gift preview images
- [ ] Auction system
- [ ] Bulk operations
- [ ] Advanced search
- [ ] User reputation system
- [ ] Admin dashboard
- [ ] Mobile apps

### Improvements

- [ ] Better error messages
- [ ] Loading states
- [ ] Retry logic
- [ ] Rate limiting
- [ ] Caching strategy
- [ ] WebSocket for real-time updates

### Documentation

- [ ] Video tutorials
- [ ] Architecture diagrams
- [ ] API examples
- [ ] Troubleshooting guide
- [ ] Translation

## Code Review Guidelines

### As a Reviewer

- Be respectful and constructive
- Explain the "why" behind suggestions
- Approve when ready, request changes if needed
- Test the changes if possible

### As an Author

- Respond to all comments
- Don't take criticism personally
- Be open to suggestions
- Update based on feedback

## Architecture Decisions

### When to Create a New Service

Create a new service when:
- Logic is complex (>100 lines)
- Reused across multiple routes
- Has distinct business domain
- Needs transaction management

### When to Add a Database Index

Add index when:
- Query is slow (>100ms)
- Column used in WHERE clause frequently
- Column used in JOIN conditions
- Compound index for multiple columns

### When to Use Redis

Use Redis for:
- Distributed locks
- Rate limiting
- Session storage
- Real-time pub/sub
- Temporary data (TTL)

## Security

### Reporting Vulnerabilities

**DO NOT** open public issues for security vulnerabilities.

Instead:
1. Email security@your-domain.com
2. Include detailed description
3. Steps to reproduce
4. Potential impact

### Security Best Practices

- Never commit secrets
- Validate all user input
- Use parameterized queries
- Implement rate limiting
- Log security events
- Keep dependencies updated

## Performance

### Optimization Checklist

- [ ] Database queries optimized
- [ ] Indexes added where needed
- [ ] N+1 queries avoided
- [ ] Pagination implemented
- [ ] Caching strategy in place
- [ ] Bundle size minimized

### Database Query Tips

```typescript
// ❌ Bad: N+1 query
const listings = await prisma.listing.findMany();
for (const listing of listings) {
  const gift = await prisma.gift.findUnique({ where: { id: listing.giftId } });
}

// ✅ Good: Single query with include
const listings = await prisma.listing.findMany({
  include: { gift: true }
});
```

## Community

### Communication Channels

- GitHub Issues: Bug reports and feature requests
- Discussions: Questions and ideas
- Discord: Real-time chat (coming soon)
- Twitter: Updates and announcements

### Code of Conduct

- Be respectful and inclusive
- Welcome newcomers
- Give constructive feedback
- Focus on the code, not the person
- No harassment or discrimination

## Recognition

Contributors will be:
- Listed in README
- Mentioned in release notes
- Invited to maintainer team (for significant contributions)

## Questions?

- Check existing issues and discussions
- Read documentation
- Ask in discussions
- Email: hello@your-domain.com

---

Thank you for contributing! 🎉
