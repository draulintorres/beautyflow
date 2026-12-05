import { Controller, Post, Body, Query, ForbiddenException } from '@nestjs/common';
import { NotificacionesInternasService } from './notificaciones-internas.service';
import { RecordatorioMatutinoService } from './recordatorio-matutino.service';
import { AvisoPrevioCitaService } from './aviso-previo-cita.service';
import { CrearPruebaDto } from './dto/notificacion-interna.dto';
import { CurrentUser, Roles } from '../../core/auth/decorators/auth.decorators';
import { esEntornoDev } from '../../core/config/entorno-dev';

/**
 * Rutas de desarrollo de notificaciones-internas, separadas de
 * NotificacionesInternasController. Este controller solo se registra en
 * NotificacionesInternasModule cuando esEntornoDev() es true al arrancar el
 * proceso (ver ese módulo) -- fuera de development/test, Nest nunca mapea
 * estas rutas (404, no 403). El chequeo de abajo es la segunda capa de
 * defensa en profundidad.
 */
@Controller('notificaciones-internas')
export class NotificacionesInternasDevController {
  constructor(
    private readonly service: NotificacionesInternasService,
    private readonly recordatorioMatutino: RecordatorioMatutinoService,
    private readonly avisoPrevioCita: AvisoPrevioCitaService,
  ) {}

  // ---------- dev: solo para probar la campana antes del cron (Fase 2) ----------
  @Post('dev/prueba')
  @Roles('OWNER', 'ADMIN')
  async crearPrueba(
    @CurrentUser('usuarioId') usuarioId: string,
    @Body() dto: CrearPruebaDto,
  ) {
    if (!esEntornoDev()) {
      throw new ForbiddenException('No disponible fuera de desarrollo');
    }
    await this.service.crear({
      usuarioId,
      tipo: 'SISTEMA',
      titulo: dto.titulo ?? 'Notificación de prueba',
      cuerpo: dto.cuerpo ?? 'Esto es una notificación de prueba de la campana.',
    });
    return { success: true };
  }

  // ---------- dev: dispara el recordatorio matutino sin esperar el cron ----------
  @Post('dev/recordatorio-matutino')
  @Roles('OWNER', 'ADMIN')
  recordatorioMatutinoManual(@Query('forzar') forzar?: string) {
    if (!esEntornoDev()) {
      throw new ForbiddenException('No disponible fuera de desarrollo');
    }
    return this.recordatorioMatutino.ejecutarManual(forzar === 'true');
  }

  // ---------- dev: dispara el aviso previo de citas sin esperar el cron ----------
  @Post('dev/aviso-previo')
  @Roles('OWNER', 'ADMIN')
  avisoPrevioManual(
    @Query('ignorarVentana') ignorarVentana?: string,
    @Query('forzar') forzar?: string,
  ) {
    if (!esEntornoDev()) {
      throw new ForbiddenException('No disponible fuera de desarrollo');
    }
    return this.avisoPrevioCita.ejecutarManual({
      ignorarVentana: ignorarVentana === 'true',
      forzar: forzar === 'true',
    });
  }
}
