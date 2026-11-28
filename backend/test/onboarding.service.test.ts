/**
 * Prueba de `OnboardingService.estado()` -- sin base de datos real: un
 * Prisma falso en memoria (FakeOnboardingPrisma) implementa solo lo que el
 * servicio usa de verdad, mismo patrón que superadmin-crear-empresa-caja.test.ts.
 * Cubre el fix de la Fase 2a-5: cuando `mostrar` resulta `false`, el
 * servicio no debe ejecutar los 7 conteos (servicio/empleado/metodoPago/
 * aperturaCaja/cliente/venta/cita); cuando `mostrar` es `true`, el
 * resultado sigue teniendo exactamente la misma forma de siempre.
 */
import test from 'node:test';
import * as assert from 'node:assert/strict';
import { OnboardingService } from '../src/modules/onboarding/onboarding.service';
import { setOnboardingDesdeParaPruebas, getOnboardingDesde } from '../src/modules/onboarding/onboarding.constants';
import { tenantContext } from '../src/core/tenant/tenant-context';

interface FilaEmpresa { id: string; telefono: string | null; direccion: string | null; createdAt: Date; deletedAt: Date | null; }
interface FilaUsuario { id: string; preferencias: unknown; }

class FakeOnboardingPrisma {
  empresas: FilaEmpresa[] = [];
  usuarios: FilaUsuario[] = [];

  // Contadores de llamadas a los 7 conteos "caros" -- los tests de
  // mostrar=false afirman que ninguno se incrementa.
  llamadas = {
    servicio: 0, empleado: 0, metodoPago: 0, aperturaCaja: 0,
    cliente: 0, venta: 0, cita: 0,
  };

  empresa = {
    findFirst: async ({ where }: any) =>
      this.empresas.find((e) => e.id === where.id && e.deletedAt === where.deletedAt) ?? null,
  };

  db = {
    usuario: {
      findFirst: async ({ where }: any) => this.usuarios.find((u) => u.id === where.id) ?? null,
    },
    servicio: { count: async () => { this.llamadas.servicio++; return 2; } },
    empleado: { count: async () => { this.llamadas.empleado++; return 1; } },
    metodoPago: { count: async () => { this.llamadas.metodoPago++; return 1; } },
    aperturaCaja: { count: async () => { this.llamadas.aperturaCaja++; return 1; } },
    cliente: { count: async () => { this.llamadas.cliente++; return 1; } },
    venta: { count: async () => { this.llamadas.venta++; return 0; } },
    cita: { count: async () => { this.llamadas.cita++; return 1; } },
  };
}

function makeService() {
  const prisma = new FakeOnboardingPrisma();
  const service = new OnboardingService(prisma as any);
  return { service, prisma };
}

function correr<T>(empresaId: string, usuarioId: string, fn: () => Promise<T>): Promise<T> {
  return tenantContext.run({ empresaId, usuarioId, rol: 'OWNER' }, fn);
}

const DESDE_PRUEBA = new Date('2026-11-26T00:00:00.000Z');

test('OnboardingService.estado(): cerrado=true -> mostrar=false y NO ejecuta los 7 conteos', async () => {
  const anterior = getOnboardingDesde();
  setOnboardingDesdeParaPruebas(DESDE_PRUEBA);
  try {
    const { service, prisma } = makeService();
    const empresaId = 'empresa-1';
    const usuarioId = 'usuario-1';
    prisma.empresas.push({
      id: empresaId, telefono: '809-555-0000', direccion: 'Calle Falsa 123',
      createdAt: new Date('2026-11-27T00:00:00.000Z'), deletedAt: null,
    });
    prisma.usuarios.push({
      id: usuarioId,
      preferencias: { onboarding: { cerrado: true, mostrarSiempre: false, pasosMarcados: [], trabajoSolo: false, guiaRolVista: false } },
    });

    const resultado = await correr(empresaId, usuarioId, () => service.estado());

    assert.deepEqual(resultado, { elegible: true, mostrar: false, cerrado: true, completa: false, pasos: [] });
    assert.deepEqual(prisma.llamadas, {
      servicio: 0, empleado: 0, metodoPago: 0, aperturaCaja: 0, cliente: 0, venta: 0, cita: 0,
    });
  } finally {
    setOnboardingDesdeParaPruebas(anterior);
  }
});

