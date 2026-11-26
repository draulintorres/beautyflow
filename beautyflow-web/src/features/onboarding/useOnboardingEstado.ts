import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/auth';

export type OnboardingPasoClave =
  | 'datos' | 'servicios' | 'equipo' | 'horarios' | 'metodosPago'
  | 'itbis' | 'caja' | 'cliente' | 'primerMovimiento';

export interface OnboardingPaso {
  clave: OnboardingPasoClave;
  hecho: boolean;
  marcadoManual: boolean;
  aplica: boolean;
}

export interface OnboardingEstado {
  elegible: boolean;
  mostrar: boolean;
  cerrado: boolean;
  completa: boolean;
  pasos: OnboardingPaso[];
}

export interface OnboardingPreferenciasPatch {
  cerrado?: boolean;
  trabajoSolo?: boolean;
  guiaRolVista?: boolean;
  mostrarSiempre?: boolean;
  pasosMarcados?: OnboardingPasoClave[];
}

export const ONBOARDING_ESTADO_KEY = ['onboarding-estado'] as const;

/**
 * GET /onboarding/estado — solo OWNER tiene acceso (@Roles en el backend);
 * `enabled` lo replica acá para que ningún otro rol (ADMIN incluido) NUNCA
 * dispare la petición (evita un 403 de red innecesario en cada carga del
 * Inicio para el resto del equipo). `staleTime: 0` + `refetchOnMount:
 * 'always'` para que, al volver al Inicio después de crear un servicio/
 * cliente/etc. desde otra pantalla, los pasos se marquen solos sin recargar
 * el navegador.
 */
export function useOnboardingEstado() {
  const rol = useAuthStore((s) => s.user?.rol);
  const habilitado = rol === 'OWNER';

  return useQuery<OnboardingEstado>({
    queryKey: ONBOARDING_ESTADO_KEY,
    queryFn: () => api.get('/onboarding/estado').then((r) => r.data),
    enabled: habilitado,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}

export function usePatchOnboardingPreferencias() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: OnboardingPreferenciasPatch) =>
      api.patch('/onboarding/preferencias', patch).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ONBOARDING_ESTADO_KEY }),
  });
}
