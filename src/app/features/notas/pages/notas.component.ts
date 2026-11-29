import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotasService } from '../services/notas.service';
import { MatriculasService } from '../../matriculas/services/matriculas.service';
import { GradosService } from '../../grados/services/grados.service';
import { CursosService } from '../../cursos/services/cursos.service';
import { CompetenciasService } from '../../competencias/services/competencias.service';
import { PeriodosService } from '../../periodos/services/periodos.service';
import { ProfesoresService } from '../../profesores/services/profesores.service';
import { ExportService } from '../../../core/services/export.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { Nota, NotaForm } from '../interfaces/nota.interface';
import { Matricula } from '../../matriculas/interfaces/matricula.interface';
import { Grado, Seccion } from '../../grados/interfaces/grado.interface';
import { Curso } from '../../cursos/interfaces/curso.interface';
import { Competencia } from '../../competencias/interfaces/competencia.interface';
import { Periodo } from '../../periodos/interfaces/periodo.interface';
import { Profesor } from '../../profesores/interfaces/profesor.interface';
import { NivelEducativo } from '../../../shared/interfaces';

interface FilaEstudiante {
  matriculaId: number;
  estudianteId: number;
  nombre: string;
  codigo: string;
  documento: string;
  notas: Record<number, { calificacion: string; notaId?: number; obs?: string }>;
}

