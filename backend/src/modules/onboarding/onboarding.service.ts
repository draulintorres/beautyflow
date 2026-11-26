import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { getEmpresaId, getCurrentUser } from '../../core/tenant/tenant-context';
import { PatchOnboardingPreferenciasDto } from './dto/patch-onboarding-preferencias.dto';
import { getOnboardingDesde } from './onboarding.constants';
import {
  normalizarOnboarding,
  fusionarOnboarding,
  calcularPasos,
  calcularElegible,
  calcularMostrar,
  calcularCompleta,
} from './onboarding.util';

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async estado() {
    const empresaId = getEmpresaId();
    const { usuarioId } = getCurrentUser();

    const [
      empresa,
      usuario,
      hayServicioActivo,
      hayEmpleadoReal,
      hayMetodoPagoNoEfectivo,
      hayAperturaCaja,
      hayCliente,
      hayVenta,
      hayCita,
    ] = await Promise.all([
      // Empresa NO está en TENANT_MODELS (es el propio tenant) -- se
      // resuelve por el id del contexto, mismo patrón que
      // empresa.service.ts#findOwn.
      this.prisma.empresa.findFirst({
        where: { id: empresaId, deletedAt: null },
        select: { telefono: true, direccion: true, createdAt: true },
      }),
      // Usuario SÍ está en TENANT_MODELS -- `.db.*` ya aísla por empresa;
      // `findFirst` (no `findUnique`) porque el extends de Prisma fusiona
      // `empresaId` en el `where`, y `findUnique` exige una forma
      // estrictamente única -- mismo criterio que el resto del código
      // (ver usuarios.service.ts).
      this.prisma.db.usuario.findFirst({
        where: { id: usuarioId },
        select: { preferencias: true },
      }),
      this.prisma.db.servicio.count({ where: { activo: true } }),
      this.prisma.db.empleado.count({ where: { activo: true, esCuentaDueno: false } }),
      this.prisma.db.metodoPago.count({ where: { activo: true, esEfectivo: false } }),
      this.prisma.db.aperturaCaja.count(),
      this.prisma.db.cliente.count(),
      this.prisma.db.venta.count(),
      this.prisma.db.cita.count(),
    ]);

    if (!empresa) throw new NotFoundException('Empresa no encontrada');

    const prefs = normalizarOnboarding(usuario?.preferencias);

    // horarios es SOLO manual desde FASE 1b (ver onboarding.util.ts): ya no
    // se consulta EmpleadoHorario acá. POST /empleados crea 7 horarios
    // activos por defecto al dar de alta un empleado, así que detectarlo
    // automáticamente marcaba el paso como hecho de inmediato sin que
    // significara que el dueño revisó algo.
    const pasos = calcularPasos(
      {
        hayDatosCompletos: !!empresa.telefono?.trim() && !!empresa.direccion?.trim(),
        hayServicioActivo: hayServicioActivo > 0,
        hayEmpleadoReal: hayEmpleadoReal > 0,
        hayMetodoPagoNoEfectivo: hayMetodoPagoNoEfectivo > 0,
        hayAperturaCaja: hayAperturaCaja > 0,
        hayCliente: hayCliente > 0,
        hayVentaOCita: hayVenta > 0 || hayCita > 0,
      },
      prefs,
    );

    const elegible = calcularElegible(empresa.createdAt, getOnboardingDesde());
    const mostrar = calcularMostrar(elegible, prefs.mostrarSiempre, prefs.cerrado);
    const completa = calcularCompleta(pasos);

    return { elegible, mostrar, cerrado: prefs.cerrado, completa, pasos };
  }

  /**
   * Lee-y-fusiona dentro de una transacción (vía `.db.$transaction`, para
   * que `tx.usuario` también quede aislado por tenant -- ver nota de
   * RELATION_TENANT_MODELS en prisma.service.ts sobre por qué las
   * transacciones de este código pasan por `.db.$transaction`, no por
   * `$transaction` plano). Solo toca la fila del propio usuario
   * autenticado: `usuarioId` viene SIEMPRE del contexto de tenant (JWT),
   * nunca del body -- no existe forma de pasar el id de otro usuario.
   */
  async actualizarPreferencias(dto: PatchOnboardingPreferenciasDto) {
    const { usuarioId } = getCurrentUser();

    return this.prisma.db.$transaction(async (tx) => {
      const usuario = await tx.usuario.findFirst({
        where: { id: usuarioId },
        select: { preferencias: true },
      });
      if (!usuario) throw new NotFoundException('Usuario no encontrado');

      const actual = normalizarOnboarding(usuario.preferencias);
      const fusionado = fusionarOnboarding(actual, dto);

      await tx.usuario.update({
        where: { id: usuarioId },
        data: { preferencias: { onboarding: fusionado } },
      });

      return { onboarding: fusionado };
    });
  }
}
