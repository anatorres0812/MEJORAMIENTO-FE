// Entorno de desarrollo — NO conectado a backend real
// Reemplazar apiUrl con la URL del backend Spring Boot cuando esté disponible
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080/api',
  appName: 'Gestión Académica 20973',
  version: '1.0.0-dev',
  // NOTA: En este entorno se usan datos de demostración locales.
  // La conexión real a SQL Server se realizará en la Etapa 2 (backend Spring Boot).
  useDemoData: false
};