test('OnboardingService.estado(): empresa no elegible y sin mostrarSiempre -> mostrar=false, sin conteos', async () => {
  const anterior = getOnboardingDesde();
  setOnboardingDesdeParaPruebas(DESDE_PRUEBA);
  try {
    const { service, prisma } = makeService();
    const empresaId = 'empresa-vieja';
    const usuarioId = 'usuario-1';
    prisma.empresas.push({
      id: empresaId, telefono: null, direccion: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'), deletedAt: null,
    });
    prisma.usuarios.push({
      id: usuarioId,
      preferencias: { onboarding: { cerrado: false, mostrarSiempre: false, pasosMarcados: [], trabajoSolo: false, guiaRolVista: false } },
    });

    const resultado = await correr(empresaId, usuarioId, () => service.estado());

    assert.deepEqual(resultado, { elegible: false, mostrar: false, cerrado: false, completa: false, pasos: [] });
    assert.deepEqual(prisma.llamadas, {
      servicio: 0, empleado: 0, metodoPago: 0, aperturaCaja: 0, cliente: 0, venta: 0, cita: 0,
    });
  } finally {
    setOnboardingDesdeParaPruebas(anterior);
  }
});

test('OnboardingService.estado(): mostrar=true -> misma forma de siempre (pasos y completa calculados)', async () => {
  const anterior = getOnboardingDesde();
  setOnboardingDesdeParaPruebas(DESDE_PRUEBA);
  try {
    const { service, prisma } = makeService();
    const empresaId = 'empresa-nueva';
    const usuarioId = 'usuario-1';
    prisma.empresas.push({
      id: empresaId, telefono: '809-555-1111', direccion: 'Calle Real 1',
      createdAt: new Date('2026-11-27T00:00:00.000Z'), deletedAt: null,
    });
    prisma.usuarios.push({
      id: usuarioId,
      preferencias: { onboarding: { cerrado: false, mostrarSiempre: false, pasosMarcados: ['itbis'], trabajoSolo: false, guiaRolVista: false } },
    });

    const resultado = await correr(empresaId, usuarioId, () => service.estado());

    // Con los conteos falsos de arriba (servicio:2, empleado:1, metodoPago:1,
    // aperturaCaja:1, cliente:1, venta:0, cita:1) y datos completos:
    // hechoAuto = true para datos/servicios/equipo/metodosPago/caja/cliente/
    // primerMovimiento; horarios no aplica porque sí hay empleado real pero
    // es solo-manual y no fue marcado; itbis es solo-manual y SÍ fue marcado.
    assert.equal(resultado.elegible, true);
    assert.equal(resultado.mostrar, true);
    assert.equal(resultado.cerrado, false);
    assert.equal(resultado.pasos.length, 9);

    const porClave = Object.fromEntries(resultado.pasos.map((p: any) => [p.clave, p]));
    assert.equal(porClave.datos.hecho, true);
    assert.equal(porClave.servicios.hecho, true);
    assert.equal(porClave.equipo.hecho, true);
    assert.equal(porClave.horarios.aplica, true);
    assert.equal(porClave.horarios.hecho, false);
    assert.equal(porClave.metodosPago.hecho, true);
    assert.equal(porClave.itbis.hecho, true);
    assert.equal(porClave.itbis.marcadoManual, true);
    assert.equal(porClave.caja.hecho, true);
    assert.equal(porClave.cliente.hecho, true);
    // hayVentaOCita = (venta:0 > 0) || (cita:1 > 0) = true
    assert.equal(porClave.primerMovimiento.hecho, true);

    // completa = todos los que aplican están hechos. horarios aplica y NO
    // está hecho -> la guía no debe estar completa.
    assert.equal(resultado.completa, false);

    assert.deepEqual(prisma.llamadas, {
      servicio: 1, empleado: 1, metodoPago: 1, aperturaCaja: 1, cliente: 1, venta: 1, cita: 1,
    });
  } finally {
    setOnboardingDesdeParaPruebas(anterior);
  }
});
