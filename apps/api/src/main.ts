import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import helmet from 'helmet';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);

  const port = configService.get<number>('API_PORT') || 4000;
  const mongoUri = configService.getOrThrow<string>('MONGODB_URI');
  const sessionSecret = configService.getOrThrow<string>('SESSION_SECRET');

  // Admin frontend origins.
  const adminUrl = configService.getOrThrow<string>('ADMIN_URL');

  // Public customer-facing website origins.
  const publicWebsiteUrl =
    configService.get<string>('PUBLIC_WEBSITE_URL') || '';

  // Allow both Admin and public website origins.
  const allowedOrigins = `${adminUrl},${publicWebsiteUrl}`
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Trust the reverse proxy in production.
  if (process.env.NODE_ENV === 'production') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  // CORS with session-cookie support.
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      // Allow non-browser requests such as curl.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Security headers.
  app.use(helmet());

  // Global request validation.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Persistent MongoDB-backed sessions.
  app.use(
    session({
      name: 'moveera.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        mongoUrl: mongoUri,
        collectionName: 'sessions',
        ttl: 8 * 60 * 60,
      }),
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 8 * 60 * 60 * 1000,
      },
    }),
  );

  await app.listen(port);

  console.log(`MOVEERA API running on port ${port}`);
  console.log('Allowed frontend origins:', allowedOrigins);
}

void bootstrap();
