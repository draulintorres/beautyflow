import { Controller, Post, Body, Query, ForbiddenException } from '@nestjs/common';
import { AlquilerService } from './alquiler.service';
import { RentaAlquilerService } from './renta-alquiler.service';
import { CrearDeudaPruebaDto } from './dto/alquiler.dto';
import { Roles } from '../../core/auth/decorators/auth.decorators';
import { esEntornoDev } from '../../core/config/entorno-dev';

/**
 * Rutas de desarrollo del módulo alquiler, separadas de AlquilerController.
 * Este controller solo se registra en AlquilerModule cuando esEntornoDev()
 * es true al arrancar el proceso (ver alquiler.module.ts) -- fuera de
 * development/test, Nest nunca mapea estas rutas: una llamada responde 404,
 * no 403, y no revela que existieron. El chequeo de abajo es una segunda
 * capa de defensa en profundidad, por si este controller se registrara por
 * error en un entorno donde no debería.
 */
@Controller('alquiler')
@Roles('OWNER', 'ADMIN')
export class AlquilerDevController {
  constructor(
    private readonly alquiler: AlquilerService,
    private readonly rentaAlquiler: RentaAlquilerService,
  ) {}

  // ---------- dev: crear una deuda de prueba sin depender de Pieza 2 ----------
  @Post('dev/deuda-prueba')
  crearDeudaPrueba(@Body() dto: CrearDeudaPruebaDto) {
    if (!esEntornoDev()) {
      throw new ForbiddenException('No disponible fuera de desarrollo');
    }
    return this.alquiler.crearDeudaPrueba(dto);
  }

  /**
   * Dev/temporal (Pieza 2c): dispara el barrido de renta bajo demanda, sin
   * esperar al lunes/día 1. `forzar=true` además ignora el anti-duplicado
   * (permite regenerar aunque ya exista una deuda del mismo período) — solo
   * para pruebas.
   */
  @Post('dev/generar-renta')
  generarRentaDev(@Query('forzar') forzar?: string) {
    if (!esEntornoDev()) {
      throw new ForbiddenException('No disponible fuera de desarrollo');
    }
    return this.rentaAlquiler.ejecutarManual(forzar === 'true');
  }
}
