
import { Component, HostListener, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

interface Contacto {
  nombre: string;
  correo: string;
  asunto: string;
  mensaje: string;
}

interface Servicio {
  numero: string;
  icono: string;
  categoria: string;
  titulo: string;
  descripcion: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css']
})
export class LandingComponent {

  // =========================================
  // ESTADOS
  // =========================================

  menuOpen = signal(false);

  enviando = signal(false);
  enviado = signal(false);
  errorEnvio = signal('');

  currentYear = new Date().getFullYear();

  contacto: Contacto = this.nuevoContacto();

  // =========================================
  // SERVICIOS DE LA PLATAFORMA
  // =========================================

  servicios: Servicio[] = [
    {
      numero: '01',
      icono: '◈',
      categoria: 'INFORMACIÓN',
      titulo: 'Gestión de estudiantes',
      descripcion:
        'Organización de la información de los estudiantes en la plataforma académica.'
    },
    {
      numero: '02',
      icono: '▤',
      categoria: 'SEGUIMIENTO',
      titulo: 'Control académico',
      descripcion:
        'Consulta y seguimiento de las calificaciones y del progreso académico.'
    },
    {
      numero: '03',
      icono: '◷',
      categoria: 'ORGANIZACIÓN',
      titulo: 'Asistencia',
      descripcion:
        'Registro y seguimiento de la asistencia de los estudiantes.'
    },
    {
      numero: '04',
      icono: '↗',
      categoria: 'RESULTADOS',
      titulo: 'Reportes académicos',
      descripcion:
        'Información organizada para facilitar las consultas y el seguimiento escolar.'
    }
  ];

  // =========================================
  // CONSTRUCTOR
  // =========================================

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {}

  // =========================================
  // MENÚ RESPONSIVE
  // =========================================

  toggleMenu(): void {
    this.menuOpen.update(value => !value);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  cerrarConEscape(): void {
    this.closeMenu();
  }

  // =========================================
  // DESPLAZAMIENTO ENTRE SECCIONES
  // =========================================

  scrollTo(id: string): void {

    this.closeMenu();

    const elemento = document.getElementById(id);

    if (!elemento) {
      console.warn(`No se encontró la sección: ${id}`);
      return;
    }

    elemento.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

  }

  // =========================================
  // INGRESAR A LA PLATAFORMA
  // =========================================

  irLogin(): void {

    this.closeMenu();

    this.router.navigate(['/login']);

  }

  // =========================================
  // ENVÍO DEL FORMULARIO DE CONTACTO
  // =========================================

  enviarContacto(): void {

    if (this.enviando()) {
      return;
    }

    this.errorEnvio.set('');
    this.enviado.set(false);

    const nombre = this.contacto.nombre.trim();
    const correo = this.contacto.correo.trim().toLowerCase();
    const asunto = this.contacto.asunto.trim();
    const mensaje = this.contacto.mensaje.trim();

    // VALIDACIÓN DEL NOMBRE

    const nombreValido =
      /^[A-ZÁÉÍÓÚÜÑ][A-Za-zÁÉÍÓÚáéíóúÑñÜü' -]*$/.test(nombre);

    // VALIDACIÓN DEL CORREO

    const correoValido =
      /^[a-z0-9._%+-]+@[a-z0-9.-]+\.(com|edu\.pe)$/.test(correo);

    if (!nombre) {
      this.errorEnvio.set(
        'El nombre completo es obligatorio.'
      );
      return;
    }

    if (!nombreValido) {
      this.errorEnvio.set(
        'El nombre debe comenzar con mayúscula y contener solamente letras, espacios, apóstrofes o guiones.'
      );
      return;
    }

    if (!correo) {
      this.errorEnvio.set(
        'El correo electrónico es obligatorio.'
      );
      return;
    }

    if (!correoValido) {
      this.errorEnvio.set(
        'Escribe un correo válido terminado en .com o .edu.pe. Ejemplo: ana@gmail.com.'
      );
      return;
    }

    if (!mensaje) {
      this.errorEnvio.set(
        'El mensaje es obligatorio.'
      );
      return;
    }

    if (nombre.length > 150) {
      this.errorEnvio.set(
        'El nombre no puede superar los 150 caracteres.'
      );
      return;
    }

    if (correo.length > 150) {
      this.errorEnvio.set(
        'El correo no puede superar los 150 caracteres.'
      );
      return;
    }

    if (asunto.length > 500) {
      this.errorEnvio.set(
        'El asunto no puede superar los 500 caracteres.'
      );
      return;
    }

    if (mensaje.length > 2000) {
      this.errorEnvio.set(
        'El mensaje no puede superar los 2000 caracteres.'
      );
      return;
    }

    // DATOS QUE SE ENVIARÁN AL BACKEND

    const datosContacto: Contacto = {
      nombre,
      correo,
      asunto,
      mensaje
    };

    this.enviando.set(true);

    // PETICIÓN HTTP

    this.http
      .post(
        `${environment.apiUrl}/contacto`,
        datosContacto
      )
      .subscribe({

        next: () => {

          this.enviado.set(true);
          this.contacto = this.nuevoContacto();
          this.enviando.set(false);

        },

        error: error => {

          console.error(
            'Error al enviar el contacto:',
            error
          );

          this.errorEnvio.set(
            'No se pudo enviar el mensaje. Verifica tu conexión e inténtalo nuevamente.'
          );

          this.enviando.set(false);

        }

      });

  }

  // =========================================
  // FORMULARIO VACÍO
  // =========================================

  private nuevoContacto(): Contacto {

    return {
      nombre: '',
      correo: '',
      asunto: '',
      mensaje: ''
    };

  }

}
