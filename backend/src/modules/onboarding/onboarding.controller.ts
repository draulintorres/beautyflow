import { Controller, Get, Patch, Body } from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import { PatchOnboardingPreferenciasDto } from './dto/patch-onboarding-preferencias.dto';
import { Roles } from '../../core/auth/decorators/auth.decorators';

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  /** La guía de primeros pasos es exclusiva de OWNER y ADMIN. */
  @Get('estado')
  @Roles('OWNER', 'ADMIN')
  estado() {
    return this.onboarding.estado();
  }

  /**
   * Para TODOS los roles autenticados (sin @Roles): es sobre las
   * preferencias del propio usuario (guiaRolVista en particular lo usan
   * todos los roles, no solo OWNER/ADMIN), nunca sobre otro.
   */
  @Patch('preferencias')
  actualizarPreferencias(@Body() dto: PatchOnboardingPreferenciasDto) {
    return this.onboarding.actualizarPreferencias(dto);
  }
}
