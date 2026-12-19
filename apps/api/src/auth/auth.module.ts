import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { JwtTokenService } from './jwt.service';
import { DevOtpProvider, OTP_PROVIDER } from './otp-provider';
import { RolesGuard } from './roles.guard';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtTokenService,
    JwtAuthGuard,
    RolesGuard,
    {
      provide: OTP_PROVIDER,
      useClass: DevOtpProvider,
    },
  ],
  exports: [JwtTokenService, JwtAuthGuard, RolesGuard, AuthService],
})
export class AuthModule {}
