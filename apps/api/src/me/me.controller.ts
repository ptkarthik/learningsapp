import { Body, Controller, Get, HttpCode, Ip, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type RequestUser } from '../common/decorators.js';
import { MeService } from './me.service.js';
import { HeartbeatDto, OnboardingDto, ProfileUpdateDto } from './me.dto.js';

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get()
  get(@CurrentUser() user: RequestUser) {
    return this.me.getMe(user);
  }

  @Post('onboarding')
  @HttpCode(200)
  onboarding(@CurrentUser() user: RequestUser, @Body() body: OnboardingDto, @Ip() ip: string) {
    return this.me.completeOnboarding(user, body, ip);
  }

  @Patch('profile')
  update(@CurrentUser() user: RequestUser, @Body() body: ProfileUpdateDto, @Ip() ip: string) {
    return this.me.updateProfile(user, body, ip);
  }

  @Post('activity/heartbeat')
  @HttpCode(200)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  heartbeat(@CurrentUser() user: RequestUser, @Body() body: HeartbeatDto) {
    return this.me.heartbeat(user, body.activeSeconds);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: RequestUser) {
    return this.me.dashboard(user);
  }
}
