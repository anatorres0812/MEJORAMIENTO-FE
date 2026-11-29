import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Reglas de validación por tipo de documento
 */
export const DOCUMENTO_REGLAS: Record<string, { largo: number; solo_numeros: boolean; label: string; ejemplo: string }> = {
  DNI:       { largo: 8,  solo_numeros: true,  label: 'DNI',                  ejemplo: '72345678' },
  PASAPORTE: { largo: 12, solo_numeros: false, label: 'Pasaporte',             ejemplo: 'AB1234567' },
  CE:        { largo: 20, solo_numeros: true,  label: 'Carnet de Extranjería', ejemplo: '00012345678901234567' },
  OTRO:      { largo: 15, solo_numeros: false, label: 'Documento',             ejemplo: 'DOC-001' },
};

/** Validador que verifica el número según el tipo de documento seleccionado */
export function documentoValidator(tipoControlName: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const parent = control.parent;
    if (!parent) return null;
    const tipo = parent.get(tipoControlName)?.value as string;
    const regla = DOCUMENTO_REGLAS[tipo];
    if (!regla) return null;

    const valor = control.value.toString().trim();

    if (tipo === 'DNI' && !/^\d{8}$/.test(valor)) {
      return { documento: `El DNI debe tener exactamente 8 dígitos numéricos` };
    }
    if (tipo === 'CE' && !/^\d{15,20}$/.test(valor)) {
      return { documento: `El Carnet de Extranjería debe tener entre 15 y 20 dígitos numéricos` };
    }
    if (tipo === 'PASAPORTE' && !/^[A-Za-z0-9]{6,12}$/.test(valor)) {
      return { documento: `El pasaporte debe tener entre 6 y 12 caracteres alfanuméricos` };
    }
    if (valor.length < 6) {
      return { documento: `El ${regla.label} debe tener al menos 6 caracteres` };
    }
    return null;
  };
}

/** Devuelve el placeholder según el tipo de documento */
export function placeholderDocumento(tipo: string): string {
  return DOCUMENTO_REGLAS[tipo]?.ejemplo ?? 'Número de documento';
}

/** Validador de correo electrónico */
export function emailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(control.value) ? null : { email: 'Correo electrónico inválido' };
  };
}

/** Validador de teléfono peruano — exactamente 9 dígitos comenzando con 9 */
export function telefonoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const cleaned = control.value.toString().replace(/\s/g, '');
    if (!/^9\d{8}$/.test(cleaned)) {
      return { telefono: 'El teléfono debe tener 9 dígitos y empezar con 9 (ej: 987654321)' };
    }
    return null;
  };
}

/** Validador de texto — solo letras, tildes y espacios */
export function soloLetrasValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    if (!/^[A-Za-zÁáÉéÍíÓóÚúÑñÜü\s'-]+$/.test(control.value)) {
      return { soloLetras: 'Solo se permiten letras y espacios' };
    }
    return null;
  };
}

/** Validador de fecha de nacimiento:
 *  - No puede ser una fecha futura
 *  - La persona no puede tener más de 100 años
 *  - Debe ser una fecha válida
 */
export function fechaNacimientoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const fecha = new Date(control.value);
    if (isNaN(fecha.getTime())) {
      return { fechaNacimiento: 'La fecha de nacimiento no es válida' };
    }
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (fecha > hoy) {
      return { fechaNacimiento: 'La fecha de nacimiento no puede ser una fecha futura' };
    }
    const hace100Anios = new Date();
    hace100Anios.setFullYear(hace100Anios.getFullYear() - 100);
    if (fecha < hace100Anios) {
      return { fechaNacimiento: 'La fecha de nacimiento no puede ser mayor a 100 años atrás' };
    }
    return null;
  };
}

/** Validador de código de estudiante/recurso:
 *  - Solo letras mayúsculas, números y guiones
 *  - Mínimo 3, máximo 20 caracteres
 */
export function codigoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const valor = control.value.toString().trim();
    if (!/^[A-Z0-9-]{3,20}$/.test(valor)) {
      return { codigo: 'El código solo puede contener letras mayúsculas, números y guiones (ej: EST-001)' };
    }
    return null;
  };
}
