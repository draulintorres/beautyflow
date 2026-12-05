/**
 * Lista blanca estricta: solo 'development' y 'test' habilitan rutas/código
 * de desarrollo. Cualquier otro valor -- 'production', 'staging', vacío,
 * undefined, o una variación de mayúsculas como 'Production' -- da false.
 * A propósito el reverso de un chequeo "bloquear solo si es production":
 * una variable de entorno mal escrita o ausente debe cerrar estas rutas,
 * nunca abrirlas.
 */
export function esEntornoDev(): boolean {
  return ['development', 'test'].includes(process.env.NODE_ENV ?? '');
}
