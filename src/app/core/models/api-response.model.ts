export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  total?: number;
  page?: number;
  pageSize?: number;
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// extractArray — normaliza CUALQUIER forma de respuesta de lista del backend
// Soporta:
//   • T[]                              (array plano)
//   • Page<T> de Spring Data           { content: T[], totalElements, ... }
//   • ApiResponse<T[]>                 { data: T[] }
//   • Wrapper OData-style              { value: T[], Count? }
//   • Wrapper genérico                 { items: T[] }
//
// Admite un guard opcional `esItem` para validar la forma de cada elemento
// antes de emitirlo como T. Cuando se pasa, los elementos que no pasan la
// validación se descartan (y se registra una advertencia); así el llamador
// decide el nivel de validación de los elementos del arreglo.
// ─────────────────────────────────────────────────────────────────────────────
export function extractArray<T>(
  respuesta: unknown,
  esItem?: (item: unknown) => item is T
): T[] {
  let arr: unknown[] = [];

  if (Array.isArray(respuesta)) {
    arr = respuesta;
  } else if (respuesta && typeof respuesta === 'object') {
    const r = respuesta as Record<string, unknown>;

    // Spring Data Page<T>
    if (Array.isArray(r['content'])) arr = r['content'];
    // ApiResponse<T[]>
    else if (Array.isArray(r['data'])) arr = r['data'];
    // OData / Hibernate wrapper
    else if (Array.isArray(r['value'])) arr = r['value'];
    // PagedResponse { items: [] }
    else if (Array.isArray(r['items'])) arr = r['items'];
    else {
      console.warn('extractArray: respuesta inesperada del backend', respuesta);
      return [];
    }
  } else {
    console.warn('extractArray: respuesta inesperada del backend', respuesta);
    return [];
  }

  // Sin guard: se confía en la forma del backend (comportamiento histórico).
  if (!esItem) return arr as T[];

  // Con guard: se valida cada elemento y se descartan los inválidos.
  const validos = arr.filter(esItem);
  if (validos.length !== arr.length) {
    console.warn(
      `extractArray: se descartaron ${arr.length - validos.length} ` +
      `elemento(s) que no pasaron la validación de tipo.`
    );
  }
  return validos;
}
