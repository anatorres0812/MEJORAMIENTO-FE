
import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { NotificationService } from '../../../core/services/notification.service';
import { PeriodosService } from '../../periodos/services/periodos.service';
import { GradosService } from '../../grados/services/grados.service';
import { CursosService } from '../../cursos/services/cursos.service';
import { NotasService } from '../../notas/services/notas.service';

import { Nota } from '../../notas/interfaces/nota.interface';
import { Periodo } from '../../periodos/interfaces/periodo.interface';
import { Grado, Seccion } from '../../grados/interfaces/grado.interface';
import { Curso } from '../../cursos/interfaces/curso.interface';
import { formatDate } from '../../../shared/utils/helpers';

interface NotaFiltros {
  periodoId?: number;
  cursoId?: number;
}

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
<div class="page-container">

  <div class="page-header">
    <div>
      <h2>📄 Reportes y Exportación</h2>
      <p>Genera reportes académicos de calificaciones en PDF o Excel</p>
    </div>
  </div>

  <!-- FILTROS -->
  <div class="card" style="margin-bottom:20px">
    <h3 style="margin:0 0 18px;font-size:15px;font-weight:700;color:var(--text-primary);border-bottom:2px solid var(--border);padding-bottom:10px">
      🔍 Filtros del reporte
    </h3>

    <div class="form-grid form-grid-3">

      <div class="form-group">
        <label for="reporte-periodo">Periodo Académico</label>
        <select
          id="reporte-periodo"
          class="form-control"
          [(ngModel)]="filtro.periodoId"
          (change)="cargarNotas()">
          <option value="">Todos los periodos</option>
          @for (p of periodos(); track p.id) {
            <option [value]="p.id">
              {{ p.nombre }} — {{ p.anioAcademico }}
            </option>
          }
        </select>
      </div>

      <div class="form-group">
        <label for="reporte-nivel">Nivel Educativo</label>
        <select
          id="reporte-nivel"
          class="form-control"
          [(ngModel)]="filtro.nivel"
          (change)="onNivelChange()">
          <option value="">Todos</option>
          <option value="INICIAL">Inicial</option>
          <option value="PRIMARIA">Primaria</option>
          <option value="SECUNDARIA">Secundaria</option>
        </select>
      </div>

      <div class="form-group">
        <label for="reporte-grado">Grado</label>
        <select
          id="reporte-grado"
          class="form-control"
          [(ngModel)]="filtro.gradoId"
          (change)="onGradoChange()">
          <option value="">Todos los grados</option>
          @for (g of gradosFiltrados(); track g.id) {
            <option [value]="g.id">{{ g.nombre }}</option>
          }
        </select>
      </div>

      <div class="form-group">
        <label for="reporte-seccion">Sección</label>
        <select
          id="reporte-seccion"
          class="form-control"
          [(ngModel)]="filtro.seccionId"
          (change)="cargarNotas()">
          <option value="">Todas las secciones</option>
          @for (s of seccionesFiltradas(); track s.id) {
            <option [value]="s.id">{{ s.nombre }}</option>
          }
        </select>
      </div>

      <div class="form-group">
        <label for="reporte-curso">Curso</label>
        <select
          id="reporte-curso"
          class="form-control"
          [(ngModel)]="filtro.cursoId"
          (change)="cargarNotas()">
          <option value="">Todos los cursos</option>
          @for (c of cursos(); track c.id) {
            <option [value]="c.id">{{ c.nombre }}</option>
          }
        </select>
      </div>

      <div class="form-group" style="align-self:flex-end">
        <button
          class="btn btn-outline w-full"
          (click)="limpiarFiltros()">
          ✕ Limpiar filtros
        </button>
      </div>

    </div>
  </div>

  <!-- EXPORTACIÓN -->
  <div class="export-actions">

    <div class="export-card">
      <div class="export-icon">📄</div>

      <div class="export-info">
        <strong>Exportar a PDF</strong>
        <span>Reporte institucional A4 horizontal</span>
      </div>

      <button
        type="button"
        class="btn btn-primary btn-sm"
        [disabled]="generando()"
        (click)="exportarPDF()">
        {{ generando() ? 'Generando...' : 'Generar PDF' }}
      </button>
    </div>

    <div class="export-card">
      <div class="export-icon">📊</div>

      <div class="export-info">
        <strong>Exportar a Excel</strong>
        <span>Planilla organizada de calificaciones</span>
      </div>

      <button
        type="button"
        class="btn btn-success btn-sm"
        [disabled]="generando()"
        (click)="exportarExcel()">
        {{ generando() ? 'Generando...' : 'Generar Excel' }}
      </button>
    </div>

  </div>

  <!-- VISTA PREVIA -->
  <div class="card">

    <div class="preview-header">
      <h3>
        📋 Vista previa — {{ notasFiltradas().length }} registro(s)
      </h3>

      <span class="text-muted text-sm">
        La exportación incluye todos los registros filtrados.
      </span>
    </div>

    @if (cargando()) {

      <div class="loading-wrap">
        <div class="spinner-md"></div>
        Cargando datos...
      </div>

    } @else if (notasFiltradas().length === 0) {

      <div class="empty-state">
        <div class="empty-icon">📄</div>
        <p>No hay notas con los filtros seleccionados</p>
      </div>

    } @else {

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Estudiante</th>
              <th>DNI/Código</th>
              <th>Nivel</th>
              <th>Grado / Sección</th>
              <th>Curso</th>
              <th>Competencia</th>
              <th>Calificación</th>
              <th>Periodo</th>
              <th>Fecha</th>
            </tr>
          </thead>

          <tbody>
            @for (n of notasPaginadas(); track n.id; let i = $index) {
              <tr>
                <td class="text-muted text-sm">
                  {{ (paginaActual()-1)*pageSize+i+1 }}
                </td>

                <td>
                  <strong>{{ n.estudianteNombre }}</strong>
                </td>

                <td class="text-sm text-muted">
                  {{ n.estudianteCodigo }}
                </td>

                <td>
                  <span class="badge badge-{{ n.nivelEducativo.toLowerCase() }}">
                    {{ n.nivelEducativo }}
                  </span>
                </td>

                <td class="text-sm">
                  {{ n.gradoId ? 'Grado ' + n.gradoId : '—' }}
                  {{ n.seccionId ? ' / Sec.' + n.seccionId : '' }}
                </td>

                <td>{{ n.cursoNombre }}</td>

                <td class="text-sm">
                  {{ n.competenciaNombre }}
                </td>

                <td>
                  <span
                    class="cal-badge"
                    [style]="calStyle(n.calificacion)">
                    {{ n.calificacion }}
                  </span>
                </td>

                <td class="text-sm text-muted">
                  {{ n.periodoNombre }}
                </td>

                <td class="text-sm text-muted">
                  {{ n.fechaRegistro }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPaginas() > 1) {
        <div class="pagination">
          <button
            class="page-btn"
            (click)="irPagina(1)"
            [disabled]="paginaActual()===1">
            «
          </button>

          <button
            class="page-btn"
            (click)="irPagina(paginaActual()-1)"
            [disabled]="paginaActual()===1">
            ‹
          </button>

          @for (p of paginas(); track p) {
            <button
              class="page-btn"
              [class.active]="p===paginaActual()"
              (click)="irPagina(p)">
              {{ p }}
            </button>
          }

          <button
            class="page-btn"
            (click)="irPagina(paginaActual()+1)"
            [disabled]="paginaActual()===totalPaginas()">
            ›
          </button>

          <button
            class="page-btn"
            (click)="irPagina(totalPaginas())"
            [disabled]="paginaActual()===totalPaginas()">
            »
          </button>
        </div>
      }

    }

  </div>
</div>
  `,
  styles: [`
    .export-actions {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }

    .export-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      transition: border-color .2s, box-shadow .2s, transform .2s;
    }

    .export-card:hover {
      border-color: var(--accent);
      transform: translateY(-2px);
      box-shadow: 0 6px 20px var(--shadow-md);
    }

    .export-icon {
      font-size: 34px;
      flex-shrink: 0;
    }

    .export-info {
      flex: 1;
      min-width: 0;
    }

    .export-info strong {
      display: block;
      font-size: 14px;
      color: var(--text-primary);
      margin-bottom: 5px;
    }

    .export-info span {
      display: block;
      font-size: 12px;
      color: var(--text-muted);
    }

    .preview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }

    .preview-header h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
    }

    .cal-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 12px;
      font-weight: 700;
      font-size: 13px;
    }

    @media(max-width: 650px) {
      .export-card {
        flex-wrap: wrap;
      }

      .export-card button {
        width: 100%;
      }
    }
  `]
})
export class ReportesComponent implements OnInit {

  private notif = inject(NotificationService);
  private periodosSvc = inject(PeriodosService);
  private gradosSvc = inject(GradosService);
  private cursosSvc = inject(CursosService);
  private notasSvc = inject(NotasService);

  cargando = signal(false);
  generando = signal(false);

  paginaActual = signal(1);
  pageSize = 15;

  periodos = signal<Periodo[]>([]);
  grados = signal<Grado[]>([]);
  secciones = signal<Seccion[]>([]);
  cursos = signal<Curso[]>([]);
  notas = signal<Nota[]>([]);

  filtro = {
    periodoId: '',
    nivel: '',
    gradoId: '',
    seccionId: '',
    cursoId: ''
  };

  gradosFiltrados = computed(() =>
    this.filtro.nivel
      ? this.grados().filter(
          g => g.nivel === this.filtro.nivel && g.estado === 'ACTIVO'
        )
      : this.grados().filter(g => g.estado === 'ACTIVO')
  );

  seccionesFiltradas = computed(() =>
    this.filtro.gradoId
      ? this.secciones().filter(
          s => s.gradoId === Number(this.filtro.gradoId) &&
            s.estado === 'ACTIVO'
        )
      : this.secciones().filter(s => s.estado === 'ACTIVO')
  );

  notasFiltradas = computed(() => {
    let lista = this.notas().filter(n => n.estado === 'ACTIVO');

    if (this.filtro.periodoId) {
      lista = lista.filter(
        n => String(n.periodoId) === String(this.filtro.periodoId)
      );
    }

    if (this.filtro.nivel) {
      lista = lista.filter(
        n => n.nivelEducativo === this.filtro.nivel
      );
    }

    if (this.filtro.gradoId) {
      lista = lista.filter(
        n => n.gradoId === Number(this.filtro.gradoId)
      );
    }

    if (this.filtro.seccionId) {
      lista = lista.filter(
        n => n.seccionId === Number(this.filtro.seccionId)
      );
    }

    if (this.filtro.cursoId) {
      lista = lista.filter(
        n => n.cursoId === Number(this.filtro.cursoId)
      );
    }

    return lista;
  });

  totalPaginas = computed(() =>
    Math.max(
      1,
      Math.ceil(this.notasFiltradas().length / this.pageSize)
    )
  );

  paginas = computed(() =>
    Array.from(
      { length: this.totalPaginas() },
      (_, i) => i + 1
    )
  );

  notasPaginadas = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.pageSize;

    return this.notasFiltradas().slice(
      inicio,
      inicio + this.pageSize
    );
  });

  ngOnInit(): void {
    this.periodosSvc.listar('ACTIVO')
      .subscribe(d => this.periodos.set(d));

    this.gradosSvc.listarGrados()
      .subscribe(d => this.grados.set(d));

    this.gradosSvc.listarSecciones()
      .subscribe(d => this.secciones.set(d));

    this.cursosSvc.listar()
      .subscribe(d => this.cursos.set(d));

    this.cargarNotas();
  }

  cargarNotas(): void {
    this.cargando.set(true);
    this.paginaActual.set(1);

    const filtros: NotaFiltros = {};

    if (this.filtro.periodoId) {
      filtros.periodoId = Number(this.filtro.periodoId);
    }

    if (this.filtro.cursoId) {
      filtros.cursoId = Number(this.filtro.cursoId);
    }

    this.notasSvc.listar(filtros).subscribe({
      next: datos => {
        this.notas.set(datos);
        this.cargando.set(false);
      },
      error: error => {
        console.error('Error al cargar notas:', error);
        this.notif.error('No se pudieron cargar las calificaciones');
        this.cargando.set(false);
      }
    });
  }

  onNivelChange(): void {
    this.filtro.gradoId = '';
    this.filtro.seccionId = '';
    this.cargarNotas();
  }

  onGradoChange(): void {
    this.filtro.seccionId = '';
    this.cargarNotas();
  }

  limpiarFiltros(): void {
    this.filtro = {
      periodoId: '',
      nivel: '',
      gradoId: '',
      seccionId: '',
      cursoId: ''
    };

    this.cargarNotas();
  }

  // ==========================================
  // EXPORTAR PDF PROFESIONAL
  // ==========================================

  exportarPDF(): void {
    this.generando.set(true);

    const datos = this.notasFiltradas();

    if (datos.length === 0) {
      this.notif.error('No hay datos para exportar');
      this.generando.set(false);
      return;
    }

    Promise.all([
      import('jspdf'),
      import('jspdf-autotable')
    ])
      .then(([jspdfModule, autoTableModule]) => {

        const doc = new jspdfModule.jsPDF({
          orientation: 'landscape',
          unit: 'mm',
          format: 'a4'
        });

        const autoTable = autoTableModule.default;
        const fecha = new Date().toLocaleDateString('es-PE');
        const pageWidth = doc.internal.pageSize.getWidth();

        const notasNumericas = datos
          .map(n => Number(n.calificacion))
          .filter(n => Number.isFinite(n));

        const promedio = notasNumericas.length
          ? notasNumericas.reduce((a, b) => a + b, 0) /
            notasNumericas.length
          : 0;

        const estudiantes = new Set(
          datos.map(n => n.estudianteCodigo || n.estudianteNombre)
        ).size;

        const cursos = new Set(
          datos.map(n => n.cursoNombre).filter(Boolean)
        ).size;

        const periodo = this.periodos().find(
          p => String(p.id) === String(this.filtro.periodoId)
        );

        const filtros = [
          periodo ? `Periodo: ${periodo.nombre}` : 'Todos los periodos',
          this.filtro.nivel || 'Todos los niveles',
          this.filtro.gradoId
            ? `Grado: ${this.filtro.gradoId}`
            : 'Todos los grados',
          this.filtro.seccionId
            ? `Sección: ${this.filtro.seccionId}`
            : 'Todas las secciones',
          this.filtro.cursoId
            ? `Curso: ${this.cursos().find(c => String(c.id) === String(this.filtro.cursoId))?.nombre || this.filtro.cursoId}`
            : 'Todos los cursos'
        ].join(' | ');

        doc.setProperties({
          title: 'Reporte de Calificaciones',
          subject: 'Registro académico de estudiantes',
          author: 'Gestión Académica IEP 20973',
          creator: 'Sistema de Gestión Académica'
        });

        // ENCABEZADO
        doc.setFillColor(30, 58, 95);
        doc.rect(0, 0, pageWidth, 34, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('GESTIÓN ACADÉMICA', 14, 13);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(
          'INSTITUCIÓN EDUCATIVA I.E.P. N.° 20973',
          14,
          20
        );

        doc.text(
          'REPORTE OFICIAL DE CALIFICACIONES',
          14,
          27
        );

        doc.setFontSize(9);
        doc.text(
          `EMISIÓN: ${fecha}`,
          pageWidth - 14,
          15,
          { align: 'right' }
        );

        doc.setFontSize(8);
        doc.text(
          'DOCUMENTO ACADÉMICO',
          pageWidth - 14,
          22,
          { align: 'right' }
        );

        // RESUMEN
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text('Resumen de calificaciones', 14, 44);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);

        doc.text(
          `Filtros aplicados: ${filtros}`,
          14,
          50,
          { maxWidth: pageWidth - 28 }
        );

        const indicadores = [
          { titulo: 'ESTUDIANTES', valor: String(estudiantes) },
          { titulo: 'CURSOS', valor: String(cursos) },
          { titulo: 'CALIFICACIONES', valor: String(datos.length) },
          { titulo: 'PROMEDIO GENERAL', valor: promedio.toFixed(2) }
        ];

        const gap = 5;
        const ancho = (pageWidth - 28 - gap * 3) / 4;

        indicadores.forEach((item, index) => {
          const x = 14 + index * (ancho + gap);

          doc.setFillColor(245, 248, 252);
          doc.roundedRect(x, 57, ancho, 19, 2, 2, 'F');

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text(item.titulo, x + 4, 63);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(14);
          doc.setTextColor(37, 99, 235);
          doc.text(item.valor, x + 4, 71);
        });

        // TABLA
        autoTable(doc, {
          startY: 82,

          head: [[
            'N.°',
            'ESTUDIANTE',
            'CÓDIGO',
            'NIVEL',
            'GRADO / SECCIÓN',
            'CURSO',
            'COMPETENCIA',
            'NOTA',
            'PERIODO',
            'FECHA'
          ]],

          body: datos.map((n, i) => [
            i + 1,
            n.estudianteNombre || '—',
            n.estudianteCodigo || '—',
            n.nivelEducativo || '—',
            `${n.gradoId ? 'Grado ' + n.gradoId : '—'}${n.seccionId ? ' / Sec. ' + n.seccionId : ''}`,
            n.cursoNombre || '—',
            n.competenciaNombre || '—',
            n.calificacion || '—',
            n.periodoNombre || '—',
            n.fechaRegistro || '—'
          ]),

          theme: 'grid',

          styles: {
            font: 'helvetica',
            fontSize: 7,
            cellPadding: 2.5,
            textColor: [51, 65, 85],
            lineColor: [226, 232, 240],
            lineWidth: 0.15,
            valign: 'middle',
            overflow: 'linebreak'
          },

          headStyles: {
            fillColor: [30, 58, 95],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7,
            halign: 'center'
          },

          alternateRowStyles: {
            fillColor: [245, 248, 252]
          },

          columnStyles: {
            0: { cellWidth: 9, halign: 'center' },
            1: { cellWidth: 34 },
            2: { cellWidth: 19 },
            3: { cellWidth: 19 },
            4: { cellWidth: 25 },
            5: { cellWidth: 27 },
            6: { cellWidth: 43 },
            7: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
            8: { cellWidth: 23 },
            9: { cellWidth: 20 }
          },

          margin: {
            left: 14,
            right: 14,
            bottom: 17
          },

          showHead: 'everyPage',

          didParseCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 7) {
              const valor = String(data.cell.raw || '');
              const nota = Number(valor);

              if (Number.isFinite(nota)) {
                if (nota >= 17) {
                  data.cell.styles.textColor = [22, 101, 52];
                  data.cell.styles.fillColor = [220, 252, 231];
                } else if (nota >= 14) {
                  data.cell.styles.textColor = [30, 64, 175];
                  data.cell.styles.fillColor = [219, 234, 254];
                } else if (nota >= 11) {
                  data.cell.styles.textColor = [133, 77, 14];
                  data.cell.styles.fillColor = [254, 249, 195];
                } else {
                  data.cell.styles.textColor = [153, 27, 27];
                  data.cell.styles.fillColor = [254, 226, 226];
                }
              }
            }
          },

          didDrawPage: (data: any) => {
            const alto = doc.internal.pageSize.getHeight();

            doc.setDrawColor(226, 232, 240);
            doc.line(14, alto - 13, pageWidth - 14, alto - 13);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);

            doc.text(
              'Sistema de Gestión Académica | I.E.P. N.° 20973',
              14,
              alto - 8
            );

            doc.text(
              `Página ${data.pageNumber}`,
              pageWidth - 14,
              alto - 8,
              { align: 'right' }
            );
          }
        });

        const nombreArchivo =
          `reporte-calificaciones-${new Date().toISOString().slice(0, 10)}.pdf`;

        doc.save(nombreArchivo);

        this.notif.success('Reporte PDF generado correctamente');
        this.generando.set(false);
      })
      .catch((error: unknown) => {
        console.error('Error al generar PDF:', error);
        this.notif.error('No se pudo generar el PDF');
        this.generando.set(false);
      });
  }

  // ==========================================
  // EXPORTAR EXCEL PROFESIONAL
  // ==========================================

  exportarExcel(): void {
    this.generando.set(true);

    const datos = this.notasFiltradas();

    if (datos.length === 0) {
      this.notif.error('No hay datos para exportar');
      this.generando.set(false);
      return;
    }

    import('exceljs')
      .then(async ExcelJSModule => {

        const workbook = new ExcelJSModule.Workbook();

        workbook.creator = 'Gestión Académica IEP 20973';
        workbook.subject = 'Reporte de calificaciones';
        workbook.title = 'Registro de calificaciones';
        workbook.created = new Date();

        const worksheet = workbook.addWorksheet('Calificaciones', {
          pageSetup: {
            paperSize: 9,
            orientation: 'landscape',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            margins: {
              left: 0.25,
              right: 0.25,
              top: 0.5,
              bottom: 0.5,
              header: 0.2,
              footer: 0.2
            }
          }
        });

        const azul = 'FF1E3A5F';
        const azulClaro = 'FFEAF1FB';
        const blanco = 'FFFFFFFF';
        const gris = 'FFF5F8FC';
        const texto = 'FF334155';

        const estudiantes = new Set(
          datos.map(n => n.estudianteCodigo || n.estudianteNombre)
        ).size;

        const cursos = new Set(
          datos.map(n => n.cursoNombre).filter(Boolean)
        ).size;

        const notasNumericas = datos
          .map(n => Number(n.calificacion))
          .filter(n => Number.isFinite(n));

        const promedio = notasNumericas.length
          ? notasNumericas.reduce((a, b) => a + b, 0) /
            notasNumericas.length
          : 0;

        const periodo = this.periodos().find(
          p => String(p.id) === String(this.filtro.periodoId)
        );

        const filtros = [
          periodo ? `Periodo: ${periodo.nombre}` : 'Todos los periodos',
          this.filtro.nivel || 'Todos los niveles',
          this.filtro.gradoId ? `Grado: ${this.filtro.gradoId}` : 'Todos los grados',
          this.filtro.seccionId ? `Sección: ${this.filtro.seccionId}` : 'Todas las secciones',
          this.filtro.cursoId ? `Curso: ${this.filtro.cursoId}` : 'Todos los cursos'
        ].join(' | ');

        // ANCHOS
        worksheet.columns = [
          { key: 'numero', width: 8 },
          { key: 'estudiante', width: 32 },
          { key: 'codigo', width: 17 },
          { key: 'nivel', width: 16 },
          { key: 'grado', width: 19 },
          { key: 'curso', width: 26 },
          { key: 'competencia', width: 38 },
          { key: 'calificacion', width: 16 },
          { key: 'periodo', width: 22 },
          { key: 'fecha', width: 16 }
        ];

        // ENCABEZADO INSTITUCIONAL
        worksheet.mergeCells('A1:J1');

        const titulo = worksheet.getCell('A1');
        titulo.value = 'INSTITUCIÓN EDUCATIVA I.E.P. N.° 20973';
        titulo.font = {
          name: 'Arial',
          size: 16,
          bold: true,
          color: { argb: blanco }
        };
        titulo.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: azul }
        };
        titulo.alignment = {
          horizontal: 'center',
          vertical: 'middle'
        };
        worksheet.getRow(1).height = 34;

        worksheet.mergeCells('A2:J2');

        const subtitulo = worksheet.getCell('A2');
        subtitulo.value = 'REPORTE OFICIAL DE CALIFICACIONES';
        subtitulo.font = {
          name: 'Arial',
          size: 13,
          bold: true,
          color: { argb: azul }
        };
        subtitulo.alignment = { horizontal: 'center' };
        worksheet.getRow(2).height = 25;

        worksheet.mergeCells('A3:J3');
        worksheet.getCell('A3').value =
          `Fecha de emisión: ${new Date().toLocaleDateString('es-PE')}`;
        worksheet.getCell('A3').font = {
          name: 'Arial',
          size: 10,
          italic: true,
          color: { argb: texto }
        };
        worksheet.getCell('A3').alignment = { horizontal: 'center' };

        worksheet.mergeCells('A4:J4');
        worksheet.getCell('A4').value = `Filtros aplicados: ${filtros}`;
        worksheet.getCell('A4').font = {
          name: 'Arial',
          size: 9,
          color: { argb: texto }
        };
        worksheet.getCell('A4').alignment = { wrapText: true };
        worksheet.getRow(4).height = 25;

        // RESUMEN
        const resumen = [
          ['ESTUDIANTES', estudiantes],
          ['CURSOS', cursos],
          ['CALIFICACIONES', datos.length],
          ['PROMEDIO GENERAL', Number(promedio.toFixed(2))]
        ];

        const rangosResumen = [
          'A6:B6',
          'C6:D6',
          'E6:F6',
          'G6:J6'
        ];

        resumen.forEach((item, index) => {
          const celda = worksheet.getCell(6, index * 2 + 1);
          celda.value = `${item[0]}: ${item[1]}`;
          celda.font = {
            name: 'Arial',
            size: 10,
            bold: true,
            color: { argb: azul }
          };
          celda.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: azulClaro }
          };
          celda.alignment = { horizontal: 'center' };
          celda.border = {
            bottom: { style: 'thin', color: { argb: azul } }
          };
        });

        rangosResumen.forEach(rango => worksheet.mergeCells(rango));

        // ENCABEZADOS DE TABLA
        const encabezados = [
          'N.°',
          'Estudiante',
          'Código',
          'Nivel',
          'Grado / Sección',
          'Curso',
          'Competencia',
          'Calificación',
          'Periodo',
          'Fecha'
        ];

        const filaCabecera = worksheet.getRow(8);
        filaCabecera.values = encabezados;
        filaCabecera.height = 25;

        filaCabecera.eachCell(cell => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: azul }
          };
          cell.font = {
            name: 'Arial',
            size: 10,
            bold: true,
            color: { argb: blanco }
          };
          cell.alignment = {
            horizontal: 'center',
            vertical: 'middle',
            wrapText: true
          };
          cell.border = {
            bottom: { style: 'medium', color: { argb: blanco } }
          };
        });

        // DATOS
        datos.forEach((nota, index) => {
          const fila = worksheet.addRow([
            index + 1,
            nota.estudianteNombre || '—',
            nota.estudianteCodigo || '—',
            nota.nivelEducativo || '—',
            `${nota.gradoId ? 'Grado ' + nota.gradoId : '—'}${nota.seccionId ? ' / Sec. ' + nota.seccionId : ''}`,
            nota.cursoNombre || '—',
            nota.competenciaNombre || '—',
            nota.calificacion || '—',
            nota.periodoNombre || '—',
            nota.fechaRegistro || '—'
          ]);

          fila.height = 23;

          fila.eachCell(cell => {
            cell.font = {
              name: 'Arial',
              size: 9,
              color: { argb: texto }
            };

            cell.alignment = {
              vertical: 'middle',
              wrapText: true
            };

            cell.border = {
              bottom: {
                style: 'hair',
                color: { argb: 'FFE2E8F0' }
              }
            };

            if (index % 2 === 0) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: gris }
              };
            }
          });

          const notaCell = fila.getCell(8);
          const valorNota = Number(notaCell.value);

          notaCell.font = {
            name: 'Arial',
            size: 10,
            bold: true,
            color: {
              argb: Number.isFinite(valorNota) && valorNota < 11
                ? 'FFDC2626'
                : 'FF1E40AF'
            }
          };

          notaCell.alignment = {
            horizontal: 'center',
            vertical: 'middle'
          };
        });

        // FILTROS Y CONFIGURACIÓN DE IMPRESIÓN
        worksheet.autoFilter = {
          from: 'A8',
          to: `J${8 + datos.length}`
        };

        worksheet.views = [
          { state: 'frozen', ySplit: 8 }
        ];

        worksheet.pageSetup.printArea = `A1:J${8 + datos.length}`;
        worksheet.pageSetup.printTitlesRow = '8:8';

        worksheet.headerFooter.oddFooter =
          '&LGestión Académica IEP 20973&CReporte de Calificaciones&R&P de &N';

        // DESCARGAR
        const buffer = await workbook.xlsx.writeBuffer();

        const blob = new Blob([buffer as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download =
          `reporte-calificaciones-${new Date().toISOString().slice(0, 10)}.xlsx`;

        link.click();

        URL.revokeObjectURL(url);

        this.notif.success('Reporte Excel generado correctamente');
      })
      .catch((error: unknown) => {
        console.error('Error al generar Excel:', error);
        this.notif.error('No se pudo generar el Excel');
      })
      .finally(() => this.generando.set(false));
  }

  // ==========================================
  // ESTILOS DE CALIFICACIONES
  // ==========================================

  calStyle(cal: string): string {
    if (!cal) {
      return 'background:#e2e8f0;color:#4a5568';
    }

    if (cal === 'AD') {
      return 'background:#dcfce7;color:#166534';
    }

    if (cal === 'A') {
      return 'background:#dbeafe;color:#1e40af';
    }

    if (cal === 'B') {
      return 'background:#fef9c3;color:#854d0e';
    }

    if (cal === 'C') {
      return 'background:#fee2e2;color:#991b1b';
    }

    const numero = parseFloat(cal);

    if (!isNaN(numero)) {
      if (numero >= 17) {
        return 'background:#dcfce7;color:#166534';
      }

      if (numero >= 14) {
        return 'background:#dbeafe;color:#1e40af';
      }

      if (numero >= 11) {
        return 'background:#fef9c3;color:#854d0e';
      }

      return 'background:#fee2e2;color:#991b1b';
    }

    return 'background:#e2e8f0;color:#4a5568';
  }

  irPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas()) {
      this.paginaActual.set(pagina);
    }
  }
}
