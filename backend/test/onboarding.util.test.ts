import test from 'node:test';
import * as assert from 'node:assert/strict';
import {
  normalizarOnboarding,
  fusionarOnboarding,
  fusionarPreferenciasJson,
  calcularPasos,
  aplicaHorarios,
  calcularElegible,
  calcularMostrar,
  calcularCompleta,
  ONBOARDING_PREFERENCIAS_DEFAULT,
} from '../src/modules/onboarding/onboarding.util';

// ---------- normalizarOnboarding ----------

test('normalizarOnboarding: preferencias null -> defaults, pasosMarcados vacío', () => {
  const r = normalizarOnboarding(null);
  assert.deepEqual(r, { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] });
});

test('normalizarOnboarding: objeto sin clave "onboarding" -> defaults', () => {
  const r = normalizarOnboarding({});
  assert.deepEqual(r, { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] });
});

test('normalizarOnboarding: filtra claves de pasosMarcados que no son válidas', () => {
  const r = normalizarOnboarding({
    onboarding: { pasosMarcados: ['itbis', 'noexiste', 'caja', 123] },
  });
  assert.deepEqual(r.pasosMarcados, ['itbis', 'caja']);
});

test('normalizarOnboarding: lee cerrado/trabajoSolo/guiaRolVista/mostrarSiempre reales', () => {
  const r = normalizarOnboarding({
    onboarding: { cerrado: true, trabajoSolo: true, guiaRolVista: true, mostrarSiempre: true },
  });
  assert.equal(r.cerrado, true);
  assert.equal(r.trabajoSolo, true);
  assert.equal(r.guiaRolVista, true);
  assert.equal(r.mostrarSiempre, true);
});

// ---------- aplicaHorarios ----------

test('aplicaHorarios: false si trabaja solo, aunque tenga empleados reales', () => {
  assert.equal(aplicaHorarios(true, true), false);
});

test('aplicaHorarios: false si no tiene empleados reales, aunque no trabaje solo', () => {
  assert.equal(aplicaHorarios(false, false), false);
});

test('aplicaHorarios: true solo cuando no trabaja solo Y sí tiene empleados reales', () => {
  assert.equal(aplicaHorarios(false, true), true);
});

// ---------- calcularPasos ----------

const DATOS_VACIOS = {
  hayDatosCompletos: false,
  hayServicioActivo: false,
  hayEmpleadoReal: false,
  hayMetodoPagoNoEfectivo: false,
  hayAperturaCaja: false,
  hayCliente: false,
  hayVentaOCita: false,
};

test('calcularPasos: empresa nueva y vacía -> los 9 pasos, horarios con aplica=false', () => {
  const pasos = calcularPasos(DATOS_VACIOS, { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] });
  assert.equal(pasos.length, 9);
  for (const p of pasos) {
    if (p.clave === 'horarios') {
      assert.equal(p.aplica, false);
    } else {
      assert.equal(p.aplica, true);
    }
    assert.equal(p.hecho, false);
    assert.equal(p.marcadoManual, false);
  }
});

test('calcularPasos: trabajoSolo=true -> equipo hecho=true automáticamente, horarios no aplica', () => {
  const pasos = calcularPasos(DATOS_VACIOS, {
    ...ONBOARDING_PREFERENCIAS_DEFAULT,
    trabajoSolo: true,
    pasosMarcados: [],
  });
  const equipo = pasos.find((p) => p.clave === 'equipo')!;
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(equipo.hecho, true);
  assert.equal(equipo.marcadoManual, false); // hecho por trabajoSolo, no por marcado manual
  assert.equal(horarios.aplica, false);
});

test('calcularPasos: hay empleado real -> horarios sí aplica, pero sigue sin hecho (es manual)', () => {
  const pasos = calcularPasos(
    { ...DATOS_VACIOS, hayEmpleadoReal: true },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] },
  );
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.aplica, true);
  assert.equal(horarios.hecho, false);
  assert.equal(horarios.marcadoManual, false);
});

// ---------- horarios: SOLO manual desde FASE 1b (POST /empleados ya crea
// 7 horarios activos por defecto -- detectarlo automáticamente no
// significaba que el dueño revisó nada) ----------

