
import {
  Component,
  inject,
  signal,
  computed,
  OnInit,
  OnDestroy
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';

import { Subscription, switchMap, of } from 'rxjs';

import {
  EstudiantesService,
  ImportacionResultado
} from '../services/estudiantes.service';

import {
  Estudiante,
  EstudianteForm
} from '../interfaces/estudiante.interface';

import { GradosService } from '../../grados/services/grados.service';

import {
  Grado,
  Seccion
} from '../../grados/interfaces/grado.interface';

import { NotificationService } from '../../../core/services/notification.service';

import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';

import {
  NivelEducativo,
  TipoDocumento
} from '../../../shared/interfaces';

import {
  documentoValidator,
  placeholderDocumento,
  soloLetrasValidator,
  telefonoValidator,
  fechaNacimientoValidator,
  codigoValidator
} from '../../../shared/validators/documento.validator';

type EstadoCargaEstudiantes =
  | { tipo: 'inactivo' }
  | { tipo: 'cargando' }
  | { tipo: 'ok' }
  | { tipo: 'error'; mensaje: string };

@Component({
  selector: 'app-estudiantes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ConfirmDialogComponent
  ],
  templateUrl: './estudiantes.component.html'
})
export class EstudiantesComponent implements OnInit, OnDestroy {

  private svc = inject(EstudiantesService);
  private gradosSvc = inject(GradosService);
  private notif = inject(NotificationService);
  private fb = inject(FormBuilder);

  private subscriptions = new Subscription();

  readonly fechaActual = this.obtenerFechaLocal();

  estadoCarga = signal<EstadoCargaEstudiantes>({ tipo: 'inactivo' });

  cargando = computed(() => this.estadoCarga().tipo === 'cargando');

  guardando = signal(false);
  cargandoSecciones = signal(false);
  modalVisible = signal(false);
  confirmVisible = signal(false);
  verEliminados = signal(false);
  modalImportarVisible = signal(false);
  importando = signal(false);

  resultadoImportacion = signal<ImportacionResultado | null>(null);

  archivoImportar: File | null = null;

  editando = false;

  seleccionado = signal<Estudiante | null>(null);

  tabActiva = signal<'personal' | 'academico' | 'apoderado'>('personal');

  paginaActual = signal(1);
  pageSize = 10;

  filtro: {
    busqueda: string;
    nivel: NivelEducativo | '';
    estado: string;
  } = {
    busqueda: '',
    nivel: '',
    estado: ''
  };

  datos = signal<Estudiante[]>([]);
  grados = signal<Grado[]>([]);
  secciones = signal<Seccion[]>([]);

  nivelSeleccionado = signal<string>('');
  gradoSeleccionado = signal<number | null>(null);