@Component({
  selector: 'app-notas',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  template: `
<div class="page-container">
  <div class="page-header">
    <div>
      <h2>📝 Registro de Notas</h2>
      <p>Calificaciones por nivel, grado, sección, curso y periodo</p>
    </div>
  </div>

  <!-- Filtros de selección -->
  <div class="card" style="margin-bottom:16px">
    <h4 style="margin-bottom:14px;color:#1E3A5F">🔍 Seleccionar contexto de evaluación</h4>
    <div class="form-grid form-grid-3" style="gap:12px">
      <div class="form-group">
        <label for="notas-nivel">Nivel Educativo *</label>
        <select id="notas-nivel" class="form-control" [(ngModel)]="selNivelValue" (change)="onNivelChange()">
          <option value="">— Seleccionar —</option>
          <option value="INICIAL">Inicial</option>
          <option value="PRIMARIA">Primaria</option>
          <option value="SECUNDARIA">Secundaria</option>
        </select>
      </div>
      <div class="form-group">
        <label for="notas-grado">Grado *</label>
        <select id="notas-grado" class="form-control" [(ngModel)]="selGradoIdValue" (change)="onGradoChange()" [disabled]="!selNivel()">
          <option value="">— Seleccionar —</option>
          @for (g of gradosFiltrados(); track g.id) {
            <option [value]="g.id">{{ g.nombre }}</option>
          }
        </select>
      </div>
      <div class="form-group">
        <label for="notas-seccion">Sección *</label>
        <select id="notas-seccion" class="form-control" [(ngModel)]="selSeccionIdValue" (change)="onSeccionChange()" [disabled]="!selGradoId()">
          <option value="">— Seleccionar —</option>
          @for (s of seccionesFiltradas(); track s.id) {
            <option [value]="s.id">{{ s.nombre }} ({{ s.turno }})</option>
          }
        </select>
      </div>
      <div class="form-group">
        <label for="notas-curso">Curso / Área Curricular *</label>
        <select id="notas-curso" class="form-control" [(ngModel)]="selCursoIdValue" (change)="onCursoChange()" [disabled]="!selNivel()">
          <option value="">— Seleccionar —</option>
          @for (c of cursosFiltrados(); track c.id) {
            <option [value]="c.id">{{ c.nombre }}</option>
          }
        </select>
      </div>
      <div class="form-group">
        <label for="notas-periodo">Periodo Académico *</label>
        <select id="notas-periodo" class="form-control" [(ngModel)]="selPeriodoIdValue" (change)="onPeriodoChange()" [disabled]="!selNivel()">
          <option value="">— Seleccionar —</option>
          @for (p of periodos(); track p.id) {
            <option [value]="p.id">{{ p.nombre }} {{ p.anioAcademico }}{{ p.activo ? ' ✅' : '' }}</option>
          }
        </select>
      </div>
      <div class="form-group">
        <label for="notas-profesor">Profesor Responsable</label>
        <select id="notas-profesor" class="form-control" [(ngModel)]="selProfesorIdValue">
          <option value="">— Sin asignar —</option>
          @for (p of profesores(); track p.id) {
            <option [value]="p.id">{{ p.apellidos }}, {{ p.nombres }}</option>
          }
        </select>
      </div>
      <div class="form-group" style="align-self:flex-end">
        <button class="btn btn-primary w-full" (click)="cargarTabla()" [disabled]="!puedeCargar()">
          Cargar Lista de Estudiantes
        </button>
      </div>
    </div>
  </div>

  <!-- Tabla de notas -->
  @if (tablaVisible()) {
    <div class="card">
      <!-- Barra de acciones -->
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px">
        <div>
          <h4 style="margin:0;color:#1E3A5F">{{ encabezadoTabla() }}</h4>
          <p class="text-muted text-sm">{{ filas().length }} estudiante(s) · {{ competenciasActuales().length }} competencia(s)</p>
        </div>
        <div class="d-flex gap-2 flex-wrap">
          <button class="btn btn-success btn-sm" (click)="guardarTodas()" [disabled]="guardando()">
            💾 {{ guardando() ? 'Guardando...' : 'Guardar Notas' }}
          </button>
          <button class="btn btn-outline btn-sm" (click)="exportarExcel()">📊 Excel</button>
          <button class="btn btn-outline btn-sm" (click)="exportarCSV()">📄 CSV</button>
          <button class="btn btn-outline btn-sm" (click)="imprimir()">🖨️ Imprimir</button>
        </div>
      </div>

      @if (cargando()) {
        <div class="loading-wrap"><div class="spinner-md"></div> Cargando...</div>
      } @else if (filas().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <p>No hay estudiantes matriculados en esta sección y periodo</p>
        </div>
      } @else {
        <div class="table-wrap" id="tabla-notas">
          <table class="table" style="min-width:700px">
            <thead>
              <tr>
                <th style="min-width:50px">#</th>
                <th style="min-width:60px">Código</th>
                <th style="min-width:200px">Apellidos y Nombres</th>
                @for (comp of competenciasActuales(); track comp.id) {
                  <th style="min-width:140px;font-size:12px" [title]="comp.nombre">
                    {{ comp.codigo }}<br>
                    <span class="text-muted" style="font-weight:400;font-size:11px">{{ comp.nombre | slice:0:30 }}...</span>
                  </th>
                }
                <th style="min-width:80px">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.estudianteId; let i = $index) {
                <tr>
                  <td class="text-muted text-sm">{{ i+1 }}</td>
                  <td><code style="font-size:12px">{{ fila.codigo }}</code></td>
                  <td><strong>{{ fila.nombre }}</strong><br><span class="text-muted text-sm">{{ fila.documento }}</span></td>
                  @for (comp of competenciasActuales(); track comp.id) {
                    <td>
                      <input
                        class="form-control"
                        style="width:100%;padding:6px 8px;font-size:14px;text-align:center"
                        [(ngModel)]="fila.notas[comp.id].calificacion"
                        [placeholder]="escalaSugerida()"
                        [title]="'Calificación de ' + fila.nombre + ' en ' + comp.nombre"
                      />
                    </td>
                  }
                  <td>
                    <button class="btn btn-outline btn-sm btn-icon" title="Ver detalle" (click)="verDetalle(fila)">👁️</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <p style="font-size:12px;color:#a0aec0;margin-top:10px;text-align:right">
          Escala sugerida para {{ selNivel() }}: <strong>{{ escalaSugerida() }}</strong> — configurable según la institución
        </p>
      }
    </div>

    <!-- Vista historial -->
    <div class="card" style="margin-top:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <h4 style="margin:0;color:#1E3A5F">📚 Historial de Notas Registradas</h4>
        <button class="btn btn-outline btn-sm" (click)="toggleEliminadas()">
          {{ verEliminadas() ? 'Ver activas' : '🗑️ Ver eliminadas' }}
        </button>
      </div>
      @if (notasFiltradas().length === 0) {
        <p class="text-muted text-sm">No hay notas registradas para esta selección.</p>
      } @else {
        <div class="table-wrap">
          <table class="table" style="font-size:13px">
            <thead>
              <tr><th>Estudiante</th><th>Competencia</th><th>Calificación</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              @for (n of notasFiltradas(); track n.id) {
                <tr>
                  <td>{{ n.estudianteNombre }}<br><span class="text-muted text-sm">{{ n.estudianteCodigo }}</span></td>
                  <td class="text-sm">{{ n.competenciaNombre }}</td>
                  <td><strong style="font-size:16px;color:#1E3A5F">{{ n.calificacion }}</strong></td>
                  <td class="text-sm text-muted">{{ n.fechaRegistro }}</td>
                  <td><span class="badge badge-{{ n.estado.toLowerCase() }}">{{ n.estado }}</span></td>
                  <td>
                    <div class="acciones">
                      @if (n.estado !== 'ELIMINADO') {
                        <button class="btn btn-danger btn-sm btn-icon" (click)="confirmarEliminarNota(n)">🗑️</button>
                      } @else {
                        <button class="btn btn-success btn-sm" (click)="restaurarNota(n)">↩️</button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  }

  @if (!tablaVisible() && !puedeCargar()) {
    <div class="empty-state" style="padding:60px 20px">
      <div class="empty-icon">📝</div>
      <p>Selecciona nivel, grado, sección, curso y periodo para cargar la lista de estudiantes</p>
    </div>
  }
</div>

<!-- Modal Detalle -->
@if (detalleVisible()) {
  <div class="modal-overlay" (click)="detalleVisible.set(false)">
    <div class="modal" (click)="$event.stopPropagation()">
      <div class="modal-header">
        <h3>📄 Detalle: {{ filaDetalle()?.nombre }}</h3>
        <button class="btn-close-modal" (click)="detalleVisible.set(false)">×</button>
      </div>
      <div class="modal-body">
        <p class="text-muted text-sm" style="margin-bottom:14px">Código: {{ filaDetalle()?.codigo }}</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Competencia</th><th>Calificación</th></tr></thead>
            <tbody>
              @for (comp of competenciasActuales(); track comp.id) {
                <tr>
                  <td>{{ comp.nombre }}</td>
                  <td><strong>{{ filaDetalle()?.notas?.[comp.id]?.calificacion || '—' }}</strong></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" (click)="detalleVisible.set(false)">Cerrar</button>
      </div>
    </div>
  </div>
}

<app-confirm-dialog [visible]="confirmVisible()" titulo="Eliminar Nota"
  [mensaje]="'¿Eliminar esta calificación? Se puede restaurar después.'"
  tipo="danger" (confirmado)="eliminarNota()" (cancelado)="confirmVisible.set(false)" />
  `
})
export class NotasComponent implements OnInit {
  private notasSvc = inject(NotasService);
  private matriculasSvc = inject(MatriculasService);
  private gradosSvc = inject(GradosService);
  private cursosSvc = inject(CursosService);
  private competenciasSvc = inject(CompetenciasService);
  private periodosSvc = inject(PeriodosService);
  private profesoresSvc = inject(ProfesoresService);
  private exportSvc = inject(ExportService);
  private notif = inject(NotificationService);
  private auth = inject(AuthService);

