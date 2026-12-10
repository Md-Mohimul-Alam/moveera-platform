import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const port = Number(process.env.API_PORT) || 4000;

  await app.listen(port);

  console.log(`MOVEERA API running on port ${port}`);
}

void bootstrap();
