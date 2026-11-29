/** Genera las páginas a mostrar en la paginación (máx. 7) */
export function generarPaginas(actual: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const paginas: number[] = [];
  const start = Math.max(2, actual - 2);
  const end = Math.min(total - 1, actual + 2);
  paginas.push(1);
  if (start > 2) paginas.push(-1); // ellipsis
  for (let i = start; i <= end; i++) paginas.push(i);
  if (end < total - 1) paginas.push(-1);
  paginas.push(total);
  return paginas;
}

/** Formatea una fecha ISO a dd/mm/yyyy */
export function formatearFecha(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** Calcula la edad a partir de fecha de nacimiento */
export function calcularEdad(fechaNac: string): number {
  const hoy = new Date();
  const nac = new Date(fechaNac);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return edad;
}

/** Genera un código único simple */
export function generarCodigo(prefijo: string, id: number): string {
  return `${prefijo}-${String(id).padStart(3, '0')}`;
}

/**
 * Formats a number as Peruvian soles: "S/ 1,234.50".
 * Falls back to "S/ 0.00" for null/undefined values.
 */
export function formatCurrency(amount: number | null | undefined): string {
  return `S/ ${(amount ?? 0).toFixed(2)}`;
}

/**
 * Formats an ISO date string (YYYY-MM-DD) as dd/mm/yyyy.
 * Returns "—" for empty or invalid input.
 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return '—';
  return `${d}/${m}/${y}`;
}

/**
 * Returns today's date as a YYYY-MM-DD string using local calendar
 * components (not UTC), so the day is never shifted in negative-offset
 * time zones.
 */
export function todayLocalDate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