  cargando = signal(false); guardando = signal(false);
  tablaVisible = signal(false); detalleVisible = signal(false);
  confirmVisible = signal(false); verEliminadas = signal(false);
  notaSeleccionada = signal<Nota|null>(null);
  filaDetalle = signal<FilaEstudiante|null>(null);

  // sel como signals individuales para que computed() reaccione al cambio
  selNivel     = signal<NivelEducativo|''>('');
  selGradoId   = signal<number|''>('');
  selSeccionId = signal<number|''>('');
  selCursoId   = signal<number|''>('');
  selPeriodoId = signal<number|''>('');
  selProfesorId = signal<number|''>('');

  // Getters/setters para [(ngModel)] en el template
  get selNivelValue()        { return this.selNivel(); }
  set selNivelValue(v: unknown)  { this.selNivel.set((v as NivelEducativo | '') || ''); }
  get selGradoIdValue()      { return this.selGradoId(); }
  set selGradoIdValue(v: unknown) { this.selGradoId.set(v ? Number(v) : ''); }
  get selSeccionIdValue()      { return this.selSeccionId(); }
  set selSeccionIdValue(v: unknown) { this.selSeccionId.set(v ? Number(v) : ''); }
  get selCursoIdValue()      { return this.selCursoId(); }
  set selCursoIdValue(v: unknown) { this.selCursoId.set(v ? Number(v) : ''); }
  get selPeriodoIdValue()      { return this.selPeriodoId(); }
  set selPeriodoIdValue(v: unknown) { this.selPeriodoId.set(v ? Number(v) : ''); }
  get selProfesorIdValue()      { return this.selProfesorId(); }
  set selProfesorIdValue(v: unknown) { this.selProfesorId.set(v ? Number(v) : ''); }

