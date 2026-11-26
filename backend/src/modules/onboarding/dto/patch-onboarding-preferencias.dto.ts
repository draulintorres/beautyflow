import { IsArray, IsBoolean, IsIn, IsOptional, ArrayMaxSize, ArrayUnique } from 'class-validator';
import { Transform } from 'class-transformer';
import { ONBOARDING_PASOS, OnboardingPasoClave } from '../onboarding.constants';

/**
 * Todos los campos opcionales: el PATCH solo reemplaza lo enviado (ver
 * fusionarOnboarding en onboarding.util.ts). El ValidationPipe global
 * (whitelist + forbidNonWhitelisted, ver main.ts) ya rechaza con 400
 * cualquier clave fuera de esta lista.
 *
 * El mismo ValidationPipe global trae `transformOptions:
 * { enableImplicitConversion: true }` -- para un campo `boolean` sin tipo
 * explícito, class-transformer coacciona CUALQUIER string no vacío (`'si'`,
 * `'false'`, etc.) y cualquier número distinto de 0 a `true` ANTES de que
 * `@IsBoolean()` llegue a evaluar (hallazgo de la FASE 1, confirmado
 * también reproducible con `UpdateEmpresaDto.permiteFiao`, preexistente y
 * ajeno a este módulo -- no se toca el pipe global). `@Transform` con
 * `({ obj, key }) => obj[key]` lee el valor CRUDO del body original en vez
 * del ya convertido, así que `@IsBoolean()` sí rechaza esos casos --
 * SOLO para los 4 booleanos de este DTO, sin tocar nada fuera de él.
 */
export class PatchOnboardingPreferenciasDto {
  @IsOptional()
  @Transform(({ obj, key }) => obj[key])
  @IsBoolean()
  cerrado?: boolean;

  @IsOptional()
  @Transform(({ obj, key }) => obj[key])
  @IsBoolean()
  trabajoSolo?: boolean;

  @IsOptional()
  @Transform(({ obj, key }) => obj[key])
  @IsBoolean()
  guiaRolVista?: boolean;

  @IsOptional()
  @Transform(({ obj, key }) => obj[key])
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
