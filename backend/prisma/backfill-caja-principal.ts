import { PrismaClient, EmpresaStatus } from '@prisma/client';

/**
 * Backfill de "Caja principal" para empresas que quedaron sin ninguna fila
 * en Caja -- las que se crearon ANTES del fix de superadmin.service.ts
 * (commit c453b51) que ya crea una caja automáticamente al dar de alta una
 * empresa nueva. Corre por docker exec (mismo patrón que sa-reset-totp.ts),
 * con confirmación explícita por variable de entorno -- nunca argumentos de
 * línea de comandos (quedan en el historial de la shell y en `ps`), nunca
 * un prompt interactivo (no sirve en un script no interactivo).
 *
 * Cliente Prisma: igual que sa-reset-totp.ts, se usa el PrismaClient PLANO
 * de `@prisma/client`, no el `prisma.db.*` extendido de PrismaService. La
 * extensión que aísla por tenant (ver TENANT_MODELS en prisma.service.ts)
 * solo existe dentro de esa clase, inyectada por NestJS, y lee el tenant
 * actual de un AsyncLocalStorage que solo se llena durante una petición
 * HTTP real. Este script corre fuera de Nest por completo -- no hay
 * ninguna petición, ningún AsyncLocalStorage poblado, así que un
 * `prisma.db.caja.findMany(...)` ni siquiera sería posible aquí (lanzaría
 * "sin tenant resuelto"). El cliente plano, en cambio, no tiene ninguna
 * extensión y ve TODAS las empresas sin filtro -- exactamente lo que este
 * script necesita (recorrer el catálogo completo), y exactamente lo mismo
 * que ya hace sa-reset-totp.ts con `prisma.superAdmin.findFirst(...)`.
 */
const prisma = new PrismaClient();

const CONFIRMAR_ESPERADO = 'CREAR-CAJAS';

async function main() {
  const aplicar = process.env.CAJA_CONFIRMAR === CONFIRMAR_ESPERADO;

  const empresas = await prisma.empresa.findMany({
    where: { estado: EmpresaStatus.ACTIVE, deletedAt: null },
    select: { id: true, slug: true },
    orderBy: { slug: 'asc' },
  });

  let sinNingunaCaja = 0;
  let creadas = 0;
  let saltadasSinSucursal = 0;

  for (const empresa of empresas) {
    // "CERO cajas en total" -- sin filtrar por sucursal, para que una
    // segunda ejecución (idempotencia) encuentre >0 y no toque nada, sin
    // importar en qué sucursal haya quedado esa caja.
    const totalCajas = await prisma.caja.count({ where: { empresaId: empresa.id } });
    if (totalCajas > 0) continue;

    sinNingunaCaja++;

    const sucursalPrincipal = await prisma.sucursal.findFirst({
      where: { empresaId: empresa.id, esPrincipal: true, activo: true, deletedAt: null },
      select: { id: true },
    });

    if (!sucursalPrincipal) {
      saltadasSinSucursal++;
      console.log(
        `${empresa.slug}: SALTADA -- 0 cajas pero sin sucursal principal activa, no se puede crear "Caja principal".`,
      );
      continue;
    }

    if (!aplicar) {
      creadas++;
      console.log(
        `[simulación] ${empresa.slug}: 0 cajas -- crearía "Caja principal" en su sucursal principal.`,
      );
      continue;
    }

    await prisma.caja.create({
      data: { empresaId: empresa.id, sucursalId: sucursalPrincipal.id, nombre: 'Caja principal' },
    });
    creadas++;
    console.log(`${empresa.slug}: "Caja principal" creada.`);
  }

  console.log(
    `\nResumen: ${empresas.length} empresas activas revisadas, ${sinNingunaCaja} sin ninguna caja, ` +
      `${creadas} ${aplicar ? 'creadas' : 'se crearían'}, ${saltadasSinSucursal} saltadas (sin sucursal principal activa).`,
  );
  if (!aplicar) {
    console.log(
      `Modo SIMULACIÓN -- no se cambió nada. Para aplicar, correr con CAJA_CONFIRMAR="${CONFIRMAR_ESPERADO}".`,
    );
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