  form = this.fb.group({
    codigoEstudiante: this.fb.control<string>('', {
      nonNullable: true,
      validators: [codigoValidator()]
    }),

    tipoDocumento: this.fb.control<TipoDocumento>('DNI', {
      nonNullable: true,
      validators: [Validators.required]
    }),

    numeroDocumento: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        documentoValidator('tipoDocumento')
      ]
    }),

    nombres: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(2),
        soloLetrasValidator()
      ]
    }),

    apellidos: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(2),
        soloLetrasValidator()
      ]
    }),

    fechaNacimiento: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        fechaNacimientoValidator()
      ]
    }),

    genero: this.fb.control<'M' | 'F'>('M', {
      nonNullable: true,
      validators: [Validators.required]
    }),

    tipoDocumentoApoderado: this.fb.control<TipoDocumento>('DNI', {
      nonNullable: true,
      validators: [Validators.required]
    }),

    numeroDocumentoApoderado: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        documentoValidator('tipoDocumentoApoderado')
      ]
    }),

    nombresApoderado: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(2),
        soloLetrasValidator()
      ]
    }),

    apellidosApoderado: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(2),
        soloLetrasValidator()
      ]
    }),

    emailApoderado: this.fb.control<string>('', {
      nonNullable: true,
      validators: [Validators.email]
    }),

    telefonoApoderado: this.fb.control<string>('', {
      nonNullable: true,
      validators: [
        Validators.required,
        telefonoValidator()
      ]
    }),

    relacionApoderado: this.fb.control<string>('Padre', {
      nonNullable: true,
      validators: [Validators.required]
    }),

    nivelEducativo: this.fb.control<NivelEducativo | ''>('', {
      nonNullable: true
    }),

    gradoId: this.fb.control<number | null>(null),

    seccionId: this.fb.control<number | null>(null)
  });

  placeholderDoc = computed(() =>
    placeholderDocumento(
      this.form.get('tipoDocumento')?.value ?? 'DNI'
    )
  );

  gradosFiltrados = computed(() => {
    const nivel = this.nivelSeleccionado().trim().toUpperCase();

    return this.grados().filter(g => {
      const activo = String(g.estado ?? '')
        .trim()
        .toUpperCase() === 'ACTIVO';

      const nivelGrado = String(g.nivel ?? '')
        .trim()
        .toUpperCase();

      return activo && (!nivel || nivelGrado === nivel);
    });
  });

  seccionesFiltradas = computed(() => {
    const gradoId = this.gradoSeleccionado();

    if (gradoId === null) {
      return [];
    }

    return this.secciones().filter(s => {
      const mismaId = String(s.gradoId) === String(gradoId);

      const estado = String(s.estado ?? 'ACTIVO')
        .trim()
        .toUpperCase();

      return mismaId && estado === 'ACTIVO';
    });
  });

  datosFiltrados = computed(() => {
    let lista = this.verEliminados()
      ? this.datos().filter(e => e.estado === 'ELIMINADO')
      : this.datos().filter(e => e.estado !== 'ELIMINADO');

    const busqueda = this.filtro.busqueda.trim().toLowerCase();

    if (busqueda) {
      lista = lista.filter(e =>
        String(e.nombres ?? '').toLowerCase().includes(busqueda) ||
        String(e.apellidos ?? '').toLowerCase().includes(busqueda) ||
        String(e.numeroDocumento ?? '').toLowerCase().includes(busqueda) ||
        String(e.codigo ?? '').toLowerCase().includes(busqueda)
      );
    }

    if (this.filtro.nivel) {
      lista = lista.filter(
        e => e.nivelEducativo === this.filtro.nivel
      );
    }

    if (!this.verEliminados() && this.filtro.estado) {
      lista = lista.filter(
        e => e.estado === this.filtro.estado
      );
    }

    return lista;
  });

  totalPaginas = computed(() =>
    Math.max(
      1,
      Math.ceil(this.datosFiltrados().length / this.pageSize)
    )
  );

  paginas = computed(() =>
    Array.from(
      { length: this.totalPaginas() },
      (_, i) => i + 1
    )
  );

  datosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.pageSize;

    return this.datosFiltrados().slice(
      inicio,
      inicio + this.pageSize
    );
  });

  get tipoDocumento(): string {
    return this.form.get('tipoDocumento')?.value ?? 'DNI';
  }

  get tipoDocumentoApoderado(): string {
    return this.form.get('tipoDocumentoApoderado')?.value ?? 'DNI';
  }

  private obtenerFechaLocal(): string {
    const ahora = new Date();

    const anio = ahora.getFullYear();
    const mes = String(ahora.getMonth() + 1).padStart(2, '0');
    const dia = String(ahora.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  private siguienteCodigoEstudiante(): string {
    const lista = this.datos();
    let maxNum = 0;

    for (const e of lista) {
      const codigo = e.codigo ?? '';
      const match = codigo.match(/(\d+)$/);

      if (match) {
        const num = parseInt(match[1], 10);

        if (num > maxNum) {
          maxNum = num;
        }
      }
    }

    return `EST-${String(maxNum + 1).padStart(3, '0')}`;
  }

  ngOnInit(): void {
    this.cargar();
    this.cargarGradosYSecciones();

    const nivelControl = this.form.get('nivelEducativo');
    const gradoControl = this.form.get('gradoId');

    if (nivelControl) {
      this.subscriptions.add(
        nivelControl.valueChanges.subscribe((nivel: NivelEducativo | '') => {
          this.nivelSeleccionado.set(nivel ?? '');

          this.form.patchValue(
            {
              gradoId: null,
              seccionId: null
            },
            { emitEvent: false }
          );

          this.gradoSeleccionado.set(null);
        })
      );
    }

    if (gradoControl) {
      this.subscriptions.add(
        gradoControl.valueChanges.pipe(
          switchMap((valor: number | null) => {
            const id = valor == null ? null : Number(valor);

            const gradoId =
              id !== null && Number.isFinite(id) ? id : null;

            this.gradoSeleccionado.set(gradoId);

            this.form.patchValue(
              { seccionId: null },
              { emitEvent: false }
            );

            if (gradoId === null) {
              this.cargandoSecciones.set(false);
              this.form.get('seccionId')?.enable();
              return of({ gradoId: null, datos: [] as Seccion[] });
            }

            this.cargandoSecciones.set(true);
            this.form.get('seccionId')?.disable();

            return this.gradosSvc.listarSecciones(gradoId).pipe(
              switchMap((datos: Seccion[]) =>
                of({ gradoId, datos })
              )
            );
          })
        ).subscribe({
          next: (respuesta: { gradoId: number | null; datos: Seccion[] }) => {
            if (respuesta.gradoId !== null) {
              this.secciones.update(actuales => {
                const sinEsteGrado = actuales.filter(
                  s => String(s.gradoId) !== String(respuesta.gradoId)
                );

                return [...sinEsteGrado, ...respuesta.datos];
              });
            }

            this.cargandoSecciones.set(false);
            this.form.get('seccionId')?.enable();
          },
          error: (error: unknown) => {
            console.error('Error al cargar secciones:', error);
            this.cargandoSecciones.set(false);
            this.form.get('seccionId')?.enable();
          }
        })
      );
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  cargarGradosYSecciones(): void {
    this.gradosSvc.listarGrados().subscribe({
      next: (datos: Grado[]) => {
        this.grados.set(datos ?? []);
      },
      error: (error: unknown) => {
        console.error('Error al cargar grados:', error);
        this.notif.error('No se pudieron cargar los grados.');
      }
    });

    this.gradosSvc.listarSecciones().subscribe({
      next: (datos: Seccion[]) => {
        this.secciones.set(datos ?? []);
      },
      error: (error: unknown) => {
        console.error('Error al cargar secciones:', error);
        this.notif.error('No se pudieron cargar las secciones.');
      }
    });
  }

  cargar(): void {
    this.estadoCarga.set({ tipo: 'cargando' });

    const eliminadosLocales = new Set<number>(
      this.datos()
        .filter(e => e.estado === 'ELIMINADO')
        .map(e => e.id)
    );

    const peticion = this.verEliminados()
      ? this.svc.listarEliminados()
      : this.svc.listar();

    peticion.subscribe({
      next: (datos: Estudiante[]) => {
        const lista: Estudiante[] = (datos ?? []).map(
          (e: Estudiante) =>
            eliminadosLocales.has(e.id)
              ? { ...e, estado: 'ELIMINADO' as const }
              : e
        );

        this.datos.set(lista);
        this.estadoCarga.set({ tipo: 'ok' });
        this.ajustarPagina();
      },

      error: (error: unknown) => {
        console.error('Error al cargar estudiantes:', error);

        this.estadoCarga.set({
          tipo: 'error',
          mensaje: 'No se pudieron cargar los estudiantes.'
        });

        this.notif.error('No se pudieron cargar los estudiantes.');
      }
    });
  }

  aplicarFiltros(): void {
    this.paginaActual.set(1);
    this.ajustarPagina();
  }

  limpiarFiltros(): void {
    this.filtro = {
      busqueda: '',
      nivel: '',
      estado: ''
    };

    this.paginaActual.set(1);
    this.cargar();
  }

  private ajustarPagina(): void {
    if (this.paginaActual() > this.totalPaginas()) {
      this.paginaActual.set(this.totalPaginas());
    }
  }

  onTipoDocChange(): void {
    this.form.get('numeroDocumento')?.updateValueAndValidity();
    this.form.get('numeroDocumento')?.markAsUntouched();
  }

  onTipoDocApoderadoChange(): void {
    this.form.get('numeroDocumentoApoderado')?.updateValueAndValidity();
    this.form.get('numeroDocumentoApoderado')?.markAsUntouched();
  }

  abrirModal(e?: Estudiante): void {
    this.editando = !!e;
    this.seleccionado.set(e ?? null);
    this.tabActiva.set('personal');

    if (e) {
      const seccionIdOriginal =
        e.seccionId == null ? null : Number(e.seccionId);

      this.form.reset({
        codigoEstudiante: e.codigo ?? '',
        tipoDocumento: e.tipoDocumento,
        numeroDocumento: e.numeroDocumento,
        nombres: e.nombres,
        apellidos: e.apellidos,
        fechaNacimiento: e.fechaNacimiento,
        genero: e.genero,
        tipoDocumentoApoderado: e.tipoDocumentoApoderado ?? 'DNI',
        numeroDocumentoApoderado: e.numeroDocumentoApoderado ?? '',
        nombresApoderado: (e.nombreApoderado ?? '')
          .trim().split(/\s+/).slice(0, -1).join(' ') ||
          e.nombreApoderado || '',
        apellidosApoderado: (e.nombreApoderado ?? '')
          .trim().split(/\s+/).slice(-1).join(''),
        emailApoderado: e.emailApoderado ?? '',
        telefonoApoderado: e.telefonoApoderado,
        relacionApoderado: e.relacionApoderado,
        nivelEducativo: e.nivelEducativo ?? '',
        gradoId: e.gradoId == null ? null : Number(e.gradoId),
        seccionId: null
      });

      this.nivelSeleccionado.set(e.nivelEducativo ?? '');

      const gradoId = e.gradoId == null ? null : Number(e.gradoId);
      this.gradoSeleccionado.set(gradoId);

      if (gradoId !== null) {
        this.cargandoSecciones.set(true);
        this.form.get('seccionId')?.disable();

        this.gradosSvc.listarSecciones(gradoId).subscribe({
          next: (datos: Seccion[]) => {
            this.secciones.update(actuales => {
              const sinEsteGrado = actuales.filter(
                s => String(s.gradoId) !== String(gradoId)
              );

              return [...sinEsteGrado, ...(datos ?? [])];
            });

            this.cargandoSecciones.set(false);
            this.form.get('seccionId')?.enable();

            this.form.patchValue(
              { seccionId: seccionIdOriginal },
              { emitEvent: false }
            );
          },

          error: (error: unknown) => {
            console.error('Error al cargar secciones:', error);
            this.cargandoSecciones.set(false);
            this.form.get('seccionId')?.enable();

            this.form.patchValue(
              { seccionId: seccionIdOriginal },
              { emitEvent: false }
            );
          }
        });
      } else {
        this.form.patchValue(
          { seccionId: seccionIdOriginal },
          { emitEvent: false }
        );
      }

    } else {
      this.form.get('seccionId')?.enable();

      this.form.reset({
        codigoEstudiante: this.siguienteCodigoEstudiante(),
        tipoDocumento: 'DNI',
        numeroDocumento: '',
        nombres: '',
        apellidos: '',
        fechaNacimiento: '',
        genero: 'M',
        tipoDocumentoApoderado: 'DNI',
        numeroDocumentoApoderado: '',
        nombresApoderado: '',
        apellidosApoderado: '',
        emailApoderado: '',
        telefonoApoderado: '',
        relacionApoderado: 'Padre',
        nivelEducativo: '',
        gradoId: null,
        seccionId: null
      });

      this.nivelSeleccionado.set('');
      this.gradoSeleccionado.set(null);
    }

    if (this.grados().length === 0 || this.secciones().length === 0) {
      this.cargarGradosYSecciones();
    }

    this.modalVisible.set(true);
  }

  cerrarModal(): void {
    if (this.guardando()) {
      return;
    }

    this.modalVisible.set(false);
  }

  guardar(): void {
    if (this.guardando()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      const controles = [
        'numeroDocumento',
        'nombres',
        'apellidos',
        'fechaNacimiento',
        'numeroDocumentoApoderado',
        'nombresApoderado',
        'apellidosApoderado',
        'telefonoApoderado'
      ];

      const primerInvalido = controles.find(
        nombre => this.form.get(nombre)?.invalid
      );

      if (primerInvalido) {
        const perteneceApoderado = [
          'numeroDocumentoApoderado',
          'nombresApoderado',
          'apellidosApoderado',
          'telefonoApoderado',
          'emailApoderado'
        ].includes(primerInvalido);

        this.tabActiva.set(
          perteneceApoderado ? 'apoderado' : 'personal'
        );
      }

      this.notif.error(
        'Revisa los campos obligatorios antes de guardar.'
      );

      return;
    }

    this.guardando.set(true);

    const v = this.form.getRawValue();

    const gradoId =
      v.gradoId === null ? null : Number(v.gradoId);

    const seccionId =
      v.seccionId === null ? null : Number(v.seccionId);

    const d: EstudianteForm = {
      codigoEstudiante: v.codigoEstudiante || undefined,
      tipoDocumento: v.tipoDocumento,
      numeroDocumento: v.numeroDocumento.trim(),
      nombres: v.nombres.trim(),
      apellidos: v.apellidos.trim(),
      fechaNacimiento: v.fechaNacimiento,
      genero: v.genero,
      tipoDocumentoApoderado: v.tipoDocumentoApoderado,
      numeroDocumentoApoderado: v.numeroDocumentoApoderado.trim(),
      nombresApoderado: v.nombresApoderado.trim(),
      apellidosApoderado: v.apellidosApoderado.trim(),
      emailApoderado: v.emailApoderado.trim() || undefined,
      telefonoApoderado: v.telefonoApoderado.trim(),
      relacionApoderado: v.relacionApoderado,
      nivelEducativo: v.nivelEducativo || undefined,
      gradoId,
      seccionId
    };

    const estudianteActual = this.seleccionado();

    const operacion = this.editando && estudianteActual
      ? this.svc.editar(estudianteActual.id, d)
      : this.svc.crear(d);

    operacion.subscribe({
      next: () => {
        this.notif.success(
          this.editando
            ? 'Estudiante actualizado correctamente.'
            : 'Estudiante registrado correctamente.'
        );

        this.guardando.set(false);
        this.modalVisible.set(false);
        this.cargar();
      },

      error: (err: unknown) => {
        const msg = err instanceof Error
          ? err.message
          : 'No se pudo guardar el estudiante.';

        console.error('Error al guardar estudiante:', err);
        this.notif.error(msg);
        this.guardando.set(false);
      }
    });
  }

  confirmarEliminar(e: Estudiante): void {
    this.seleccionado.set(e);
    this.confirmVisible.set(true);
  }

  eliminar(): void {
    const estudiante = this.seleccionado();

    if (!estudiante) {
      return;
    }

    this.svc.eliminar(estudiante.id).subscribe({
      next: (respuesta: unknown) => {
        this.notif.success('Estudiante eliminado correctamente.');
        this.confirmVisible.set(false);

        if (
          respuesta &&
          typeof respuesta === 'object' &&
          'estado' in respuesta &&
          respuesta.estado === 'ELIMINADO'
        ) {
          this.datos.update(list =>
            list.map(e =>
              e.id === estudiante.id
                ? { ...e, estado: 'ELIMINADO' as const }
                : e
            )
          );

          return;
        }

        this.datos.update(list =>
          list.map(e =>
            e.id === estudiante.id
              ? { ...e, estado: 'ELIMINADO' as const }
              : e
          )
        );

        this.cargar();
      },

      error: (err: unknown) => {
        console.error('Error al eliminar estudiante:', err);

        this.notif.error(
          err instanceof Error
            ? err.message
            : 'No se pudo eliminar el estudiante.'
        );

        this.confirmVisible.set(false);
      }
    });
  }

  restaurar(e: Estudiante): void {
    this.svc.restaurar(e.id).subscribe({
      next: () => {
        this.notif.success('Estudiante restaurado correctamente.');
        this.cargar();
      },

      error: (err: unknown) => {
        console.error('Error al restaurar estudiante:', err);

        this.notif.error(
          err instanceof Error
            ? err.message
            : 'No se pudo restaurar el estudiante.'
        );
      }
    });
  }

  irPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas()) {
      this.paginaActual.set(pagina);
    }
  }

  toggleEliminados(): void {
    this.verEliminados.update(valor => !valor);

    this.paginaActual.set(1);
    this.filtro.estado = '';
    this.filtro.busqueda = '';
    this.filtro.nivel = '';

    this.cargar();
  }

  exportarExcel(): void {
    this.svc.exportarExcel();
  }

  exportarPdf(): void {
    this.svc.exportarPdf();
  }

  abrirModalImportar(): void {
    this.archivoImportar = null;
    this.resultadoImportacion.set(null);
    this.modalImportarVisible.set(true);
  }

  cerrarModalImportar(): void {
    if (this.importando()) {
      return;
    }

    this.modalImportarVisible.set(false);

    if (this.resultadoImportacion()?.importados) {
      this.cargar();
    }
  }

  onArchivoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.archivoImportar = input.files?.[0] ?? null;
    this.resultadoImportacion.set(null);
  }

  ejecutarImportacion(): void {
    if (!this.archivoImportar || this.importando()) {
      return;
    }

    this.importando.set(true);

    this.svc.importar(this.archivoImportar).subscribe({
      next: (resultado: ImportacionResultado) => {
        this.resultadoImportacion.set(resultado);
        this.importando.set(false);

        this.notif.success(
          'Importacion completada: ' +
          resultado.importados +
          ' registros importados.'
        );
      },

      error: (err: unknown) => {
        this.importando.set(false);

        const msg = err instanceof Error
          ? err.message
          : 'Error al importar el archivo.';

        this.notif.error(msg);
      }
    });
  }
}
