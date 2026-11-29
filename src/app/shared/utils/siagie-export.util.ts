
import ExcelJS from 'exceljs';

export interface SiagieStudent {
  id: string | number;
  dni: string;
  nombres: string;
  apellidos: string;
  codigoEstudiante?: string;
  idRegistroSiagie?: string;
  codigoSiagie?: string;
}

const SIAGIE_TEMPLATE_URL =
  '/assets/plantillas/plantilla-siagie.xlsx';

const SIAGIE_SHEET_NAME = '0010-';

const HEADER_ROW = 1;
const FIRST_DATA_ROW = 2;

const EXCEL_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Converts any value to text and trims unnecessary whitespace.
 */
function normalizeText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
}

/**
 * Normalizes headers for case-insensitive, accent-insensitive,
 * and whitespace-insensitive comparison.
 */
function normalizeHeader(value: unknown): string {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Returns the visible text of an ExcelJS cell.
 * Handles rich text, hyperlinks, and formulas.
 */
function getCellText(cell: ExcelJS.Cell): string {
  const value = cell.value;

  if (value === null || value === undefined) {
    return '';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText
        .map((fragment) => fragment.text)
        .join('')
        .trim();
    }

    if ('text' in value) {
      return normalizeText(value.text);
    }

    if ('result' in value) {
      return normalizeText(value.result);
    }

    return '';
  }

  return normalizeText(value);
}

/**
 * Finds a column by any of the accepted header names.
 * Returns -1 if no match is found.
 */
function findColumn(
  sheet: ExcelJS.Worksheet,
  headerNames: string[]
): number {
  const normalizedNames = headerNames.map(normalizeHeader);

  const headerRow = sheet.getRow(HEADER_ROW);

  for (
    let column = 1;
    column <= sheet.columnCount;
    column++
  ) {
    const text = normalizeHeader(
      getCellText(headerRow.getCell(column))
    );

    if (normalizedNames.includes(text)) {
      return column;
    }
  }

  return -1;
}

/**
 * Finds the row containing the LEYENDA section.
 * If absent, treats the row after the last row as the boundary.
 */
function findLegendRow(
  sheet: ExcelJS.Worksheet
): number {
  for (let rowNumber = 1; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);

    for (
      let column = 1;
      column <= sheet.columnCount;
      column++
    ) {
      const text = normalizeHeader(
        getCellText(row.getCell(column))
      );

      if (text.includes('leyenda')) {
        return rowNumber;
      }
    }
  }

  return sheet.rowCount + 1;
}

/**
 * Validates the student list before exporting.
 */
function validateStudents(
  students: SiagieStudent[]
): void {
  if (!Array.isArray(students) || students.length === 0) {
    throw new Error('No hay estudiantes para exportar.');
  }

  const registeredDnis = new Set<string>();

  for (const student of students) {
    if (!student) {
      throw new Error(
        'La lista contiene un registro de estudiante vacío.'
      );
    }

    const dni = normalizeText(student.dni);
    const nombres = normalizeText(student.nombres);
    const apellidos = normalizeText(student.apellidos);

    if (!dni) {
      throw new Error(
        `El estudiante ${student.id} no tiene DNI registrado.`
      );
    }

    if (!/^\d{8}$/.test(dni)) {
      throw new Error(
        `El DNI ${dni} debe contener exactamente 8 dígitos.`
      );
    }

    if (registeredDnis.has(dni)) {
      throw new Error(
        `El DNI ${dni} está duplicado en la lista.`
      );
    }

    registeredDnis.add(dni);

    if (!nombres || !apellidos) {
      throw new Error(
        `El estudiante con DNI ${dni} debe tener nombres y apellidos registrados.`
      );
    }
  }
}

/**
 * Fetches the official template from assets and loads the Excel workbook.
 */
async function loadSiagieTemplate(): Promise<ExcelJS.Workbook> {
  let response: Response;

  try {
    response = await fetch(SIAGIE_TEMPLATE_URL);
  } catch {
    throw new Error(
      'No se pudo acceder a la plantilla SIAGIE. ' +
      'Verifica tu conexión y la ruta del archivo.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `No se encontró la plantilla Excel (${response.status}). ` +
      'Verifica que exista en assets/plantillas/plantilla-siagie.xlsx.'
    );
  }

  const fileBuffer = await response.arrayBuffer();
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw new Error(
      'No se pudo leer la plantilla. Verifica que sea un archivo Excel válido.'
    );
  }

  return workbook;
}

