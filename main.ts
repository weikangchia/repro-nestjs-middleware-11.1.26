/**
 * Reproduction: NestJS Fastify adapter middleware skips controller root routes
 * after nestjs/nest#17094 (fix(platform-fastify): remove pathname ending slash)
 *
 * Run: npx tsx main.ts
 *
 * Expected: Both routes show middleware fired ✅
 * Actual (>=11.1.25): Root route @Get() shows middleware skipped ❌
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import {
  Controller,
  Get,
  Injectable,
  Module,
  Req,
} from '@nestjs/common';
import { RouterModule } from '@nestjs/core';
import type { MiddlewareConsumer, NestMiddleware, NestModule } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

// --- Middleware ---
@Injectable()
class AuthMiddleware implements NestMiddleware {
  use(req: any, _res: any, next: () => void) {
    req.middlewareFired = true;
    console.log(`  [Middleware] fired for: ${req.url}`);
    next();
  }
}

// --- Controller ---
@Controller(':campaignId/objectives')
class ObjectivesController {
  @Get()
  list(@Req() req: FastifyRequest) {
    return { route: 'GET /campaigns/:id/objectives', middlewareFired: !!(req.raw as any).middlewareFired };
  }

  @Get(':objectiveId')
  getOne(@Req() req: FastifyRequest) {
    return { route: 'GET /campaigns/:id/objectives/:objectiveId', middlewareFired: !!(req.raw as any).middlewareFired  };
  }
}

// --- Child Module (like ApiCampaignModule) ---
@Module({
  controllers: [ObjectivesController],
  providers: [AuthMiddleware],
})
class CampaignModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuthMiddleware).forRoutes(ObjectivesController);
  }
}

// --- Root Module (with RouterModule prefix, like your app.module.ts) ---
@Module({
  imports: [
    CampaignModule,
    RouterModule.register([{ path: 'campaigns', module: CampaignModule }]),
  ],
})
class AppModule {}

// --- Bootstrap & Test ---
async function main() {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: ['log', 'warn', 'error'] });
  await app.listen(3456);

  // Print registered routes
  const server = app.getHttpServer();
  console.log('\nRegistered routes:');
  console.log(server.printRoutes?.() ?? 'N/A');

  const version = (await import('@nestjs/platform-fastify/package.json', { with: { type: 'json' } })).default.version;
  console.log(`\n@nestjs/platform-fastify v${version}`);
  console.log('─'.repeat(50));

  const tests: [string, string][] = [
    ['GET /campaigns/abc/objectives/123', 'http://localhost:3456/campaigns/abc/objectives/123'],
    ['GET /campaigns/abc/objectives',     'http://localhost:3456/campaigns/abc/objectives'],
  ];

  let allPassed = true;
  for (const [label, url] of tests) {
    const res = await fetch(url);
    const body = await res.json() as { middlewareFired: boolean };
    const passed = body.middlewareFired;
    if (!passed) allPassed = false;
    console.log(`${passed ? '✅' : '❌'} ${label} → middlewareFired: ${passed}`);
  }

  console.log('─'.repeat(50));
  if (allPassed) {
    console.log('Result: All routes matched middleware correctly.');
  } else {
    console.log('Result: BUG CONFIRMED — middleware skipped for controller root route.');
    console.log('Cause: nestjs/nest#17094 removed pathname trailing slash in Fastify adapter regex matching.');
  }

  await app.close();
  process.exit(allPassed ? 0 : 1);
}

main();
