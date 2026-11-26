import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useOnboardingEstado,
  usePatchOnboardingPreferencias,
  type OnboardingPaso,
  type OnboardingPasoClave,
} from './useOnboardingEstado';
import styles from './PrimerosPasosCard.module.css';

interface PasoInfo {
  titulo: string;
  descripcion: string;
  ruta: string;
  ctaTexto: string;
}

// Rutas y nombres de pantalla REALES confirmados en el código (ver tabla del
// reporte de esta fase) -- no inventados: "/catalogo" (Catálogo), "/equipo"
// (Equipo, incluida la pestaña "Horarios" de cada integrante dentro de su
// drawer), "/pos" (label real en la nav "Caja" / "Caja / POS", ahí vive el
// botón "Abrir caja"), "/clientes", "/agenda", y "/ajustes#..." con anclas
// agregadas en esta misma fase a las tarjetas "Datos del negocio",
// "Impuestos" y "Métodos de Pago" (las dos últimas solo existen para OWNER
// -- ver nota en el reporte sobre qué pasa si un ADMIN navega ahí).
const PASOS_INFO: Record<OnboardingPasoClave, PasoInfo> = {
  datos: {
    titulo: 'Completa los datos de tu negocio',
    descripcion: 'Agrega tu teléfono y dirección para tus recibos.',
    ruta: '/ajustes#datos-negocio',
    ctaTexto: 'Ir a Ajustes',
  },
  servicios: {
    titulo: 'Crea tus servicios',
    descripcion: 'Registra lo que ofreces, con su precio y duración.',
    ruta: '/catalogo',
    ctaTexto: 'Ir a Catálogo',
  },
  equipo: {
    titulo: 'Agrega a tu equipo',
    descripcion: 'Registra a quienes atienden contigo, o indica que trabajas solo.',
    ruta: '/equipo',
    ctaTexto: 'Ir a Equipo',
  },
  horarios: {
    titulo: 'Revisa el horario de tu equipo',
    descripcion: 'Por defecto trabajan todos los días; ajústalo en Equipo.',
    ruta: '/equipo',
    ctaTexto: 'Ir a Equipo',
  },
  metodosPago: {
    titulo: 'Revisa tus métodos de pago',
    descripcion: 'Efectivo viene activo. Activa tarjeta o transferencia si las usas.',
    ruta: '/ajustes#metodos-pago',
    ctaTexto: 'Ir a Ajustes',
  },
  itbis: {
    titulo: 'Revisa si cobras ITBIS',
    descripcion: 'Viene apagado. Actívalo en Ajustes solo si tu negocio lo cobra.',
    ruta: '/ajustes#impuestos',
    ctaTexto: 'Ir a Ajustes',
  },
  caja: {
    titulo: 'Abre tu caja',
    descripcion: 'Antes de cobrar, abre la caja con tu monto inicial.',
    ruta: '/pos',
    ctaTexto: 'Ir a Caja',
  },
  cliente: {
    titulo: 'Registra tu primer cliente',
    descripcion: 'Guarda su WhatsApp para contactarlo.',
    ruta: '/clientes',
    ctaTexto: 'Ir a Clientes',
  },
  primerMovimiento: {
    titulo: 'Haz tu primera cita o venta',
    descripcion: 'Así verás tu negocio funcionando en el Inicio.',
    ruta: '/agenda',
    ctaTexto: 'Ir a Agenda',
  },
};