  grados = signal<Grado[]>([]); secciones = signal<Seccion[]>([]);
  cursos = signal<Curso[]>([]); competencias = signal<Competencia[]>([]);
  periodos = signal<Periodo[]>([]); profesores = signal<Profesor[]>([]);
  matriculas = signal<Matricula[]>([]);
  notas = signal<Nota[]>([]); filas = signal<FilaEstudiante[]>([]);

  gradosFiltrados    = computed(() => this.grados().filter(g => g.nivel === this.selNivel() && g.estado === 'ACTIVO'));
  seccionesFiltradas = computed(() => {
    const gId = this.selGradoId();
    if (!gId) return [];
    return this.secciones().filter(s => s.gradoId === gId && s.estado === 'ACTIVO');
  });
  cursosFiltrados    = computed(() => this.cursos().filter(c => c.nivel === this.selNivel() && c.estado !== 'ELIMINADO'));
  competenciasActuales = computed(() => this.competencias().filter(c => c.cursoId === Number(this.selCursoId()) && c.estado === 'ACTIVO'));
  notasFiltradas = computed(() => {
    const l = this.notas();
    return this.verEliminadas() ? l.filter(n => n.estado === 'ELIMINADO') : l.filter(n => n.estado !== 'ELIMINADO');
  });

  puedeCargar = computed(() =>
    !!this.selNivel() && !!this.selGradoId() && !!this.selSeccionId() &&
    !!this.selCursoId() && !!this.selPeriodoId()
  );

  encabezadoTabla = computed(() => {
    const g = this.grados().find(g => g.id === Number(this.selGradoId()));
    const s = this.secciones().find(s => s.id === Number(this.selSeccionId()));
    const c = this.cursos().find(c => c.id === Number(this.selCursoId()));
    const p = this.periodos().find(p => p.id === Number(this.selPeriodoId()));
    return `${this.selNivel()} · ${g?.nombre||''} · Sección ${s?.nombre||''} · ${c?.nombre||''} · ${p?.nombre||''}`;
  });

  escalaSugerida = computed(() => {
    switch (this.selNivel()) {
      case 'INICIAL':    return 'AD / A / B / C';
      case 'PRIMARIA':   return 'AD / A / B / C';
      case 'SECUNDARIA': return '0 – 20';
      default: return '—';
    }
  });

  ngOnInit(): void {
    this.gradosSvc.listarGrados().subscribe(d => this.grados.set(d));
    this.gradosSvc.listarSecciones().subscribe(d => this.secciones.set(d));
    this.cursosSvc.listar().subscribe(d => this.cursos.set(d));
    this.periodosSvc.listar().subscribe(d => this.periodos.set(d));
    this.profesoresSvc.listar().subscribe(d => this.profesores.set(d.filter((p: any) => p.estado === 'ACTIVO')));
  }

  onNivelChange(): void {
    this.selGradoId.set(''); this.selSeccionId.set(''); this.selCursoId.set('');
    this.tablaVisible.set(false);
  }
  onGradoChange(): void { this.selSeccionId.set(''); this.tablaVisible.set(false); }
  onSeccionChange(): void { this.tablaVisible.set(false); }
  onCursoChange(): void {
    this.competenciasSvc.listar({ cursoId: Number(this.selCursoId()), nivel: this.selNivel() as NivelEducativo })
      .subscribe(d => this.competencias.set(d));
    this.tablaVisible.set(false);
  }
  onPeriodoChange(): void { this.tablaVisible.set(false); }

