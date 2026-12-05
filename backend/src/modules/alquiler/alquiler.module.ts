import { Module } from '@nestjs/common';
import { AlquilerService } from './alquiler.service';
import { RentaAlquilerService } from './renta-alquiler.service';
import { AlquilerController } from './alquiler.controller';
import { AlquilerDevController } from './alquiler-dev.controller';
import { esEntornoDev } from '../../core/config/entorno-dev';

@Module({
  // AlquilerDevController (rutas dev/*) solo se registra fuera de
  // producción -- evaluado una vez al arrancar el proceso. Fuera de
  // development/test, Nest nunca mapea esas rutas: responden 404, no 403.
  controllers: [
    AlquilerController,
    ...(esEntornoDev() ? [AlquilerDevController] : []),
  ],
  providers: [AlquilerService, RentaAlquilerService],
  exports: [AlquilerService, RentaAlquilerService],
})
export class AlquilerModule {}
