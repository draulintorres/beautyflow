import { Global, Module } from '@nestjs/common';
import { AgendaModule } from '../agenda/agenda.module';
import { NotificacionesInternasService } from './notificaciones-internas.service';
import { NotificacionesInternasController } from './notificaciones-internas.controller';
import { NotificacionesInternasDevController } from './notificaciones-internas-dev.controller';
import { RecordatorioMatutinoService } from './recordatorio-matutino.service';
import { AvisoPrevioCitaService } from './aviso-previo-cita.service';
import { esEntornoDev } from '../../core/config/entorno-dev';

/**
 * Global para que cualquier módulo (Agenda, POS, y el cron de Fase 2/3)
 * pueda inyectar NotificacionesInternasService sin importar este módulo.
 * Importa AgendaModule para reutilizar AgendaService.findByFecha en el
 * recordatorio matutino (Fase 2), en vez de reimplementar el query.
 *
 * NotificacionesInternasDevController (rutas dev/*) solo se registra fuera
 * de producción -- evaluado una vez al arrancar el proceso. Fuera de
 * development/test, Nest nunca mapea esas rutas: responden 404, no 403.
 */
@Global()
@Module({
  imports: [AgendaModule],
  controllers: [
    NotificacionesInternasController,
    ...(esEntornoDev() ? [NotificacionesInternasDevController] : []),
  ],
  providers: [NotificacionesInternasService, RecordatorioMatutinoService, AvisoPrevioCitaService],
  exports: [NotificacionesInternasService],
})
export class NotificacionesInternasModule {}
