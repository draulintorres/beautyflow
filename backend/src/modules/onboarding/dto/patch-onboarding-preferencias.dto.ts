import { IsArray, IsBoolean, IsIn, IsOptional, ArrayMaxSize, ArrayUnique } from 'class-validator';
import { ONBOARDING_PASOS, OnboardingPasoClave } from '../onboarding.constants';

/**
 * Todos los campos opcionales: el PATCH solo reemplaza lo enviado (ver
 * fusionarOnboarding en onboarding.util.ts). El ValidationPipe global
 * (whitelist + forbidNonWhitelisted, ver main.ts) ya rechaza con 400
 * cualquier clave fuera de esta lista.
 */
export class PatchOnboardingPreferenciasDto {
  @IsOptional()
  @IsBoolean()
  cerrado?: boolean;

  @IsOptional()
  @IsBoolean()
  trabajoSolo?: boolean;

  @IsOptional()
  @IsBoolean()
  guiaRolVista?: boolean;

  @IsOptional()
  @IsBoolean()
  mostrarSiempre?: boolean;

  /** Lista cerrada de 9 claves (ONBOARDING_PASOS) -- máximo 9, sin duplicados. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ONBOARDING_PASOS.length)
  @ArrayUnique()
  @IsIn(ONBOARDING_PASOS, { each: true })
  pasosMarcados?: OnboardingPasoClave[];
}
