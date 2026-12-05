import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Topbar } from '../components/Topbar';
import { MobileBrandHeader } from '../components/MobileBrandHeader';
import { MobileNav } from '../components/MobileNav';
import { MobileMoreSheet } from '../components/MobileMoreSheet';
import { LoginSplash } from '../components/LoginSplash';
import styles from './AppLayout.module.css';

const PAGE_TITLES: Record<string, { title: string; subtitle?: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Resumen de hoy' },
  '/agenda': { title: 'Agenda', subtitle: 'Citas del día' },
  '/pos': { title: 'Caja / POS', subtitle: 'Punto de venta' },
  '/clientes': { title: 'Clientes', subtitle: 'CRM' },
  '/inventario': { title: 'Inventario', subtitle: 'Productos y stock' },
  '/reportes':   { title: 'Reportes',   subtitle: 'Análisis y exportación' },
  '/comisiones': { title: 'Comisiones', subtitle: 'Liquidación de comisiones' },
  '/ajustes': { title: 'Ajustes', subtitle: 'Datos del negocio y notificaciones' },
};

// Mismo nombre de clave que LoginPage.tsx ('estixa-recien-login', escrita en
// finalizarLogin justo antes de navegar) -- marca "vengo de iniciar sesión
// ahora mismo" para animar la entrada del shell UNA sola vez, nunca en un F5
// (esa recarga no vuelve a pasar por finalizarLogin, así que no hay bandera
// que leer) ni en cambios de ruta posteriores (AppLayout no se vuelve a
// montar al navegar entre /dashboard, /agenda, etc. -- sigue siendo el mismo
// Outlet). 10s de ventana: tiempo de sobra para el caso normal, corto para
// que una bandera vieja por lo que sea nunca dispare la animación mucho
// después del login real.
const RECIEN_LOGIN_KEY = 'estixa-recien-login';
const RECIEN_LOGIN_MAX_MS = 10000;

function leerRecienLogueado(): boolean {
  try {
    const raw = sessionStorage.getItem(RECIEN_LOGIN_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < RECIEN_LOGIN_MAX_MS;
  } catch {
    return false;
  }
}

export function AppLayout() {
  const { pathname } = useLocation();
  const meta = PAGE_TITLES[pathname] ?? { title: 'Estixa' };
  const [moreOpen, setMoreOpen] = useState(false);
  // Lectura SIN borrar, en el inicializador perezoso de useState -- corre
  // una sola vez por montaje real de AppLayout (no en cada render). En
  // StrictMode (dev), React invoca este inicializador dos veces seguidas
  // como parte del montaje sintético de diagnóstico, pero ninguna de las
  // dos pasadas borra la bandera (eso solo lo hace el useEffect de abajo,
  // que corre después de ambas) -- las dos lecturas ven el mismo valor en
  // sessionStorage y devuelven el mismo resultado, sin condición de carrera.
  const [entrando] = useState(leerRecienLogueado);
  // Controla la clase shellEnter por separado de `entrando`: empieza igual
  // a `entrando` (si no venimos de loguearnos, nunca se activa), pero
  // LoginSplash la apaga en cuanto él mismo se cierra por CUALQUIER vía
  // (fin de su fundido normal, toque para saltar, o su temporizador de
  // seguridad) -- así, si el usuario toca el splash antes de que termine
  // el animation-delay de shellEnter, el panel no se queda esperando un
  // retraso que ya perdió sentido: pierde la clase y aparece de inmediato
  // con su estado normal (sin ninguna regla de opacity:0 fuera de la
  // animación, el panel ya es visible por defecto). Si el cierre llega
  // DESPUÉS de que la animación del panel ya terminó por su cuenta (flujo
  // normal, sin toque), quitar la clase en ese momento no cambia nada
  // visible: la opacidad ya está en 1.
  const [panelEntrando, setPanelEntrando] = useState(entrando);

  useEffect(() => {
    // Borrado idempotente: si StrictMode ejecuta este efecto dos veces
    // (monta -> limpia -> monta de nuevo, solo en dev), el segundo
    // removeItem no hace nada porque la clave ya no existe --
    // sessionStorage.removeItem sobre una clave ausente es un no-op
    // silencioso, no lanza. Así un F5 posterior nunca encuentra la bandera
    // todavía puesta.
    try {
      sessionStorage.removeItem(RECIEN_LOGIN_KEY);
    } catch {
      /* noop */
    }
  }, []);

  return (
    <div className={`${styles.shell} ${panelEntrando ? styles.shellEnter : ''}`}>
      {entrando && <LoginSplash onCerrar={() => setPanelEntrando(false)} />}
      <Sidebar />
      <MobileBrandHeader />
      <div className={styles.main}>
        <Topbar title={meta.title} subtitle={meta.subtitle} />
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>
      <MobileNav onMoreClick={() => setMoreOpen(true)} />
      <MobileMoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
    </div>
  );
}