  cargarTabla(): void {
    if (!this.puedeCargar()) return;
    this.cargando.set(true);
    this.matriculasSvc.listar({ periodoId: Number(this.selPeriodoId()) })
      .subscribe(matriculas => {
        this.matriculas.set(matriculas.filter(m =>
          m.estado !== 'ELIMINADO' &&
          m.nivelEducativo === this.selNivel() &&
          m.gradoId === Number(this.selGradoId()) &&
          m.seccionId === Number(this.selSeccionId())
        ));
        this.notasSvc.listar({
          nivelEducativo: this.selNivel() as NivelEducativo,
          gradoId: Number(this.selGradoId()),
          seccionId: Number(this.selSeccionId()),
          cursoId: Number(this.selCursoId()),
          periodoId: Number(this.selPeriodoId())
        }).subscribe(notas => {
          this.notas.set(notas);
          this.construirFilas();
          this.tablaVisible.set(true);
          this.cargando.set(false);
        });
      });
  }

  construirFilas(): void {
    const comps = this.competenciasActuales();
    const filas: FilaEstudiante[] = this.matriculas().map(m => {
      const notasEst: Record<number, { calificacion: string; notaId?: number; obs?: string }> = {};
      comps.forEach(c => {
        const nota = this.notas().find(n => n.estudianteId === m.estudianteId && n.competenciaId === c.id && n.estado !== 'ELIMINADO');
        notasEst[c.id] = { calificacion: nota?.calificacion || '', notaId: nota?.id, obs: nota?.observacion };
      });
      return { matriculaId: m.id, estudianteId: m.estudianteId, nombre: (m.estudianteNombres||'') + ' ' + (m.estudianteApellidos||''), codigo: m.estudianteCodigo||'', documento: m.estudianteDni||'', notas: notasEst };
    });
    this.filas.set(filas);
  }

  guardarTodas(): void {
    this.guardando.set(true);
    const comps = this.competenciasActuales();
    const usuario = this.auth.usuarioActual();
    let pendientes = 0; let completados = 0;
    this.filas().forEach(fila => {
      comps.forEach(comp => {
        const cal = fila.notas[comp.id]?.calificacion?.trim();
        if (!cal) return;
        const notaId = fila.notas[comp.id]?.notaId;
        pendientes++;
        if (notaId) {
          this.notasSvc.editar(notaId, { calificacion: cal }).subscribe({ next: () => { completados++; if (completados === pendientes) this.finGuardar(); } });
        } else {
          const form: NotaForm = {
            matriculaId: fila.matriculaId, estudianteId: fila.estudianteId,
            competenciaId: comp.id, cursoId: Number(this.selCursoId()),
            nivelEducativo: this.selNivel() as NivelEducativo,
            gradoId: Number(this.selGradoId()),
            seccionId: Number(this.selSeccionId()),
            periodoId: Number(this.selPeriodoId()),
            profesorId: this.selProfesorId() || usuario?.id,
            calificacion: cal
          };
          this.notasSvc.crear(form).subscribe({ next: (n) => { fila.notas[comp.id].notaId = n.id; completados++; if (completados === pendientes) this.finGuardar(); } });
        }
      });
    });
    if (pendientes === 0) { this.notif.info('No hay calificaciones nuevas para guardar'); this.guardando.set(false); }
  }

  finGuardar(): void {
    this.notasSvc.listar({
      nivelEducativo: this.selNivel() as NivelEducativo,
      gradoId: Number(this.selGradoId()),
      seccionId: Number(this.selSeccionId()),
      cursoId: Number(this.selCursoId()),
      periodoId: Number(this.selPeriodoId())
    }).subscribe(n => this.notas.set(n));
    this.notif.success('Calificaciones guardadas correctamente');
    this.guardando.set(false);
  }

  async exportarExcel(): Promise<void> {
    const comps = this.competenciasActuales();
    const columns = [
      { key: 'codigo', header: 'Código', width: 12 },
      { key: 'nombre', header: 'Apellidos y Nombres', width: 30 },
      ...comps.map(c => ({ key: `comp_${c.id}`, header: c.codigo, width: 14 }))
    ];
    const data = this.filas().map(f => {
      const row: Record<string, string> = { codigo: f.codigo, nombre: f.nombre };
      comps.forEach(c => { row[`comp_${c.id}`] = f.notas[c.id]?.calificacion || ''; });
      return row;
    });
    await this.exportSvc.exportarExcel(`notas_${this.encabezadoTabla().replace(/·/g,'_')}`, 'Notas', columns, data);
    this.notif.success('Archivo Excel generado');
  }

