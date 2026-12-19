import { Injectable, Logger } from '@nestjs/common';

export const OTP_PROVIDER = Symbol('OTP_PROVIDER');

export interface OtpProvider {
  sendOtp(phone: string, code: string, orgId: string): Promise<void>;
}

@Injectable()
export class DevOtpProvider implements OtpProvider {
  private readonly logger = new Logger(DevOtpProvider.name);

  async sendOtp(phone: string, _code: string, orgId: string): Promise<void> {
    const masked = phone.length > 4 ? `***${phone.slice(-4)}` : '***';
    this.logger.log(`Dispatched OTP to ${masked} for org ${orgId}`);
  }
}
