import 'reflect-metadata';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ERROR_CODES } from '@fixloop/shared-types';
import { AppModule } from './app.module';
import { ProblemException } from './common/errors/problem.exception';
import { ProblemDetailsFilter } from './common/filters/problem-details.filter';
import { loadAppConfig } from './config/app-config';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('v1');
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (validationErrors) => {
        const errors = validationErrors.flatMap((err) =>
          Object.values(err.constraints ?? {}).map((message) => ({
            field: err.property,
            message,
          })),
        );
        return new ProblemException(
          ERROR_CODES.VALIDATION_FAILED,
          400,
          'Request validation failed.',
          errors,
        );
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('FixLoop API')
    .setDescription('Multi-tenant maintenance and intelligence platform API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('v1/docs', app, document);
}

async function bootstrap(): Promise<void> {
  const config = loadAppConfig();
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(config.port);
}

if (require.main === module) {
  void bootstrap();
}
