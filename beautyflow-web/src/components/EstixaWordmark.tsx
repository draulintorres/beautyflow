import estixaMark from '../assets/estixa-mark.png';
import styles from './EstixaWordmark.module.css';

interface EstixaWordmarkProps {
  markClassName?: string;
  wordClassName?: string;
}

// Único punto de import de la marca (imagen + palabra con degradado dorado)
// -- LoginPage y LoginSplash la consumen pasando sus propios tamaños/
// posiciones por className (ver EstixaWordmark.module.css: solo declara el
// degradado/peso de fuente, nunca tamaño), así ninguno de los dos duplica
// el <img> ni el markup del logo.
export function EstixaWordmark({ markClassName, wordClassName }: EstixaWordmarkProps) {
  return (
    <>
      <img src={estixaMark} alt="" className={`${styles.mark} ${markClassName ?? ''}`} />
      <div className={`${styles.word} ${wordClassName ?? ''}`}>Estixa</div>
    </>
  );
}
