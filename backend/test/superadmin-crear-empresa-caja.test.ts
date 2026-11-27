/**
 * Prueba de `crearEmpresa` -- SIN base de datos real: un Prisma falso en
 * memoria (FakeCrearEmpresaPrisma) implementa solo los métodos que
 * `crearEmpresa`/`sincronizarModulosEmpresa` usan de verdad, mismo patrón que
 * superadmin-totp.service.test.ts. Cubre específicamente que toda empresa
 * nueva sale con exactamente 1 Caja ("Caja principal", CLOSED) ligada a su
 * sucursal principal -- antes de este fix, crearEmpresa no creaba ninguna.
 */
import test from 'node:test';
import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { SuperAdminService } from '../src/modules/superadmin/superadmin.service';
import { EmpresaStatus, SubStatus, RoleKey, PlanType, CajaStatus } from '@prisma/client';

function makeConfig(): ConfigService {
  return new ConfigService({ FRONTEND_URL: 'http://localhost' });
}

interface FilaEmpresa { id: string; nombre: string; slug: string; verticales: string[]; plan: PlanType; estado: EmpresaStatus; itbisPct: number; }
interface FilaRol { id: string; empresaId: string; nombre: string; roleKey: RoleKey; esSistema: boolean; }
interface FilaSucursal { id: string; empresaId: string; nombre: string; esPrincipal: boolean; }
interface FilaCaja { id: string; empresaId: string; sucursalId: string; nombre: string; estado: CajaStatus; }
interface FilaUsuario { id: string; empresaId: string; rolId: string; nombre: string; email: string; passwordHash: string; debeChangePassword: boolean; }
interface FilaMetodoPago { id: string; empresaId: string; nombre: string; esEfectivo: boolean; activo: boolean; orden: number; }

class FakeCrearEmpresaPrisma {
  empresas: FilaEmpresa[] = [];
  subscriptions: any[] = [];
  roles: FilaRol[] = [];
  usuarios: FilaUsuario[] = [];
  sucursales: FilaSucursal[] = [];
  cajas: FilaCaja[] = [];
  metodosPago: FilaMetodoPago[] = [];
  modulosActivos: any[] = [];
  private planes = [{ id: 'plan-1', tipo: PlanType.BASIC, deletedAt: null as Date | null }];

  empresa = {
    findUnique: async ({ where }: any) => this.empresas.find((e) => e.slug === where.slug) ?? null,
    create: async ({ data }: any) => {
      const fila: FilaEmpresa = { id: randomUUID(), ...data };
      this.empresas.push(fila);
      return fila;
    },
  };
  plan = {
    findFirst: async ({ where }: any) =>
      this.planes.find((p) => p.id === where.id && p.deletedAt === where.deletedAt) ?? null,
  };
  subscription = {
    create: async ({ data }: any) => {
      const fila = { id: randomUUID(), ...data };
      this.subscriptions.push(fila);
      return fila;
    },
  };
  rol = {
    create: async ({ data }: any) => {
      const fila: FilaRol = { id: randomUUID(), ...data };
      this.roles.push(fila);
      return fila;
    },
  };
  usuario = {
    create: async ({ data }: any) => {
      const fila: FilaUsuario = { id: randomUUID(), ...data };
      this.usuarios.push(fila);
      return fila;
    },
  };
  sucursal = {
    create: async ({ data }: any) => {
      const fila: FilaSucursal = { id: randomUUID(), ...data };
      this.sucursales.push(fila);
      return fila;
    },
  };
  caja = {
    create: async ({ data }: any) => {
      const fila: FilaCaja = { id: randomUUID(), estado: CajaStatus.CLOSED, ...data };
      this.cajas.push(fila);
      return fila;
    },
  };
  metodoPago = {
    create: async ({ data }: any) => {
      const fila: FilaMetodoPago = { id: randomUUID(), ...data };
      this.metodosPago.push(fila);
      return fila;
    },
  };
  moduloActivo = {
    upsert: async ({ create }: any) => {
      this.modulosActivos.push(create);
      return create;
    },
  };

  async $transaction(cb: (tx: this) => Promise<any>) {
    return cb(this);
  }
}

function makeService() {
  const prisma = new FakeCrearEmpresaPrisma();
  const config = makeConfig();
  const modulosEfectivos = { invalidar: () => {} };
  const email = { enviar: async () => {} };
  const service = new SuperAdminService(
    prisma as any,
    config,
    modulosEfectivos as any,
    email as any,
    {} as any,
    {} as any,
  );
  return { service, prisma };
}

test('crearEmpresa crea exactamente 1 Caja principal CLOSED ligada a la sucursal principal', async () => {
  const { service, prisma } = makeService();

  const resultado = await service.crearEmpresa({
    nombre: 'Empresa de prueba',
    slug: 'empresa-de-prueba',
    planId: 'plan-1',
    ownerNombre: 'Dueño de prueba',
    ownerEmail: 'dueno@prueba.test',
    ownerPassword: 'password-de-prueba-123',
  } as any);

  const sucursalPrincipal = prisma.sucursales.find(
    (s) => s.empresaId === resultado.id && s.esPrincipal,
  );
  assert.ok(sucursalPrincipal, 'debe existir la sucursal principal');

  const cajasDeEstaEmpresa = prisma.cajas.filter((c) => c.empresaId === resultado.id);
  assert.equal(cajasDeEstaEmpresa.length, 1, 'debe existir exactamente 1 Caja para la empresa');

  const [caja] = cajasDeEstaEmpresa;
  assert.equal(caja.nombre, 'Caja principal');
  assert.equal(caja.estado, CajaStatus.CLOSED);
  assert.equal(caja.sucursalId, sucursalPrincipal!.id);
  assert.equal(caja.empresaId, resultado.id);
});

test('crearEmpresa no filtra la Caja de una empresa hacia otra (aislamiento de tenant)', async () => {
  const { service, prisma } = makeService();

  const empresa1 = await service.crearEmpresa({
    nombre: 'Empresa Uno',
    slug: 'empresa-uno',
    planId: 'plan-1',
    ownerNombre: 'Dueño Uno',
    ownerEmail: 'uno@prueba.test',
    ownerPassword: 'password-de-prueba-123',
  } as any);

  const empresa2 = await service.crearEmpresa({
    nombre: 'Empresa Dos',
    slug: 'empresa-dos',
    planId: 'plan-1',
    ownerNombre: 'Dueño Dos',
    ownerEmail: 'dos@prueba.test',
    ownerPassword: 'password-de-prueba-123',
  } as any);

  const cajasEmpresa1 = prisma.cajas.filter((c) => c.empresaId === empresa1.id);
  const cajasEmpresa2 = prisma.cajas.filter((c) => c.empresaId === empresa2.id);

  assert.equal(cajasEmpresa1.length, 1);
  assert.equal(cajasEmpresa2.length, 1);
  assert.notEqual(cajasEmpresa1[0].id, cajasEmpresa2[0].id);
  assert.ok(
    cajasEmpresa1.every((c) => c.empresaId !== empresa2.id) &&
      cajasEmpresa2.every((c) => c.empresaId !== empresa1.id),
    'ninguna Caja debe aparecer para la otra empresa',
  );
});
