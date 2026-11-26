/**
 * Lógica pura (sin Prisma, sin `this`) de la guía de primeros pasos --
 * separada a propósito de onboarding.service.ts para poder probarla sin
 * base de datos, mismo patrón que dashboard-rangos.util.ts.
 */
import { ONBOARDING_PASOS, OnboardingPasoClave } from './onboarding.constants';

export interface OnboardingPreferencias {
  cerrado: boolean;
  pasosMarcados: OnboardingPasoClave[];
  trabajoSolo: boolean;
  guiaRolVista: boolean;
  mostrarSiempre: boolean;
}

export const ONBOARDING_PREFERENCIAS_DEFAULT: OnboardingPreferencias = {
  cerrado: false,
  pasosMarcados: [],
  trabajoSolo: false,
  guiaRolVista: false,
  mostrarSiempre: false,
};

const PASOS_SET = new Set<string>(ONBOARDING_PASOS);

/**
 * Extrae `preferencias.onboarding` de la columna `Usuario.preferencias`
 * (Json? -- puede ser null, `{}`, o venir de una fila vieja sin esta
 * clave) con valores por defecto seguros. Nunca lanza: cualquier forma
 * inesperada cae a los defaults, igual que una fila nueva.
 */
export function normalizarOnboarding(preferencias: unknown): OnboardingPreferencias {
  const raw =
    preferencias && typeof preferencias === 'object'
      ? (preferencias as Record<string, unknown>).onboarding
      : undefined;

  if (!raw || typeof raw !== 'object') {
    return { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] };
  }
  const r = raw as Record<string, unknown>;

  const pasosMarcados = Array.isArray(r.pasosMarcados)
    ? (r.pasosMarcados.filter(
        (p): p is OnboardingPasoClave => typeof p === 'string' && PASOS_SET.has(p),
      ) as OnboardingPasoClave[])
    : [];

  return {
    cerrado: r.cerrado === true,
    pasosMarcados,
    trabajoSolo: r.trabajoSolo === true,
    guiaRolVista: r.guiaRolVista === true,
    mostrarSiempre: r.mostrarSiempre === true,
  };
}

/** Parche aceptado por el PATCH -- todos los campos opcionales. */
export interface OnboardingPatch {
  cerrado?: boolean;
  trabajoSolo?: boolean;
  guiaRolVista?: boolean;
  mostrarSiempre?: boolean;
  pasosMarcados?: OnboardingPasoClave[];
}

/**
 * Fusiona un parche sobre las preferencias ya guardadas: solo reemplaza
 * los campos efectivamente enviados (`undefined` = "no tocar"), y
 * `pasosMarcados` se UNE con lo ya guardado (nunca se reemplaza, nunca se
 * duplica) -- un paso marcado una vez queda marcado para siempre, aunque
 * un PATCH posterior no lo repita.
 */
export function fusionarOnboarding(
  actual: OnboardingPreferencias,
  patch: OnboardingPatch,
): OnboardingPreferencias {
  return {
    cerrado: patch.cerrado !== undefined ? patch.cerrado : actual.cerrado,
    trabajoSolo: patch.trabajoSolo !== undefined ? patch.trabajoSolo : actual.trabajoSolo,
    guiaRolVista: patch.guiaRolVista !== undefined ? patch.guiaRolVista : actual.guiaRolVista,
    mostrarSiempre: patch.mostrarSiempre !== undefined ? patch.mostrarSiempre : actual.mostrarSiempre,
    pasosMarcados:
      patch.pasosMarcados !== undefined
        ? Array.from(new Set([...actual.pasosMarcados, ...patch.pasosMarcados]))
        : actual.pasosMarcados,
  };
}

/**
 * Fusiona el `onboarding` ya calculado dentro de la columna `preferencias`
 * completa, conservando cualquier otra clave que ya hubiera ahí (ej. una
 * futura preferencia ajena a onboarding). `Json` de Prisma puede llegar
 * como `null`, array, u otro primitivo -- solo se conserva cuando es
 * efectivamente un objeto plano.
 */
