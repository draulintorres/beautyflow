/**
 * Las 9 claves de paso válidas de la guía de primeros pasos. Lista
 * cerrada: el DTO del PATCH rechaza con 400 cualquier otra clave.
 */
export const ONBOARDING_PASOS = [
  'datos',
  'servicios',
  'equipo',
  'horarios',
  'metodosPago',
  'itbis',
  'caja',
  'cliente',
  'primerMovimiento',
] as const;

export type OnboardingPasoClave = (typeof ONBOARDING_PASOS)[number];

/**
 * Fecha de corte: solo empresas creadas en o después de esta fecha son
 * "elegibles" para ver la guía automáticamente (empresas anteriores no la
 * ven, salvo que el usuario fuerce mostrarSiempre). Mutable solo a través
 * de `setOnboardingDesdeParaPruebas` -- nunca se reasigna desde código de
 * producción, existe así para que las pruebas unitarias puedan mover la
 * fecha de corte sin depender del reloj real.
 */
let onboardingDesde = new Date('2026-11-26T00:00:00.000Z');

export function getOnboardingDesde(): Date {
  return onboardingDesde;
}

/** Solo para pruebas. Nunca llamar desde código que no sea un test. */
export function setOnboardingDesdeParaPruebas(fecha: Date): void {
  onboardingDesde = fecha;
}