  exportarCSV(): void {
    const comps = this.competenciasActuales();
    const columns = [
      { key: 'codigo', header: 'Código' },
      { key: 'nombre', header: 'Apellidos y Nombres' },
      ...comps.map(c => ({ key: `comp_${c.id}`, header: c.codigo }))
    ];
    const data = this.filas().map(f => {
      const row: Record<string, string> = { codigo: f.codigo, nombre: f.nombre };
      comps.forEach(c => { row[`comp_${c.id}`] = f.notas[c.id]?.calificacion || ''; });
      return row;
    });
    this.exportSvc.exportarCSV(`notas_${Date.now()}`, columns, data);
    this.notif.success('Archivo CSV generado');
  }

  imprimir(): void {
    if (!this.filas().length) {
      this.notif.info('No hay estudiantes para imprimir');
      return;
    }

    // Se abre un documento NUEVO e independiente.
    // Así nunca se copia el sidebar ni el encabezado del sistema.
    const ventana = window.open('', '_blank', 'width=1200,height=850');

    if (!ventana) {
      this.notif.error('Permite las ventanas emergentes para imprimir el registro.');
      return;
    }

    const escapar = (valor: unknown): string =>
      String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

    const comps = this.competenciasActuales();
    const grado = this.grados().find(g => g.id === Number(this.selGradoId()));
    const seccion = this.secciones().find(s => s.id === Number(this.selSeccionId()));
    const curso = this.cursos().find(c => c.id === Number(this.selCursoId()));
    const periodo = this.periodos().find(p => p.id === Number(this.selPeriodoId()));

    const thComps = comps
      .map(c => `<th title="${escapar(c.nombre)}">${escapar(c.codigo)}<small>${escapar(c.nombre)}</small></th>`)
      .join('');

    const filasHtml = this.filas().map((fila, index) => {
      const celdasNotas = comps.map(comp => `
        <td class="nota">${escapar(fila.notas[comp.id]?.calificacion || '—')}</td>
      `).join('');

      return `
        <tr>
          <td class="numero">${index + 1}</td>
          <td>${escapar(fila.codigo)}</td>
          <td class="estudiante">
            <strong>${escapar(fila.nombre)}</strong>
            <small>DNI: ${escapar(fila.documento || '—')}</small>
          </td>
          ${celdasNotas}
        </tr>
      `;
    }).join('');

    const fecha = new Date().toLocaleDateString('es-PE');

    const documento = `<!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Registro de Notas</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 12mm;
          }

          * {
            box-sizing: border-box;
          }

          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            background: #fff;
            color: #172033;
            font-family: Arial, Helvetica, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .documento {
            width: 100%;
            margin: 0 auto;
          }

          .encabezado {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 20px;
            padding: 0 0 14px;
            border-bottom: 3px solid #1e3a5f;
            margin-bottom: 18px;
          }

          .marca {
            display: flex;
            align-items: center;
            gap: 12px;
          }

          .escudo {
            width: 48px;
            height: 48px;
            display: grid;
            place-items: center;
            border-radius: 12px;
            background: #eaf1fb;
            color: #1e3a5f;
            font-size: 25px;
          }

          .institucion {
            margin: 0 0 4px;
            color: #1e3a5f;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.2px;
            text-transform: uppercase;
          }

          h1 {
            margin: 0;
            color: #172033;
            font-size: 22px;
            line-height: 1.2;
          }

          .subtitulo {
            margin: 5px 0 0;
            color: #64748b;
            font-size: 11px;
          }

          .emision {
            text-align: right;
            color: #64748b;
            font-size: 10px;
            line-height: 1.6;
          }

          .emision strong {
            display: block;
            color: #1e3a5f;
            font-size: 11px;
          }

          .datos {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 9px;
            margin-bottom: 18px;
          }

          .dato {
            min-height: 52px;
            padding: 9px 11px;
            border: 1px solid #dbe3ef;
            border-radius: 8px;
            background: #f8fafc;
          }

          .dato span {
            display: block;
            margin-bottom: 5px;
            color: #64748b;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: .5px;
            text-transform: uppercase;
          }

          .dato strong {
            display: block;
            color: #1e293b;
            font-size: 11px;
          }

          .tabla-titulo {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin: 0 0 9px;
          }

          .tabla-titulo h2 {
            margin: 0;
            color: #1e3a5f;
            font-size: 14px;
          }

          .tabla-titulo span {
            color: #64748b;
            font-size: 10px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: auto;
            font-size: 9px;
          }

          thead {
            display: table-header-group;
          }

          th {
            padding: 9px 7px;
            border: 1px solid #1e3a5f;
            background: #1e3a5f;
            color: #fff;
            text-align: left;
            vertical-align: middle;
            font-size: 9px;
          }

          th small {
            display: block;
            margin-top: 3px;
            color: #dbeafe;
            font-size: 8px;
            font-weight: 400;
          }

          td {
            padding: 8px 7px;
            border: 1px solid #e2e8f0;
            color: #334155;
            vertical-align: middle;
          }

          tbody tr:nth-child(even) {
            background: #f5f8fc;
          }

          tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }

          td.numero,
          td.nota {
            text-align: center;
            font-weight: 700;
          }

          td.estudiante {
            min-width: 175px;
          }

          td.estudiante strong,
          td.estudiante small {
            display: block;
          }

          td.estudiante small {
            margin-top: 3px;
            color: #64748b;
            font-size: 8px;
          }

          .pie {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            margin-top: 34px;
            color: #64748b;
            font-size: 9px;
          }

          .firma {
            width: 210px;
            padding-top: 7px;
            border-top: 1px solid #94a3b8;
            text-align: center;
          }

          @media screen {
            body {
              padding: 24px;
              background: #eef2f7;
            }

            .documento {
              max-width: 1100px;
              padding: 28px;
              background: #fff;
              box-shadow: 0 4px 24px rgba(15, 23, 42, .10);
            }
          }
        </style>
      </head>
      <body>
        <main class="documento">
          <header class="encabezado">
            <div class="marca">
              <div class="escudo">🎓</div>
              <div>
                <p class="institucion">Institución Educativa · I.E.P. N.° 20973</p>
                <h1>Registro de Notas</h1>
                <p class="subtitulo">Sistema de Gestión y Seguimiento Académico</p>
              </div>
            </div>
            <div class="emision">
              <strong>REPORTE ACADÉMICO</strong>
              Fecha de emisión: ${escapar(fecha)}
            </div>
          </header>

          <section class="datos">
            <div class="dato">
              <span>Nivel educativo</span>
              <strong>${escapar(this.selNivel())}</strong>
            </div>
            <div class="dato">
              <span>Grado y sección</span>
              <strong>${escapar(grado?.nombre || '—')} · ${escapar(seccion?.nombre || '—')}</strong>
            </div>
            <div class="dato">
              <span>Curso / Área</span>
              <strong>${escapar(curso?.nombre || '—')}</strong>
            </div>
            <div class="dato">
              <span>Periodo académico</span>
              <strong>${escapar(periodo?.nombre || '—')}</strong>
            </div>
          </section>

          <div class="tabla-titulo">
            <h2>Calificaciones por estudiante</h2>
            <span>${this.filas().length} estudiante(s) · ${comps.length} competencia(s)</span>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Código</th>
                <th>Apellidos y Nombres</th>
                ${thComps}
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>

          <footer class="pie">
            <div>Sistema de Gestión Académica · I.E.P. N.° 20973</div>
            <div class="firma">Firma del docente responsable</div>
            <div class="firma">Firma de Dirección</div>
          </footer>
        </main>
        <script>
          window.addEventListener('load', function () {
            window.focus();
            window.print();
          });
        </script>
      </body>
      </html>`;

    ventana.document.open();
    ventana.document.write(documento);
    ventana.document.close();
  }

  verDetalle(fila: FilaEstudiante): void { this.filaDetalle.set(fila); this.detalleVisible.set(true); }
  confirmarEliminarNota(n: Nota): void { this.notaSeleccionada.set(n); this.confirmVisible.set(true); }
  eliminarNota(): void {
    const nota = this.notaSeleccionada();
    if (!nota) return;
    this.notasSvc.eliminar(nota.id).subscribe({
      next: () => { this.notif.success('Nota eliminada'); this.confirmVisible.set(false); this.cargarTabla(); },
      error: (e: Error) => this.notif.error(e.message)
    });
  }
  restaurarNota(n: Nota): void {
    this.notasSvc.restaurar(n.id).subscribe({ next: () => { this.notif.success('Nota restaurada'); this.cargarTabla(); }, error: (e: Error) => this.notif.error(e.message) });
  }
  toggleEliminadas(): void {
    this.verEliminadas.update(v => !v);
    this.cargarTabla();
  }
}
