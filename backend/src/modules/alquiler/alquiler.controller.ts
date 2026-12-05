import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AlquilerService } from './alquiler.service';
import {
  UpsertAlquilerConfigDto,
  RegistrarAbonoAlquilerDto,
} from './dto/alquiler.dto';
import { Roles } from '../../core/auth/decorators/auth.decorators';
import { EstadoDeudaAlquiler } from '@prisma/client';

/**
 * Pieza 1 del alquiler de silla: configuración por inquilino y la
 * estructura de la cuenta por cobrar (sin generación automática todavía).
 * Todo el módulo es OWNER/ADMIN — es el dueño quien configura la renta de
 * sus inquilinos y quien ve/cobra lo que le deben, no el propio inquilino.
 *
 * Las rutas dev/* (crear deuda de prueba, disparar el barrido de renta a
 * mano) viven aparte en AlquilerDevController -- ver ese archivo y
 * alquiler.module.ts, que solo lo registra si esEntornoDev() es true.
 */
@Controller('alquiler')
@Roles('OWNER', 'ADMIN')
export class AlquilerController {
  constructor(private readonly alquiler: AlquilerService) {}

  @Get('config/:empleadoId')
  getConfig(@Param('empleadoId', ParseUUIDPipe) empleadoId: string) {
    return this.alquiler.getConfig(empleadoId);
  }

  @Put('config/:empleadoId')
  upsertConfig(
    @Param('empleadoId', ParseUUIDPipe) empleadoId: string,
    @Body() dto: UpsertAlquilerConfigDto,
  ) {
    return this.alquiler.upsertConfig(empleadoId, dto);
  }

  /**
   * Abierto también a ALQUILER (Pieza 3): un inquilino ve SUS propias
   * deudas — el servicio fuerza el filtro por su empleadoId, ignorando el
   * query si lo manipula. El resto del controlador sigue OWNER/ADMIN.
   */
  @Get('deudas')
  @Roles('OWNER', 'ADMIN', 'ALQUILER')
  listarDeudas(
    @Query('empleadoId') empleadoId?: string,
    @Query('estado') estado?: EstadoDeudaAlquiler,
  ) {
    return this.alquiler.listarDeudas({ empleadoId, estado });
  }

  @Get('deudas/:id')
  @Roles('OWNER', 'ADMIN', 'ALQUILER')
  findDeuda(@Param('id', ParseUUIDPipe) id: string) {
    return this.alquiler.findDeuda(id);
  }

  @Post('deudas/:id/abono')
  registrarAbono(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegistrarAbonoAlquilerDto,
  ) {
    return this.alquiler.registrarAbono(id, dto);
  }

  // Cobro general: mismos roles que el abono individual (OWNER/ADMIN, a nivel
  // de clase), así que un inquilino tampoco puede cobrarse a sí mismo aquí.
  @Post('inquilinos/:empleadoId/abono-general')
  registrarAbonoGeneral(
    @Param('empleadoId', ParseUUIDPipe) empleadoId: string,
    @Body() dto: RegistrarAbonoAlquilerDto,
  ) {
    return this.alquiler.registrarAbonoGeneral(empleadoId, dto);
  }
}
