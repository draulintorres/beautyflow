import { useCallback, useEffect, useRef, useState } from 'react';
import { EstixaWordmark } from './EstixaWordmark';
import styles from './LoginSplash.module.css';

// Mismo total que la secuencia CSS (ver LoginSplash.module.css): retraso
// del panel (--shell-enter-delay, 1.40s, definido en AppLayout.module.css)
// + duración de su propio fundido (0.45s) = 1850ms es el instante en que
// el panel termina de revelarse en el flujo normal (sin toque). Este
// timeout es el respaldo si onAnimationEnd no llega a disparar (p. ej. el
// tab pierde foco a mitad de la animación, caso en el que algunos
// navegadores pausan animaciones CSS y el evento nunca se dispara) -- 2300
// > 1850 deja ~450ms de margen para que, aun en ese caso, el panel ya esté
// totalmente visible cuando este overlay se desmonte.
const SAFETY_TIMEOUT_MS = 2300;

// Respaldo equivalente para el fundido corto de "tocar para saltar"
// (0.25s): si por lo que sea onAnimationEnd no dispara tras el toque, este
// timeout igual retira el overlay en vez de dejarlo pegado en pantalla.
const SKIP_SAFETY_TIMEOUT_MS = 400;

function prefiereMovimientoReducido(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

interface LoginSplashProps {
  // AppLayout lo usa para quitar la clase shellEnter apenas el splash se
  // cierra por CUALQUIER vía (fin de animación normal, toque para saltar, o
  // el temporizador de seguridad) -- así el panel nunca se queda esperando
  // un animation-delay que ya dejó de tener sentido (ver AppLayout.tsx).
  onCerrar?: () => void;
}

// Overlay de bienvenida tras iniciar sesión (contraseña o huella) -- lo
// monta AppLayout solo la primera vez, leyendo la misma bandera
// sessionStorage 'estixa-recien-login' que ya usa para '.shellEnter' (ver
// AppLayout.tsx). Intercepta clics mientras está en pantalla
// (pointer-events: auto) y se retira del DOM por completo (no solo
// opacity:0) al terminar su propio fundido de salida, para no dejar nunca
// un overlay invisible bloqueando la app. Tocar/clicar el overlay lo cierra
// de inmediato con un fundido corto en vez de esperar el fundido normal.
export function LoginSplash({ onCerrar }: LoginSplashProps) {
  const [visible, setVisible] = useState(() => !prefiereMovimientoReducido());
  const [saltando, setSaltando] = useState(false);
  const mountedRef = useRef(true);
  const cerradoRef = useRef(false);
  const safetyTimeoutRef = useRef<number | null>(null);
  const skipTimeoutRef = useRef<number | null>(null);

  // Única puerta de salida hacia AppLayout, sin importar cuántas rutas
  // intenten llamarla (flujo normal al terminar su fundido, toque para
  // saltar que la adelanta, o el temporizador de seguridad) -- cerradoRef
  // asegura que onCerrar se invoque UNA sola vez, así nunca hay una llamada
  // "de más" después de que AppLayout ya reaccionó a la primera.
  const avisarCierre = useCallback(() => {
    if (cerradoRef.current) return;
    cerradoRef.current = true;
    onCerrar?.();
  }, [onCerrar]);

  useEffect(() => {
    if (!visible) return;
    mountedRef.current = true;
    safetyTimeoutRef.current = window.setTimeout(() => {
      if (mountedRef.current) setVisible(false);
    }, SAFETY_TIMEOUT_MS);
    return () => {
      mountedRef.current = false;
      if (safetyTimeoutRef.current !== null) window.clearTimeout(safetyTimeoutRef.current);
      if (skipTimeoutRef.current !== null) window.clearTimeout(skipTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Camino normal (sin tocar): avisa a AppLayout en el mismo instante en
  // que este overlay deja de estar visible -- ahí el panel ya debía estar
  // revelándose solo por su propio animation-delay (--shell-enter-delay),
  // así que quitarle la clase shellEnter en ese momento no cambia nada
  // visible. El camino de TOQUE avisa antes, ver `saltar()` más abajo.
  useEffect(() => {
    if (!visible) avisarCierre();
  }, [visible, avisarCierre]);

  if (!visible) return null;

  function saltar() {
    if (saltando) return;
    setSaltando(true);
    // Avisar a AppLayout AQUÍ (al empezar el fundido corto de salto), no
    // cuando el overlay termine de desmontarse (250ms después): si se
    // esperara a ese momento, el panel seguiría oculto por su propio
    // animation-delay (1.4s, que todavía no se cumplió si el toque llegó a
    // los 300/900ms) durante todo el fundido de salida del overlay -- un
    // hueco visible de fondo vacío antes de que el panel apareciera de
    // golpe. Al avisar de inmediato, AppLayout quita shellEnter ya, el
    // panel queda visible sin esperar su delay, y el overlay simplemente se
    // desvanece ENCIMA del panel ya revelado.
    avisarCierre();
    skipTimeoutRef.current = window.setTimeout(() => {
      if (mountedRef.current) setVisible(false);
    }, SKIP_SAFETY_TIMEOUT_MS);
  }

  return (
    <div
      className={`${styles.overlay} ${saltando ? styles.overlaySkip : ''}`}
      aria-hidden="true"
      onClick={saltar}
      onAnimationEnd={(e) => {
        // Solo la animación del overlay raíz (la normal o la de salto) debe
        // desmontarlo -- ignora el burbujeo de las animaciones internas de
        // la marca/palabra/brillo.
        if (e.target === e.currentTarget) setVisible(false);
      }}
    >
      <div className={styles.content}>
        <EstixaWordmark markClassName={styles.mark} wordClassName={styles.word} />
        <div className={styles.sweep} />
      </div>
    </div>
  );
}