/**
 * Generates and downloads an Excel file with the students
 * using the existing SIAGIE template.
 */
export async function exportSiagieTemplate(
  students: SiagieStudent[],
  filename = 'SIAGIE-Estudiantes'
): Promise<void> {
  validateStudents(students);

  const workbook = await loadSiagieTemplate();

  const sheet = workbook.getWorksheet(SIAGIE_SHEET_NAME);

  if (!sheet) {
    const availableSheets = workbook.worksheets
      .map((worksheet) => worksheet.name)
      .join(', ');

    throw new Error(
      `La plantilla no contiene la hoja "${SIAGIE_SHEET_NAME}". ` +
      `Hojas disponibles: ${availableSheets || 'ninguna'}.`
    );
  }

  // Identify the template columns.
  const idColumn = findColumn(sheet, [
    'ID',
    'DNI'
  ]);

  const codeColumn = findColumn(sheet, [
    'Cód. Estudiante',
    'Cod. Estudiante',
    'Código Estudiante',
    'Codigo Estudiante'
  ]);

  const namesColumn = findColumn(sheet, [
    'Nombres',
    'Nombre completo',
    'Apellidos y nombres'
  ]);

  if (idColumn === -1) {
    throw new Error(
      'No se encontró la columna ID o DNI en la primera fila de la plantilla SIAGIE.'
    );
  }

  if (codeColumn === -1) {
    throw new Error(
      'No se encontró la columna Cód. Estudiante en la primera fila de la plantilla SIAGIE.'
    );
  }

  if (namesColumn === -1) {
    throw new Error(
      'No se encontró la columna Nombres en la primera fila de la plantilla SIAGIE.'
    );
  }

  // Check available space.
  const legendRow = findLegendRow(sheet);

  const lastDataRow =
    FIRST_DATA_ROW + students.length - 1;

  if (lastDataRow >= legendRow) {
    throw new Error(
      'La cantidad de estudiantes supera el espacio disponible ' +
      'antes de la sección LEYENDA de la plantilla.'
    );
  }

  // Fill the template without changing its structure.
  students.forEach((student, index) => {
    const rowNumber = FIRST_DATA_ROW + index;
    const row = sheet.getRow(rowNumber);

    const dni = normalizeText(student.dni);

    const code =
      normalizeText(student.codigoEstudiante) ||
      normalizeText(student.codigoSiagie) ||
      normalizeText(student.idRegistroSiagie);

    const fullName =
      `${normalizeText(student.nombres)} ` +
      `${normalizeText(student.apellidos)}`.trim();

    // DNI is stored as text to preserve leading zeros.
    const idCell = row.getCell(idColumn);
    idCell.value = dni;
    idCell.numFmt = '@';

    // Student code.
    const codeCell = row.getCell(codeColumn);
    codeCell.value = code;
    codeCell.numFmt = '@';

    // Full name.
    row.getCell(namesColumn).value = fullName;

    row.commit();
  });

  // Clear only the sample data in the three used columns,
  // without altering the rest of the template.
  for (
    let rowNumber = lastDataRow + 1;
    rowNumber < legendRow;
    rowNumber++
  ) {
    const row = sheet.getRow(rowNumber);

    row.getCell(idColumn).value = null;
    row.getCell(codeColumn).value = null;
    row.getCell(namesColumn).value = null;

    row.commit();
  }

  // Generate the Excel file.
  const content = await workbook.xlsx.writeBuffer();

  const blob = new Blob(
    [content as BlobPart],
    { type: EXCEL_MIME_TYPE }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  const safeFilename =
    normalizeText(filename)
      .replace(/[\\/:*?"<>|]/g, '-') || 'SIAGIE-Estudiantes';

  link.href = url;
  link.download = `${safeFilename}.xlsx`;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Release the URL after the download starts.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