test('horarios: trabajoSolo=true -> aplica=false, sin importar empleados', () => {
  const pasos = calcularPasos(
    { ...DATOS_VACIOS, hayEmpleadoReal: true },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, trabajoSolo: true, pasosMarcados: [] },
  );
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.aplica, false);
  assert.equal(horarios.hecho, false);
});

test('horarios: sin empleados reales -> aplica=false', () => {
  const pasos = calcularPasos(DATOS_VACIOS, { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] });
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.aplica, false);
});

test('horarios: con empleado real y sin marcar -> aplica=true, hecho=false (nunca automático)', () => {
  const pasos = calcularPasos(
    { ...DATOS_VACIOS, hayEmpleadoReal: true },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] },
  );
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.aplica, true);
  assert.equal(horarios.hecho, false);
});

test('horarios: marcado a mano en pasosMarcados -> hecho=true', () => {
  const pasos = calcularPasos(
    { ...DATOS_VACIOS, hayEmpleadoReal: true },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: ['horarios'] },
  );
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.hecho, true);
  assert.equal(horarios.marcadoManual, true);
});

test('calcularPasos: itbis nunca se detecta automáticamente, solo por pasosMarcados', () => {
  const pasos = calcularPasos(
    { ...DATOS_VACIOS },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: ['itbis'] },
  );
  const itbis = pasos.find((p) => p.clave === 'itbis')!;
  assert.equal(itbis.hecho, true);
  assert.equal(itbis.marcadoManual, true);
});

test('calcularPasos: cada dato en true marca su paso correspondiente hecho (salvo los solo-manuales)', () => {
  const pasos = calcularPasos(
    {
      hayDatosCompletos: true,
      hayServicioActivo: true,
      hayEmpleadoReal: true,
      hayMetodoPagoNoEfectivo: true,
      hayAperturaCaja: true,
      hayCliente: true,
      hayVentaOCita: true,
    },
    { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: [] },
  );
  for (const p of pasos) {
    // itbis y horarios son solo manuales, se cubren en sus propios tests.
    if (p.clave === 'itbis' || p.clave === 'horarios') continue;
    assert.equal(p.hecho, true, `paso ${p.clave} debía quedar hecho`);
  }
  const horarios = pasos.find((p) => p.clave === 'horarios')!;
  assert.equal(horarios.hecho, false, 'horarios NUNCA queda hecho solo por datos, es manual');
});

// ---------- calcularCompleta ----------

test('calcularCompleta: ignora pasos con aplica=false', () => {
  const pasos = calcularPasos(DATOS_VACIOS, {
    ...ONBOARDING_PREFERENCIAS_DEFAULT,
    trabajoSolo: true, // horarios no aplica
    pasosMarcados: ['datos', 'servicios', 'metodosPago', 'itbis', 'caja', 'cliente', 'primerMovimiento'],
  });
  // equipo queda hecho por trabajoSolo, el resto (menos horarios, que no aplica) por marcado manual
  assert.equal(calcularCompleta(pasos), true);
});

test('calcularCompleta: false si falta un paso que sí aplica', () => {
  const pasos = calcularPasos(DATOS_VACIOS, {
    ...ONBOARDING_PREFERENCIAS_DEFAULT,
    trabajoSolo: true,
    pasosMarcados: ['datos'],
  });
  assert.equal(calcularCompleta(pasos), false);
});

// ---------- calcularElegible ----------

test('calcularElegible: empresa creada ANTES de la fecha de corte -> false', () => {
  const desde = new Date('2026-11-26T00:00:00.000Z');
  assert.equal(calcularElegible(new Date('2026-11-25T23:59:59.999Z'), desde), false);
});

test('calcularElegible: empresa creada JUSTO en la fecha de corte -> true', () => {
  const desde = new Date('2026-11-26T00:00:00.000Z');
  assert.equal(calcularElegible(new Date('2026-11-26T00:00:00.000Z'), desde), true);
});

test('calcularElegible: empresa creada DESPUÉS de la fecha de corte -> true', () => {
  const desde = new Date('2026-11-26T00:00:00.000Z');
  assert.equal(calcularElegible(new Date('2026-12-01T00:00:00.000Z'), desde), true);
});

