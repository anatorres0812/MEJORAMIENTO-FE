
import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';
import { Usuario } from '../../../../core/models';

type UserRole =
  | 'STUDENT'
  | 'TEACHER'
  | 'ADMINISTRATOR'
  | null;

interface StudentDemo {
  dni: string;
  nombre: string;
  nivel: string;
}

interface TeacherDemo {
  correo: string;
  dni: string;
  nombre: string;
  nivel: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  selectedRole = signal<UserRole>(null);

  dni = signal('');
  email = signal('');
  password = signal('');

  showPassword = signal(false);

  dniTouched = signal(false);
  emailTouched = signal(false);
  passwordTouched = signal(false);

  errorMessage = signal('');
  successMessage = signal('');

  // =====================================
  // CUENTAS DE PRUEBA: ESTUDIANTES
  // =====================================

  private readonly students: StudentDemo[] = [
    {
      dni: '56789012',
      nombre: 'Mateo',
      nivel: 'Inicial'
    },
    {
      dni: '45678901',
      nombre: 'Sofía',
      nivel: 'Primaria'
    },
    {
      dni: '12345678',
      nombre: 'Juan',
      nivel: 'Secundaria'
    }
  ];

  // =====================================
  // CUENTAS DE PRUEBA: DOCENTES
  // =====================================

  private readonly teachers: TeacherDemo[] = [
    {
      correo: 'rosa.medina@colegio.edu.pe',
      dni: '56789012',
      nombre: 'Rosa Medina',
      nivel: 'Inicial'
    },
    {
      correo: 'maria.lopez@colegio.edu.pe',
      dni: '23456789',
      nombre: 'María López',
      nivel: 'Primaria'
    },
    {
      correo: 'carlos.perez@colegio.edu.pe',
      dni: '12345678',
      nombre: 'Carlos Pérez',
      nivel: 'Secundaria'
    }
  ];

  // =====================================
  // CUENTA DE PRUEBA: ADMINISTRADOR
  // =====================================

  private readonly administrator = {
    correo: 'admin@colegio.edu.pe',
    password: '12345678'
  };

  // =====================================
  // SELECCIÓN DE PERFIL
  // =====================================

  selectRole(role: UserRole): void {
    this.selectedRole.set(role);
    this.clearForm();
  }

  goBack(): void {
    this.selectedRole.set(null);
    this.clearForm();
  }

  clearForm(): void {
    this.dni.set('');
    this.email.set('');
    this.password.set('');

    this.showPassword.set(false);

    this.dniTouched.set(false);
    this.emailTouched.set(false);
    this.passwordTouched.set(false);

    this.errorMessage.set('');
    this.successMessage.set('');
  }

  // =====================================
  // CONTROL DE CAMPOS
  // =====================================

