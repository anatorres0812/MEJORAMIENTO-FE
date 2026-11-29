import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  inject,
  Input,
  signal,
  computed,
  effect
} from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { Rol } from '../../core/models';

/**
 * Directiva estructural reutilizable: renderiza el elemento anfitrión
 * únicamente si el usuario autenticado posee uno de los roles indicados.
 *
 * Vive en `shared/directives` y solo depende de `core` (AuthService),
 * respetando la regla de dependencias: shared -> core, nunca shared -> features.
 *
 * Uso:
 *   <button *appHasRole="'ADMINISTRADOR'">Solo admin</button>
 *   <button *appHasRole="['ADMINISTRADOR','PROFESOR']">Admin o docente</button>
 *
 * Es reactiva: si el rol del usuario en sesión cambia, la vista se
 * crea o se retira de forma automática.
 */
@Directive({
  selector: '[appHasRole]',
  standalone: true
})
export class HasRoleDirective {
  private readonly templateRef = inject(TemplateRef);
  private readonly vcr = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  private readonly rolesRequeridos = signal<Rol[]>([]);

  @Input()
  set appHasRole(valor: Rol | Rol[] | null | undefined) {
    this.rolesRequeridos.set(
      Array.isArray(valor) ? valor : valor ? [valor] : []
    );
  }

  private readonly permitido = computed(() => {
    const rol = this.auth.usuarioActual()?.rol ?? null;
    return rol ? this.rolesRequeridos().includes(rol) : false;
  });

  constructor() {
    effect(() => {
      if (this.permitido()) {
        if (this.vcr.length === 0) {
          this.vcr.createEmbeddedView(this.templateRef);
        }
      } else {
        this.vcr.clear();
      }
    });
  }
}
