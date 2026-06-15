# NestJS Fastify Middleware Regression Reproduction

Demonstrates that after [nestjs/nest#17094](https://github.com/nestjs/nest/pull/17094), middleware registered via `forRoutes(ControllerClass)` no longer fires for controller root routes (`@Get()` without a sub-path) on the Fastify adapter.

## Setup

```bash
npm install
```

## Reproduce the bug (v11.1.25+)

```bash
npm start
# or
npm run test:bad
```

Expected output:
```
❌ GET /campaigns/abc/objectives → middlewareFired: false
```

## Verify fix (v11.1.24)

```bash
npm run test:good
```

Expected output:
```
✅ GET /campaigns/abc/objectives → middlewareFired: true
```