  onDniInput(value: string): void {
    const dniLimpio = value
      .replace(/\D/g, '')
      .slice(0, 8);

    this.dni.set(dniLimpio);
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  onEmailInput(value: string): void {
    this.email.set(value.trim().toLowerCase());

    this.errorMessage.set('');
    this.successMessage.set('');
  }

  onPasswordInput(value: string): void {
    this.password.set(value);

    this.errorMessage.set('');
    this.successMessage.set('');
  }

  togglePassword(): void {
    this.showPassword.update(value => !value);
  }

  // =====================================
  // VALIDACIONES
  // =====================================

  isValidDni(): boolean {
    return /^\d{8}$/.test(this.dni());
  }

  isValidEmail(): boolean {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(edu\.pe|com)$/i
      .test(this.email());
  }

  get dniError(): string {
    if (!this.dniTouched() || this.dni().length === 0) {
      return '';
    }

    if (!this.isValidDni()) {
      return 'El DNI debe contener exactamente 8 números.';
    }

    return '';
  }

  get emailError(): string {
    if (!this.emailTouched() || !this.email()) {
      return '';
    }

    if (!this.isValidEmail()) {
      return 'Ingresa un correo válido.';
    }

    return '';
  }

  get passwordError(): string {
    if (!this.passwordTouched() || !this.password()) {
      return '';
    }

    if (this.selectedRole() === 'TEACHER') {
      if (!/^\d{8}$/.test(this.password())) {
        return 'La contraseña del docente debe ser su DNI de 8 dígitos.';
      }
    }

    if (this.selectedRole() === 'ADMINISTRATOR') {
      if (this.password().length < 8) {
        return 'La contraseña debe tener mínimo 8 caracteres.';
      }
    }

    return '';
  }

  // =====================================
  // GUARDAR SESIÓN Y ENTRAR AL PANEL
  // =====================================

  private entrarAlPanel(usuario: Usuario): void {
    this.authService.iniciarSesionDemo(usuario);

    this.router.navigate(['/dashboard']);
  }

  // =====================================
  // INICIAR SESIÓN
  // =====================================

  submitLogin(): void {

    this.errorMessage.set('');
    this.successMessage.set('');

    this.dniTouched.set(true);
    this.emailTouched.set(true);
    this.passwordTouched.set(true);

    const role = this.selectedRole();

    // =================================
    // ESTUDIANTE
    // =================================

    if (role === 'STUDENT') {

      if (!this.isValidDni()) {
        this.errorMessage.set(
          'Ingresa un DNI válido de 8 dígitos.'
        );
        return;
      }

      const student = this.students.find(
        item => item.dni === this.dni()
      );

      if (!student) {
        this.errorMessage.set(
          'El DNI ingresado no pertenece a los estudiantes registrados.'
        );
        return;
      }

      const usuario: Usuario = {
        id: this.students.indexOf(student) + 1,
        username: student.dni,
        nombre: student.nombre,
        apellido: '',
        correo: '',
        rol: 'ESTUDIANTE',
        activo: true,
        referenciaId: student.dni,
        nombreCompleto: student.nombre
      };

      this.entrarAlPanel(usuario);

      return;
    }

    // =================================
    // DOCENTE
    // =================================

    if (role === 'TEACHER') {

      if (!this.isValidEmail()) {
        this.errorMessage.set(
          'Ingresa un correo electrónico válido.'
        );
        return;
      }

      if (!/^\d{8}$/.test(this.password())) {
        this.errorMessage.set(
          'Ingresa tu DNI de 8 dígitos como contraseña.'
        );
        return;
      }

      const teacher = this.teachers.find(
        item =>
          item.correo === this.email() &&
          item.dni === this.password()
      );

      if (!teacher) {
        this.errorMessage.set(
          'El correo o DNI ingresado no es correcto.'
        );
        return;
      }

      const usuario: Usuario = {
        id: this.teachers.indexOf(teacher) + 4,
        username: teacher.correo,
        nombre: teacher.nombre,
        apellido: '',
        correo: teacher.correo,
        rol: 'PROFESOR',
        activo: true,
        referenciaId: teacher.dni,
        nombreCompleto: teacher.nombre
      };

      this.entrarAlPanel(usuario);

      return;
    }

    // =================================
    // ADMINISTRADOR
    // =================================

    if (role === 'ADMINISTRATOR') {

      if (!this.isValidEmail()) {
        this.errorMessage.set(
          'Ingresa el correo del administrador.'
        );
        return;
      }

      if (this.password().length < 8) {
        this.errorMessage.set(
          'La contraseña debe tener mínimo 8 caracteres.'
        );
        return;
      }

      const validAdministrator =
        this.email() === this.administrator.correo &&
        this.password() === this.administrator.password;

      if (!validAdministrator) {
        this.errorMessage.set(
          'El correo o contraseña del administrador son incorrectos.'
        );
        return;
      }

      const usuario: Usuario = {
        id: 7,
        username: 'admin',
        nombre: 'Administrador',
        apellido: '',
        correo: this.administrator.correo,
        rol: 'ADMINISTRADOR',
        activo: true,
        nombreCompleto: 'Administrador'
      };

      this.entrarAlPanel(usuario);

      return;
    }

    this.errorMessage.set(
      'Selecciona un perfil para continuar.'
    );
  }
}