// ---------- calcularMostrar ----------

test('calcularMostrar: elegible, no cerrada -> true', () => {
  assert.equal(calcularMostrar(true, false, false), true);
});

test('calcularMostrar: elegible pero cerrada -> false', () => {
  assert.equal(calcularMostrar(true, false, true), false);
});

test('calcularMostrar: no elegible, sin mostrarSiempre -> false', () => {
  assert.equal(calcularMostrar(false, false, false), false);
});

test('calcularMostrar: no elegible pero mostrarSiempre=true y no cerrada -> true', () => {
  assert.equal(calcularMostrar(false, true, false), true);
});

test('calcularMostrar: no elegible, mostrarSiempre=true, pero cerrada -> false', () => {
  assert.equal(calcularMostrar(false, true, true), false);
});

// ---------- fusionarOnboarding ----------

test('fusionarOnboarding: campo no enviado (undefined) no pisa el valor guardado', () => {
  const actual = { ...ONBOARDING_PREFERENCIAS_DEFAULT, cerrado: true, pasosMarcados: ['datos'] as const };
  const r = fusionarOnboarding(actual as any, { trabajoSolo: true });
  assert.equal(r.cerrado, true); // no se tocó
  assert.equal(r.trabajoSolo, true); // sí se tocó
  assert.deepEqual(r.pasosMarcados, ['datos']); // no se tocó
});

test('fusionarOnboarding: pasosMarcados se UNE con lo ya guardado, sin duplicar', () => {
  const actual = { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: ['datos', 'caja'] as const };
  const r = fusionarOnboarding(actual as any, { pasosMarcados: ['caja', 'itbis'] });
  assert.deepEqual([...r.pasosMarcados].sort(), ['caja', 'datos', 'itbis']);
});

test('fusionarOnboarding: enviar pasosMarcados:[] no borra lo ya guardado (unión con vacío)', () => {
  const actual = { ...ONBOARDING_PREFERENCIAS_DEFAULT, pasosMarcados: ['datos'] as const };
  const r = fusionarOnboarding(actual as any, { pasosMarcados: [] });
  assert.deepEqual(r.pasosMarcados, ['datos']);
});

test('fusionarOnboarding: enviar cerrado=false explícito sí lo cambia (no es "no enviado")', () => {
  const actual = { ...ONBOARDING_PREFERENCIAS_DEFAULT, cerrado: true, pasosMarcados: [] as const };
  const r = fusionarOnboarding(actual as any, { cerrado: false });
  assert.equal(r.cerrado, false);
});

test('fusionarOnboarding: patch vacío devuelve exactamente lo mismo que actual', () => {
  const actual = {
    cerrado: true,
    pasosMarcados: ['datos', 'caja'] as const,
    trabajoSolo: true,
    guiaRolVista: true,
    mostrarSiempre: true,
  };
  const r = fusionarOnboarding(actual as any, {});
  assert.deepEqual(r, actual);
});

// ---------- fusionarPreferenciasJson ----------

test('fusionarPreferenciasJson: conserva otras claves ya presentes en preferencias', () => {
  const previas = { otra: 1, onboarding: { cerrado: true } };
  const r = fusionarPreferenciasJson(previas, {
    ...ONBOARDING_PREFERENCIAS_DEFAULT,
    cerrado: false,
  });
  assert.equal((r as any).otra, 1);
  assert.equal((r as any).onboarding.cerrado, false);
});

test('fusionarPreferenciasJson: preferencias=null -> solo queda la clave onboarding', () => {
  const r = fusionarPreferenciasJson(null, ONBOARDING_PREFERENCIAS_DEFAULT);
  assert.deepEqual(r, { onboarding: ONBOARDING_PREFERENCIAS_DEFAULT });
});

test('fusionarPreferenciasJson: preferencias es un array (forma inesperada) -> se ignora, no se spreadea', () => {
  const r = fusionarPreferenciasJson([1, 2, 3], ONBOARDING_PREFERENCIAS_DEFAULT);
  assert.deepEqual(r, { onboarding: ONBOARDING_PREFERENCIAS_DEFAULT });
});