export function fusionarPreferenciasJson(
  preferenciasPrevias: unknown,
  onboardingFusionado: OnboardingPreferencias,
): Record<string, unknown> {
  const base =
    typeof preferenciasPrevias === 'object' &&
    preferenciasPrevias !== null &&
    !Array.isArray(preferenciasPrevias)
      ? (preferenciasPrevias as Record<string, unknown>)
      : {};
  return { ...base, onboarding: onboardingFusionado };
}

export interface PasoEstado {
  clave: OnboardingPasoClave;
  hecho: boolean;
  marcadoManual: boolean;
  aplica: boolean;
}

/** Datos ya resueltos (conteos > 0 / booleans) que calcularPasos necesita. */
export interface DatosPasos {
  hayDatosCompletos: boolean;
  hayServicioActivo: boolean;
  hayEmpleadoReal: boolean;
  hayMetodoPagoNoEfectivo: boolean;
  hayAperturaCaja: boolean;
  hayCliente: boolean;
  hayVentaOCita: boolean;
}

/**
 * El paso de horarios no aplica si el dueño marcó que trabaja solo, o si
 * todavía no tiene ningún empleado real (nada que configurarle horario) --
 * en ambos casos no tiene sentido pedírselo.
 */
export function aplicaHorarios(trabajoSolo: boolean, hayEmpleadoReal: boolean): boolean {
  return !trabajoSolo && hayEmpleadoReal;
}

function construirPaso(
  clave: OnboardingPasoClave,
  hechoAuto: boolean,
  aplica: boolean,
  prefs: OnboardingPreferencias,
): PasoEstado {
  const marcadoManual = prefs.pasosMarcados.includes(clave);
  return { clave, aplica, marcadoManual, hecho: hechoAuto || marcadoManual };
}

/** Calcula los 9 pasos con sus 4 campos (clave, hecho, marcadoManual, aplica). */
export function calcularPasos(datos: DatosPasos, prefs: OnboardingPreferencias): PasoEstado[] {
  const horariosAplica = aplicaHorarios(prefs.trabajoSolo, datos.hayEmpleadoReal);
  return [
    construirPaso('datos', datos.hayDatosCompletos, true, prefs),
    construirPaso('servicios', datos.hayServicioActivo, true, prefs),
    construirPaso('equipo', datos.hayEmpleadoReal || prefs.trabajoSolo, true, prefs),
    // horarios es SOLO manual, igual que itbis: POST /empleados ya crea 7
    // horarios activos por defecto al dar de alta un empleado, así que
    // detectarlo automáticamente marcaba el paso como hecho de inmediato
    // sin que el dueño hubiera revisado nada (ver FASE 1b).
    construirPaso('horarios', false, horariosAplica, prefs),
    construirPaso('metodosPago', datos.hayMetodoPagoNoEfectivo, true, prefs),
    // itbis es SOLO manual -- nunca se detecta automáticamente (ver COMMIT 2).
    construirPaso('itbis', false, true, prefs),
    construirPaso('caja', datos.hayAperturaCaja, true, prefs),
    construirPaso('cliente', datos.hayCliente, true, prefs),
    construirPaso('primerMovimiento', datos.hayVentaOCita, true, prefs),
  ];
}

/** `completa` = todos los pasos con `aplica=true` están `hecho=true`. */
export function calcularCompleta(pasos: PasoEstado[]): boolean {
  return pasos.filter((p) => p.aplica).every((p) => p.hecho);
}

/** `elegible` = la empresa se creó en o después de la fecha de corte. */
export function calcularElegible(empresaCreatedAt: Date, desde: Date): boolean {
  return empresaCreatedAt.getTime() >= desde.getTime();
}

/** `mostrar` = (elegible por fecha, o forzado con mostrarSiempre) y no cerrada. */
export function calcularMostrar(
  elegible: boolean,
  mostrarSiempre: boolean,
  cerrado: boolean,
): boolean {
  return (elegible || mostrarSiempre) && !cerrado;
}
