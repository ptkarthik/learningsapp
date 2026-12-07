import { createZodDto } from 'nestjs-zod';
import { heartbeatSchema, onboardingSchema, profileUpdateSchema, roleChangeSchema } from '@devskill/shared';

export class OnboardingDto extends createZodDto(onboardingSchema) {}
export class ProfileUpdateDto extends createZodDto(profileUpdateSchema) {}
export class HeartbeatDto extends createZodDto(heartbeatSchema) {}
export class RoleChangeDto extends createZodDto(roleChangeSchema) {}
