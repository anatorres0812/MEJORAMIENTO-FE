import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { Usuario } from '../../../core/models/usuario.model';
import { EstudianteService } from '../../../core/services/estudiante.service';
import { ESTUDIANTES } from '../../../core/mock-data/estudiantes.mock';
import { environment } from '../../../environments/environment';

type NivelDashboard = 'Inicial' | 'Primaria' | 'Secundaria';
type DashboardRecord = Record<string, unknown>;

function isRecord(value: unknown): value is DashboardRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toDashboardRecords(value: unknown): DashboardRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord);
}

function getText(record: DashboardRecord, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) return text;
    }
  }
  return '';
}

function getNestedText(record: DashboardRecord, key: string, nestedKey: string): string {
  const nested = record[key];
  return isRecord(nested) ? getText(nested, nestedKey) : '';
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <main class="dashboard">
      @if (cargando()) {
        <section class="loading-state">
          <span class="spinner"></span>
          <p>Preparando tu espacio académico...</p>
        </section>
      } @else {
        <header class="welcome-panel">
          <div class="welcome-copy">
            <span class="eyebrow">IEP N.° 20973 · SISTEMA DE GESTIÓN ACADÉMICA</span>
            <h1>¡Hola, <span>{{ primerNombre() }}</span>!</h1>
            <p>Nos alegra tenerte de vuelta. Este es tu espacio para aprender y avanzar.</p>
            <div class="welcome-tags">
              <span class="tag"><span class="tag-dot"></span> Nivel {{ nivel() }}</span>
              <span class="tag">▦ {{ gradoNombre() || 'Grado por asignar' }}</span>
              <span class="tag">▣ {{ anioAcademico() }}</span>
            </div>
          </div>
          <div class="welcome-avatar" aria-label="Iniciales del estudiante">
            {{ iniciales() }}
          </div>
          <div class="welcome-decoration decoration-one"></div>
          <div class="welcome-decoration decoration-two"></div>
        </header>

        <section class="summary-grid" aria-label="Resumen académico">
          <article class="summary-card">
            <div class="summary-icon icon-blue">▤</div>
            <div>
              <span class="summary-label">Nivel educativo</span>
              <strong>{{ nivel() }}</strong>
              <small>Etapa de aprendizaje</small>
            </div>
          </article>
          <article class="summary-card">
            <div class="summary-icon icon-violet">⌂</div>
            <div>
              <span class="summary-label">Grado y sección</span>
              <strong>{{ gradoNombre() || 'Por asignar' }}</strong>
              <small>{{ seccionNombre() || 'Sección no registrada' }}</small>
            </div>
          </article>
          <article class="summary-card">
            <div class="summary-icon icon-green">▣</div>
            <div>
              <span class="summary-label">Año académico</span>
              <strong>{{ anioAcademico() }}</strong>
              <small>Periodo escolar vigente</small>
            </div>
          </article>
        </section>

        <section class="section-heading">
          <div>
            <span class="section-kicker">TU ESPACIO</span>
            <h2>Accesos académicos</h2>
            <p>Consulta tu información y mantente al día con tu aprendizaje.</p>
          </div>
        </section>

        <section class="access-grid">
          <a routerLink="/mis-calificaciones" class="access-card">
            <div class="access-top">
              <span class="access-icon grades-icon">▥</span>
              <span class="access-arrow">↗</span>
            </div>
            <div>
              <span class="access-label">RENDIMIENTO</span>
              <h3>Mis calificaciones</h3>
              <p>Revisa tus notas, avances y resultados de aprendizaje.</p>
            </div>
            <span class="access-link">Consultar calificaciones <b>→</b></span>
          </a>

          <a routerLink="/perfil" class="access-card">
            <div class="access-top">
              <span class="access-icon profile-icon">◎</span>
              <span class="access-arrow">↗</span>
            </div>
            <div>
              <span class="access-label">INFORMACIÓN PERSONAL</span>
              <h3>Mi perfil</h3>
              <p>Consulta tus datos personales y tu información académica.</p>
            </div>
            <span class="access-link">Ver mi perfil <b>→</b></span>
          </a>
        </section>

        <section class="encouragement">
          <div class="encouragement-icon">✦</div>
          <div>
            <strong>¡Cada paso cuenta!</strong>
            <p>La constancia de hoy construye tus logros de mañana. Sigue aprendiendo y dando lo mejor de ti.</p>
          </div>
        </section>

        <footer class="dashboard-footer">
          <span>IEP N.° 20973</span>
          <i></i>
          <span>Sistema de gestión académica</span>
          <i></i>
          <span>{{ anioActual() }}</span>
        </footer>
      }
    </main>
  `,
  styles: [`
    :host { display: block; width: 100%; min-width: 0; color: var(--text-primary, #172033); }
    * { box-sizing: border-box; }
    .dashboard {
      width: 100%; max-width: 1500px; min-height: 100%;
      margin: 0 auto; padding: clamp(18px, 2.5vw, 32px);
      background: var(--bg-app, #f4f7fb);
    }
    .welcome-panel {
      position: relative; isolation: isolate; overflow: hidden;
      display: flex; align-items: center; justify-content: space-between;
      gap: 28px; min-height: 218px; padding: clamp(26px, 4vw, 42px);
      border-radius: 24px; color: #fff;
      background: linear-gradient(115deg, #123d86 0%, #1764c7 55%, #3989ee 100%);
      box-shadow: 0 16px 36px rgba(22, 91, 180, .19);
    }
    .welcome-copy { position: relative; z-index: 2; max-width: 760px; }
    .eyebrow { display: block; margin-bottom: 14px; color: #c7dcff; font-size: 10px; font-weight: 800; letter-spacing: 1.65px; }
    h1 { margin: 0; color: #fff; font-size: clamp(30px, 4vw, 43px); line-height: 1.12; font-weight: 800; letter-spacing: -.9px; }
    h1 span { color: #ffd166; }
    .welcome-copy > p { margin: 12px 0 20px; color: #e4efff; font-size: 14px; line-height: 1.6; }
    .welcome-tags { display: flex; flex-wrap: wrap; gap: 9px; }
    .tag { display: inline-flex; align-items: center; gap: 8px; padding: 8px 13px; border: 1px solid rgba(255,255,255,.25); border-radius: 999px; background: rgba(255,255,255,.13); color: #fff; font-size: 11px; font-weight: 700; }
    .tag-dot { width: 7px; height: 7px; border-radius: 50%; background: #5ee0a0; box-shadow: 0 0 0 4px rgba(94,224,160,.15); }
    .welcome-avatar { position: relative; z-index: 2; display: grid; place-items: center; flex: 0 0 100px; width: 100px; height: 100px; border: 3px solid rgba(255,255,255,.55); border-radius: 50%; background: rgba(255,255,255,.16); color: #fff; font-size: 34px; font-weight: 800; box-shadow: 0 8px 24px rgba(0,0,0,.12); }
    .welcome-decoration { position: absolute; z-index: 1; border: 1px solid rgba(255,255,255,.12); border-radius: 50%; pointer-events: none; }
    .decoration-one { width: 260px; height: 260px; right: 8%; top: -150px; }
    .decoration-two { width: 360px; height: 360px; right: -7%; bottom: -280px; background: rgba(255,255,255,.045); }
    .summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 15px; margin: 20px 0 30px; }
    .summary-card { display: flex; align-items: center; gap: 14px; min-width: 0; padding: 19px; border: 1px solid var(--border, #e1e8f0); border-radius: 17px; background: var(--bg-card, #fff); box-shadow: 0 5px 18px rgba(15,23,42,.035); }
    .summary-icon { display: grid; place-items: center; flex: 0 0 45px; width: 45px; height: 45px; border-radius: 13px; font-size: 22px; font-weight: 700; }
    .icon-blue { background: #e8f1ff; color: #2563eb; }
    .icon-violet { background: #f0ebff; color: #7554d6; }
    .icon-green { background: #e5f8ef; color: #15945b; }
    .summary-card > div:last-child { display: flex; flex-direction: column; min-width: 0; gap: 3px; }
    .summary-label { color: var(--text-muted, #718096); font-size: 11px; font-weight: 600; }
    .summary-card strong { overflow: hidden; color: var(--text-primary, #172033); font-size: 16px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
    .summary-card small { color: var(--text-muted, #718096); font-size: 11px; }
    .section-heading { display: flex; justify-content: space-between; align-items: end; margin-bottom: 16px; }
    .section-kicker { color: #3978d4; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; }
    .section-heading h2 { margin: 5px 0 5px; color: var(--text-primary, #172033); font-size: 22px; font-weight: 800; letter-spacing: -.4px; }
    .section-heading p { margin: 0; color: var(--text-muted, #718096); font-size: 13px; }
    .access-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 16px; }
    .access-card { display: flex; flex-direction: column; min-height: 220px; padding: 23px; border: 1px solid var(--border, #e1e8f0); border-radius: 18px; background: var(--bg-card, #fff); color: inherit; text-decoration: none; box-shadow: 0 5px 18px rgba(15,23,42,.035); transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
    .access-card:hover { transform: translateY(-3px); border-color: #9bbdf0; box-shadow: 0 13px 28px rgba(15,23,42,.09); }
    .access-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
    .access-icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 13px; font-size: 22px; font-weight: 700; }
    .grades-icon { color: #1d63c5; background: #e8f1ff; }
    .profile-icon { color: #12845a; background: #e5f8ef; }
    .access-arrow { color: var(--text-muted, #718096); font-size: 20px; }
    .access-label { color: var(--text-muted, #718096); font-size: 9px; font-weight: 800; letter-spacing: 1.25px; }
    .access-card h3 { margin: 7px 0 7px; color: var(--text-primary, #172033); font-size: 18px; font-weight: 800; }
    .access-card p { margin: 0; color: var(--text-secondary, #4b5568); font-size: 13px; line-height: 1.6; }
    .access-link { display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 20px; color: #2563eb; font-size: 12px; font-weight: 800; }
    .access-link b { font-size: 17px; }
    .encouragement { display: flex; align-items: center; gap: 16px; margin-top: 19px; padding: 20px 22px; border: 1px solid #b8d9ff; border-radius: 17px; background: linear-gradient(100deg, #edf6ff, #e4f2ff); }
    .encouragement-icon { display: grid; place-items: center; flex: 0 0 43px; width: 43px; height: 43px; border-radius: 13px; background: #d4e9ff; color: #1764c7; font-size: 25px; }
    .encouragement strong { color: #174b83; font-size: 15px; font-weight: 800; }
    .encouragement p { margin: 4px 0 0; color: #456987; font-size: 12px; line-height: 1.55; }
    .dashboard-footer { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px; padding: 25px 0 5px; color: var(--text-muted, #718096); font-size: 11px; }
    .dashboard-footer i { width: 4px; height: 4px; border-radius: 50%; background: #8ca5c5; }
    .loading-state { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 55vh; gap: 14px; color: var(--text-muted, #718096); font-size: 13px; }
    .spinner { width: 34px; height: 34px; border: 3px solid var(--border, #e1e8f0); border-top-color: #2563eb; border-radius: 50%; animation: spin .7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 900px) { .summary-grid { grid-template-columns: 1fr 1fr; } .summary-card:last-child { grid-column: 1 / -1; } }
    @media (max-width: 640px) {
      .dashboard { padding: 15px; }
      .welcome-panel { min-height: 0; padding: 24px 20px; gap: 14px; border-radius: 18px; }
      .welcome-avatar { flex-basis: 62px; width: 62px; height: 62px; font-size: 23px; }
      .eyebrow { font-size: 8px; letter-spacing: 1px; }
      .welcome-copy > p { font-size: 12px; }
      .tag { padding: 7px 10px; font-size: 10px; }
      .summary-grid { grid-template-columns: 1fr; gap: 10px; margin: 14px 0 25px; }
      .summary-card:last-child { grid-column: auto; }
      .summary-card { padding: 14px; }
      .section-heading h2 { font-size: 19px; }
      .access-grid { grid-template-columns: 1fr; }
      .access-card { min-height: 195px; padding: 19px; }
      .encouragement { align-items: flex-start; padding: 16px; }
      .dashboard-footer { font-size: 10px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: .01ms !important;
        transition-duration: .01ms !important;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly estudiantesService = inject(EstudianteService);
  private readonly api = environment.apiUrl;

  readonly cargando = signal(true);
  readonly nombreEstudiante = signal('');
  readonly nivel = signal<NivelDashboard>('Primaria');
  readonly gradoNombre = signal('');
  readonly seccionNombre = signal('');
  readonly anioAcademico = signal(`Año Académico ${new Date().getFullYear()}`);

  readonly primerNombre = computed(() =>
    this.nombreEstudiante().trim().split(/\s+/)[0] || 'Estudiante'
  );

  readonly iniciales = computed(() => {
    const partes = this.nombreEstudiante().trim().split(/\s+/).filter(Boolean);
    return partes.length > 1
      ? `${partes[0][0]}${partes[1][0]}`.toUpperCase()
      : (partes[0]?.[0] ?? 'E').toUpperCase();
  });

  readonly anioActual = computed(() => new Date().getFullYear());

  ngOnInit(): void {
    const usuario = this.auth.usuarioActual();

    if (!usuario || usuario.rol !== 'ESTUDIANTE') {
      this.nombreEstudiante.set(
        `${usuario?.nombre ?? 'Usuario'} ${usuario?.apellido ?? ''}`.trim()
      );
      this.cargando.set(false);
      return;
    }

    this.nombreEstudiante.set(
      `${usuario.nombre ?? ''} ${usuario.apellido ?? ''}`.trim() ||
      usuario.nombreCompleto ||
      usuario.username ||
      'Estudiante'
    );

    this.buscarEstudiante(usuario);
  }

  private buscarEstudiante(usuario: Usuario): void {
    const datosLocales: unknown[] = this.estudiantesService.getTodos().length
      ? this.estudiantesService.getTodos()
      : ESTUDIANTES;

    const fallback = toDashboardRecords(datosLocales);

    this.http.get<unknown>(`${this.api}/estudiantes`).subscribe({
      next: respuesta => {
        const lista = this.extraerLista(respuesta);
        const estudiante = this.encontrarEstudiante(lista, usuario) ??
          this.encontrarEstudiante(fallback, usuario);

        this.aplicarEstudiante(estudiante, usuario);
      },
      error: () => {
        const estudiante = this.encontrarEstudiante(fallback, usuario);
        this.aplicarEstudiante(estudiante, usuario);
      }
    });
  }

  private extraerLista(respuesta: unknown): DashboardRecord[] {
    if (Array.isArray(respuesta)) {
      return toDashboardRecords(respuesta);
    }

    if (isRecord(respuesta)) {
      for (const key of ['value', 'data', 'content', 'estudiantes']) {
        const value = respuesta[key];
        if (Array.isArray(value)) {
          return toDashboardRecords(value);
        }
      }
    }

    return [];
  }

  private encontrarEstudiante(
    lista: DashboardRecord[],
    usuario: Usuario
  ): DashboardRecord | undefined {
    const referencia = String(usuario.referenciaId ?? '').trim().toLowerCase();
    const username = String(usuario.username ?? '').trim().toLowerCase();
    const nombreCompleto =
      `${usuario.nombre ?? ''} ${usuario.apellido ?? ''}`.trim().toLowerCase();

    return lista.find(estudiante =>
      referencia &&
      getText(estudiante, 'id', 'estudianteId').toLowerCase() === referencia
    ) ?? lista.find(estudiante => {
      const documentos = [
        getText(estudiante, 'dni'),
        getText(estudiante, 'numeroDocumento'),
        getText(estudiante, 'documentNumber'),
        getText(estudiante, 'codigoEstudiante'),
        getText(estudiante, 'studentCode')
      ].map(value => value.trim().toLowerCase());

      const nombres = [
        `${getText(estudiante, 'nombres', 'nombre')} ${getText(estudiante, 'apellidos', 'apellido')}`.trim().toLowerCase(),
        `${getText(estudiante, 'apellidos', 'apellido')} ${getText(estudiante, 'nombres', 'nombre')}`.trim().toLowerCase()
      ];

      return documentos.includes(username) ||
        nombres.includes(username) ||
        (!!nombreCompleto && nombres.includes(nombreCompleto));
    });
  }

  private aplicarEstudiante(
    estudiante: DashboardRecord | undefined,
    usuario: Usuario
  ): void {
    if (!estudiante) {
      const nivelUsuario = this.normalizarNivel(usuario.nivelEducativo);
      if (nivelUsuario) this.nivel.set(nivelUsuario);
      this.cargando.set(false);
      return;
    }

    const nombre =
      `${getText(estudiante, 'nombres', 'nombre')} ${getText(estudiante, 'apellidos', 'apellido')}`.trim();

    if (nombre) this.nombreEstudiante.set(nombre);

    const nivel = this.normalizarNivel(
      estudiante['nivelEducativo'] ??
      estudiante['nivel'] ??
      usuario.nivelEducativo
    );

    if (nivel) this.nivel.set(nivel);

    const grado = getText(
      estudiante,
      'gradoNombre',
      'nombreGrado',
      'gradeName'
    ) ||
      getNestedText(estudiante, 'grado', 'nombre') ||
      this.formatearGrado(estudiante['gradoId']);

    const seccion = getText(
      estudiante,
      'seccionNombre',
      'nombreSeccion'
    ) ||
      getNestedText(estudiante, 'seccion', 'nombre') ||
      this.formatearSeccion(estudiante['seccionId']);

    this.gradoNombre.set(grado.trim());
    this.seccionNombre.set(seccion.trim());

    const id = estudiante['id'] ?? estudiante['estudianteId'];

    if (typeof id === 'string' || typeof id === 'number') {
      this.cargarAnioAcademico(id);
    }

    this.cargando.set(false);
  }

  private cargarAnioAcademico(estudianteId: string | number): void {
    this.http.get<unknown>(`${this.api}/matriculas`, {
      params: { estudianteId: String(estudianteId) }
    }).subscribe({
      next: respuesta => {
        const matriculas = this.extraerLista(respuesta);

        const activa = matriculas.find(matricula =>
          !['ELIMINADO', 'INACTIVO', 'ANULADO'].includes(
            getText(matricula, 'estado', 'status').toUpperCase()
          )
        );

        if (activa) {
          const anio = getText(activa, 'anioAcademico', 'academicYear');
          if (anio) this.anioAcademico.set(`Año Académico ${anio}`);
        }
      },
      error: () => undefined
    });
  }

  private normalizarNivel(valor: unknown): NivelDashboard | null {
    const nivel = String(valor ?? '').trim().toLowerCase();

    if (nivel.includes('inicial')) return 'Inicial';
    if (nivel.includes('primaria')) return 'Primaria';
    if (nivel.includes('secundaria')) return 'Secundaria';

    return null;
  }

  private formatearGrado(valor: unknown): string {
    const id = String(valor ?? '').trim();
    const match = id.match(/(?:^|[-_])(\d+)(?:$|[-_])/);

    if (!match) return id;

    const numero = Number(match[1]);

    if (id.toLowerCase().startsWith('i-')) {
      return `${numero} años`;
    }

    return `${numero}.° grado`;
  }

  private formatearSeccion(valor: unknown): string {
    const id = String(valor ?? '').trim();
    const partes = id.split(/[-_]/);

    return partes.length > 1
      ? `Sección ${partes[partes.length - 1]}`
      : id;
  }
}