import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  NotFoundException,
} from '@nestjs/common';
import { NotificacionesInternasService } from './notificaciones-internas.service';
import { CurrentUser } from '../../core/auth/decorators/auth.decorators';

/**
 * Todos los endpoints operan exclusivamente sobre el usuario autenticado:
 * cada quien ve y marca solo lo suyo. No hay @Roles() porque no es una
 * cuestión de rol, es cuestión de destinatario del dato.
 *
 * Las rutas dev/* (crear notificación de prueba, disparar los barridos de
 * recordatorio/aviso previo a mano) viven aparte en
 * NotificacionesInternasDevController -- ver ese archivo y
 * notificaciones-internas.module.ts, que solo lo registra si esEntornoDev()
 * es true.
 */
@Controller('notificaciones-internas')
export class NotificacionesInternasController {
  constructor(private readonly service: NotificacionesInternasService) {}

  @Get()
  findAll(
    @CurrentUser('usuarioId') usuarioId: string,
    @Query('antes') antes?: string,
  ) {
    return this.service.findAllForUsuario(usuarioId, antes);
  }

  @Get('contador')
  contador(@CurrentUser('usuarioId') usuarioId: string) {
    return this.service.contarNoLeidas(usuarioId);
  }

  @Patch(':id/leer')
  async marcarLeida(
    @Param('id') id: string,
    @CurrentUser('usuarioId') usuarioId: string,
  ) {
    const { actualizadas } = await this.service.marcarLeida(id, usuarioId);
    if (actualizadas === 0) {
      // No revelamos si el id existe y es de otro usuario/empresa: 404 llano.
      throw new NotFoundException();
    }
    return { success: true };
  }

  @Patch('leer-todas')
  marcarTodasLeidas(@CurrentUser('usuarioId') usuarioId: string) {
    return this.service.marcarTodasLeidas(usuarioId);
  }
}
