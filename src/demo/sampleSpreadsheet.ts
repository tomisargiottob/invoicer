import * as XLSX from 'xlsx';
import { RegisterTypes } from '../class/Profile/types/RegisterTypes';

const ROWS = 24;

// La planilla de la carga masiva, ya completa, para poder probarla sin armar una
const createSampleSpreadsheet = (registerType: RegisterTypes) => {
  const isResponsableInscripto = registerType === RegisterTypes.RESPONSABLE_INSCRIPTO;
  const rows = Array.from({ length: ROWS }, (_, index) => ({
    ...(isResponsableInscripto && { FACTURA_TIPO: 'B' }),
    NOMBRE_COMPLETO: `Cliente de planilla ${index + 1}`,
    // Como texto y con ceros: no es el DNI de nadie
    DNI: String(index + 1).padStart(8, '0'),
    DIRECCION: 'Calle Ejemplo 123',
    CONDICION_IVA: 'Consumidor Final',
    DESCRIPCION_1: 'Cuota mensual',
    UNIDADES_1: 1,
    UNITARIO_1: 18500,
    ...(isResponsableInscripto && { IVA_1: 21 }),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), 'Facturas');
  return new File([XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })], 'planilla_de_ejemplo.xlsx');
};

export default createSampleSpreadsheet;