function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}
function IconCircle() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="8.5" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function FilaPaso({
  paso,
  onNavegar,
  onMarcar,
  onTrabajoSolo,
  marcando,
}: {
  paso: OnboardingPaso;
  onNavegar: (ruta: string) => void;
  onMarcar: (clave: OnboardingPasoClave) => void;
  onTrabajoSolo?: () => void;
  marcando: boolean;
}) {
  const info = PASOS_INFO[paso.clave];
  return (
    <div className={`${styles.fila} ${paso.hecho ? styles.filaHecha : ''}`}>
      <span className={styles.filaIcono}>{paso.hecho ? <IconCheck /> : <IconCircle />}</span>
      <div className={styles.filaTexto}>
        <p className={styles.filaTitulo}>{info.titulo}</p>
        {!paso.hecho && <p className={styles.filaDesc}>{info.descripcion}</p>}
      </div>
      {!paso.hecho && (
        <div className={styles.filaAcciones}>
          <button
            type="button"
            className={styles.btnPrincipal}
            onClick={() => onNavegar(info.ruta)}
          >
            {info.ctaTexto}
          </button>
          <button
            type="button"
            className={styles.btnSecundario}
            disabled={marcando}
            onClick={() => onMarcar(paso.clave)}
          >
            Ya lo hice
          </button>
          {paso.clave === 'equipo' && onTrabajoSolo && (
            <button
              type="button"
              className={styles.btnSecundario}
              disabled={marcando}
              onClick={onTrabajoSolo}
            >
              Trabajo solo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PrimerosPasosCard() {
  const { data, isLoading, isError } = useOnboardingEstado();
  const patch = usePatchOnboardingPreferencias();
  const navigate = useNavigate();
  const [expandidoMobile, setExpandidoMobile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sin esqueleto ni mensaje de error visible mientras carga/falla -- no
  // debe competir con el resto del Inicio, que ya tiene su propio loading.
  if (isLoading || isError || !data || !data.mostrar) return null;

  const pasosAplican = data.pasos.filter((p) => p.aplica);
  const hechos = pasosAplican.filter((p) => p.hecho).length;
  const total = pasosAplican.length;
  const pct = total > 0 ? Math.round((hechos / total) * 100) : 100;
  const primerPendiente = pasosAplican.find((p) => !p.hecho);

  function conManejoError(accion: () => void) {
    setErrorMsg(null);
    try {
      accion();
    } catch {
      setErrorMsg('No se pudo guardar. Intenta de nuevo.');
    }
  }

  function marcar(clave: OnboardingPasoClave) {
    patch.mutate(
      { pasosMarcados: [clave] },
      { onError: () => setErrorMsg('No se pudo guardar. Intenta de nuevo.') },
    );
  }
  function trabajoSolo() {
    patch.mutate(
      { trabajoSolo: true },
      { onError: () => setErrorMsg('No se pudo guardar. Intenta de nuevo.') },
    );
  }
  function cerrar() {
    patch.mutate(
      { cerrado: true },
      { onError: () => setErrorMsg('No se pudo guardar. Intenta de nuevo.') },
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.headerTexto}>
          <h2 className={styles.titulo}>Primeros pasos</h2>
          {!data.completa && (
            <p className={styles.progresoTexto}>{hechos} de {total}</p>
          )}
        </div>
        <button type="button" className={styles.btnCerrar} onClick={() => conManejoError(cerrar)} aria-label="Cerrar guía de primeros pasos">
          <IconClose />
        </button>
      </div>

      <p className={styles.pistaCierre}>La puedes reabrir desde Ajustes.</p>

      {!data.completa && (
        <div className={styles.barraWrap}>
          <div className={styles.barraTrack}>
            <div className={styles.barraFill} style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {errorMsg && <p className={styles.errorMsg}>{errorMsg}</p>}

      {data.completa ? (
        <div className={styles.completaWrap}>
          <p className={styles.completaTitulo}>🎉 Todo listo</p>
          <p className={styles.completaTexto}>Ya revisaste lo esencial para empezar a trabajar.</p>
          <button type="button" className={styles.btnPrincipal} onClick={() => conManejoError(cerrar)}>
            Cerrar guía
          </button>
        </div>
      ) : (
        <>
          {/* Desktop: lista completa siempre. Móvil: solo el primer paso
              pendiente, con "Ver todos" para expandir -- ver .module.css. */}
          <div className={styles.listaDesktop}>
            {pasosAplican.map((p) => (
              <FilaPaso
                key={p.clave}
                paso={p}
                marcando={patch.isPending}
                onNavegar={navigate}
                onMarcar={marcar}
                onTrabajoSolo={p.clave === 'equipo' ? trabajoSolo : undefined}
              />
            ))}
          </div>

          <div className={styles.listaMobile}>
            {!expandidoMobile ? (
              <>
                {primerPendiente && (
                  <FilaPaso
                    paso={primerPendiente}
                    marcando={patch.isPending}
                    onNavegar={navigate}
                    onMarcar={marcar}
                    onTrabajoSolo={primerPendiente.clave === 'equipo' ? trabajoSolo : undefined}
                  />
                )}
                <button type="button" className={styles.btnVerTodos} onClick={() => setExpandidoMobile(true)}>
                  Ver todos ({total})
                </button>
              </>
            ) : (
              pasosAplican.map((p) => (
                <FilaPaso
                  key={p.clave}
                  paso={p}
                  marcando={patch.isPending}
                  onNavegar={navigate}
                  onMarcar={marcar}
                  onTrabajoSolo={p.clave === 'equipo' ? trabajoSolo : undefined}
                />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
