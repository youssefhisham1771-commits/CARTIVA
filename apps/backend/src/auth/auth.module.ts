import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma.module';
import { RedisModule } from '../redis.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthEmailService } from './email.service';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret || secret.length < 32) {
          throw new Error(
            'JWT_ACCESS_SECRET must be configured with at least 32 characters',
          );
        }

        return {
          secret,
          signOptions: {
            algorithm: 'HS256' as const,
            expiresIn: 15 * 60,
            issuer: 'cartiva-api',
            audience: 'cartiva-clients',
          },
          verifyOptions: {
            algorithms: ['HS256'],
            issuer: 'cartiva-api',
            audience: 'cartiva-clients',
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthEmailService, JwtAuthGuard, AuthRateLimitGuard],
  exports: [AuthService, AuthEmailService, JwtAuthGuard, JwtModule],
})
export class AuthModule {}
