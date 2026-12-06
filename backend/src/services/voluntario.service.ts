import { z } from 'zod';
import { pool, query } from '../config/db';
import { HttpError } from '../middlewares/error.middleware';

export const tipoVinculacionEnum = z.enum(['Voluntario', 'Pasante'], {
  errorMap: () => ({ message: 'El tipo de vinculación debe ser Voluntario o Pasante' }),
});

export const estadoPeriodoEnum = z.enum(['Activo', 'Inactivo', 'Finalizado'], {
  errorMap: () => ({ message: 'El estado del periodo debe ser Activo, Inactivo o Finalizado' }),
});

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD');

export const createVoluntarioSchema = z
  .object({
    nombreCompleto: z
      .string({ required_error: 'El nombre completo es obligatorio' })
      .trim()
      .min(3, 'El nombre completo debe tener al menos 3 caracteres')
      .max(150, 'El nombre completo no puede exceder 150 caracteres'),
    carnetIdentidad: z
      .string({ required_error: 'El carnet de identidad es obligatorio' })
      .trim()
      .min(4, 'El carnet de identidad debe tener al menos 4 caracteres')
      .max(20, 'El carnet de identidad no puede exceder 20 caracteres'),
    celular: z
      .string({ required_error: 'El número de celular es obligatorio' })
      .trim()
      .min(7, 'El número de celular debe tener al menos 7 dígitos')
      .max(15, 'El número de celular no puede exceder 15 caracteres'),
    institucion: z
      .string({ required_error: 'La universidad o instituto es obligatorio' })
      .trim()
      .min(2, 'La universidad o instituto debe tener al menos 2 caracteres')
      .max(150, 'La universidad o instituto no puede exceder 150 caracteres'),
    carrera: z
      .string({ required_error: 'La carrera es obligatoria' })
      .trim()
      .min(2, 'La carrera debe tener al menos 2 caracteres')
      .max(150, 'La carrera no puede exceder 150 caracteres'),
    tipoVinculacion: tipoVinculacionEnum,
    fechaIngreso: dateStringSchema.optional(),
    fechaConclusion: z
      .union([dateStringSchema, z.literal(''), z.null()])
      .optional()
      .transform((val) => (val === '' || val === undefined ? null : val)),
    entregoCertificadoNacimiento: z.boolean().optional().default(false),
    firmoCodigoConducta: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.fechaIngreso && data.fechaConclusion && data.fechaConclusion < data.fechaIngreso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fechaConclusion'],
        message: 'La fecha de conclusión no puede ser anterior a la fecha de ingreso',
      });
    }
  });

export const updateVoluntarioSchema = z.object({
  nombreCompleto: z
    .string({ required_error: 'El nombre completo es obligatorio' })
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres')
    .max(150, 'El nombre completo no puede exceder 150 caracteres'),
  carnetIdentidad: z
    .string({ required_error: 'El carnet de identidad es obligatorio' })
    .trim()
    .min(4, 'El carnet de identidad debe tener al menos 4 caracteres')
    .max(20, 'El carnet de identidad no puede exceder 20 caracteres'),
  celular: z
    .string({ required_error: 'El número de celular es obligatorio' })
    .trim()
    .min(7, 'El número de celular debe tener al menos 7 dígitos')
    .max(15, 'El número de celular no puede exceder 15 caracteres'),
  institucion: z
    .string({ required_error: 'La universidad o instituto es obligatorio' })
    .trim()
    .min(2, 'La universidad o instituto debe tener al menos 2 caracteres')
    .max(150, 'La universidad o instituto no puede exceder 150 caracteres'),
  carrera: z
    .string({ required_error: 'La carrera es obligatoria' })
    .trim()
    .min(2, 'La carrera debe tener al menos 2 caracteres')
    .max(150, 'La carrera no puede exceder 150 caracteres'),
  tipoVinculacion: tipoVinculacionEnum,
  entregoCertificadoNacimiento: z.boolean().optional(),
  firmoCodigoConducta: z.boolean().optional(),
});

export const updateDocumentacionSchema = z.object({
  entregoCertificadoNacimiento: z.boolean({
    required_error: 'El estado de entrega de copia de carnet de identidad es obligatorio',
    invalid_type_error: 'El estado de entrega de copia de carnet de identidad debe ser booleano',
  }),
  firmoCodigoConducta: z.boolean({
    required_error: 'El estado de firma del código de conducta es obligatorio',
    invalid_type_error: 'El estado de firma del código de conducta debe ser booleano',
  }),
});

export const listVoluntariosQuerySchema = z.object({
  q: z.string().trim().max(150).optional(),
  tipoVinculacion: tipoVinculacionEnum.optional(),
  estado: estadoPeriodoEnum.optional(),
});

export type TipoVinculacion = z.infer<typeof tipoVinculacionEnum>;
export type EstadoPeriodo = z.infer<typeof estadoPeriodoEnum>;
export type CreateVoluntarioInput = z.infer<typeof createVoluntarioSchema>;
export type UpdateVoluntarioInput = z.infer<typeof updateVoluntarioSchema>;
export type UpdateDocumentacionInput = z.infer<typeof updateDocumentacionSchema>;
export type ListVoluntariosQuery = z.infer<typeof listVoluntariosQuerySchema>;

export interface PeriodoVoluntariadoData {
  id: number;
  voluntarioId: number;
  fechaIngreso: string;
  fechaConclusion: string | null;
  estado: EstadoPeriodo;
}

export interface VoluntarioSummary {
  id: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  institucion: string;
  carrera: string;
  tipoVinculacion: TipoVinculacion;
  entregoCertificadoNacimiento: boolean;
  firmoCodigoConducta: boolean;
  periodoId: number | null;
  fechaIngreso: string | null;
  fechaConclusion: string | null;
  estadoPeriodo: EstadoPeriodo | null;
}

export interface VoluntarioDetail extends VoluntarioSummary {
  periodos: PeriodoVoluntariadoData[];
}

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr.code === '23505' || pgErr.cause?.code === '23505';
}

function isPgCheckViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr.code === '23514' || pgErr.cause?.code === '23514';
}

const VOLUNTARIO_SUMMARY_SELECT = `
  SELECT
    v.id,
    v.nombre_completo AS "nombreCompleto",
    v.carnet_identidad AS "carnetIdentidad",
    v.celular,
    v.institucion,
    v.carrera,
    v.tipo_vinculacion AS "tipoVinculacion",
    v.entrego_certificado_nacimiento AS "entregoCertificadoNacimiento",
    v.firmo_codigo_conducta AS "firmoCodigoConducta",
    p.id AS "periodoId",
    TO_CHAR(p.fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
    TO_CHAR(p.fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
    p.estado AS "estadoPeriodo"
  FROM voluntario v
  LEFT JOIN LATERAL (
    SELECT pv.id, pv.fecha_ingreso, pv.fecha_conclusion, pv.estado
    FROM periodo_voluntariado pv
    WHERE pv.voluntario_id = v.id
    ORDER BY
      CASE WHEN pv.estado <> 'Finalizado' THEN 0 ELSE 1 END,
      pv.fecha_ingreso DESC,
      pv.id DESC
    LIMIT 1
  ) p ON TRUE
`;

export class VoluntarioService {
  public async createVoluntario(input: CreateVoluntarioInput): Promise<VoluntarioDetail> {
    const existingResult = await query<{ id: number }>(
      `SELECT id
       FROM voluntario
       WHERE carnet_identidad = $1
       LIMIT 1`,
      [input.carnetIdentidad]
    );

    if (existingResult.rows[0]) {
      throw new HttpError(409, 'El carnet de identidad ya está registrado');
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const insertedVoluntario = await client.query<{
        id: number;
        nombreCompleto: string;
        carnetIdentidad: string;
        celular: string;
        institucion: string;
        carrera: string;
        tipoVinculacion: TipoVinculacion;
        entregoCertificadoNacimiento: boolean;
        firmoCodigoConducta: boolean;
      }>(
        `INSERT INTO voluntario (
           nombre_completo,
           carnet_identidad,
           celular,
           institucion,
           carrera,
           tipo_vinculacion,
           entrego_certificado_nacimiento,
           firmo_codigo_conducta
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING
           id,
           nombre_completo AS "nombreCompleto",
           carnet_identidad AS "carnetIdentidad",
           celular,
           institucion,
           carrera,
           tipo_vinculacion AS "tipoVinculacion",
           entrego_certificado_nacimiento AS "entregoCertificadoNacimiento",
           firmo_codigo_conducta AS "firmoCodigoConducta"`,
        [
          input.nombreCompleto,
          input.carnetIdentidad,
          input.celular,
          input.institucion,
          input.carrera,
          input.tipoVinculacion,
          input.entregoCertificadoNacimiento,
          input.firmoCodigoConducta,
        ]
      );

      const voluntarioRow = insertedVoluntario.rows[0]!;
      const estadoInicial: EstadoPeriodo = input.fechaConclusion ? 'Finalizado' : 'Activo';

      const insertedPeriodo = await client.query<PeriodoVoluntariadoData>(
        input.fechaIngreso
          ? `INSERT INTO periodo_voluntariado (
               voluntario_id,
               fecha_ingreso,
               fecha_conclusion,
               estado
             )
             VALUES ($1, $2::date, $3::date, $4)
             RETURNING
               id,
               voluntario_id AS "voluntarioId",
               TO_CHAR(fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
               TO_CHAR(fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
               estado`
          : `INSERT INTO periodo_voluntariado (
               voluntario_id,
               fecha_conclusion,
               estado
             )
             VALUES ($1, $2::date, $3)
             RETURNING
               id,
               voluntario_id AS "voluntarioId",
               TO_CHAR(fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
               TO_CHAR(fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
               estado`,
        input.fechaIngreso
          ? [voluntarioRow.id, input.fechaIngreso, input.fechaConclusion, estadoInicial]
          : [voluntarioRow.id, input.fechaConclusion, estadoInicial]
      );

      await client.query('COMMIT');

      const periodo = insertedPeriodo.rows[0]!;

      return {
        ...voluntarioRow,
        periodoId: periodo.id,
        fechaIngreso: periodo.fechaIngreso,
        fechaConclusion: periodo.fechaConclusion,
        estadoPeriodo: periodo.estado,
        periodos: [periodo],
      };
    } catch (error) {
      await client.query('ROLLBACK');

      if (isPgUniqueViolation(error)) {
        throw new HttpError(409, 'El carnet de identidad ya está registrado');
      }

      if (isPgCheckViolation(error)) {
        throw new HttpError(
          400,
          'Las fechas o el estado del periodo de voluntariado no cumplen las reglas de validación'
        );
      }

      throw error;
    } finally {
      client.release();
    }
  }

  public async listVoluntarios(filters: ListVoluntariosQuery = {}): Promise<VoluntarioSummary[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.q && filters.q.length > 0) {
      params.push(`%${filters.q}%`);
      const placeholder = `$${params.length}`;
      conditions.push(
        `(v.nombre_completo ILIKE ${placeholder}
          OR v.carnet_identidad ILIKE ${placeholder}
          OR v.institucion ILIKE ${placeholder}
          OR v.carrera ILIKE ${placeholder})`
      );
    }

    if (filters.tipoVinculacion) {
      params.push(filters.tipoVinculacion);
      conditions.push(`v.tipo_vinculacion = $${params.length}`);
    }

    if (filters.estado) {
      params.push(filters.estado);
      conditions.push(`p.estado = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query<VoluntarioSummary>(
      `${VOLUNTARIO_SUMMARY_SELECT}
       ${whereClause}
       ORDER BY v.id DESC`,
      params
    );

    return result.rows;
  }

  public async getVoluntarioById(id: number): Promise<VoluntarioDetail> {
    const summaryResult = await query<VoluntarioSummary>(
      `${VOLUNTARIO_SUMMARY_SELECT}
       WHERE v.id = $1
       LIMIT 1`,
      [id]
    );

    const voluntario = summaryResult.rows[0];
    if (!voluntario) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    const periodosResult = await query<PeriodoVoluntariadoData>(
      `SELECT
         id,
         voluntario_id AS "voluntarioId",
         TO_CHAR(fecha_ingreso, 'YYYY-MM-DD') AS "fechaIngreso",
         TO_CHAR(fecha_conclusion, 'YYYY-MM-DD') AS "fechaConclusion",
         estado
       FROM periodo_voluntariado
       WHERE voluntario_id = $1
       ORDER BY fecha_ingreso DESC, id DESC`,
      [id]
    );

    return {
      ...voluntario,
      periodos: periodosResult.rows,
    };
  }

  public async updateVoluntario(
    id: number,
    input: UpdateVoluntarioInput
  ): Promise<VoluntarioDetail> {
    const existingTarget = await query<{
      id: number;
      entregoCertificadoNacimiento: boolean;
      firmoCodigoConducta: boolean;
    }>(
      `SELECT
         id,
         entrego_certificado_nacimiento AS "entregoCertificadoNacimiento",
         firmo_codigo_conducta AS "firmoCodigoConducta"
       FROM voluntario
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    const current = existingTarget.rows[0];
    if (!current) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    const duplicateResult = await query<{ id: number }>(
      `SELECT id
       FROM voluntario
       WHERE carnet_identidad = $1
         AND id <> $2
       LIMIT 1`,
      [input.carnetIdentidad, id]
    );

    if (duplicateResult.rows[0]) {
      throw new HttpError(409, 'El carnet de identidad ya está registrado por otro voluntario');
    }

    try {
      await query(
        `UPDATE voluntario
         SET nombre_completo = $1,
             carnet_identidad = $2,
             celular = $3,
             institucion = $4,
             carrera = $5,
             tipo_vinculacion = $6,
             entrego_certificado_nacimiento = $7,
             firmo_codigo_conducta = $8
         WHERE id = $9`,
        [
          input.nombreCompleto,
          input.carnetIdentidad,
          input.celular,
          input.institucion,
          input.carrera,
          input.tipoVinculacion,
          input.entregoCertificadoNacimiento ?? current.entregoCertificadoNacimiento,
          input.firmoCodigoConducta ?? current.firmoCodigoConducta,
          id,
        ]
      );
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        throw new HttpError(409, 'El carnet de identidad ya está registrado por otro voluntario');
      }
      throw error;
    }

    return this.getVoluntarioById(id);
  }

  public async updateDocumentacion(
    id: number,
    input: UpdateDocumentacionInput
  ): Promise<VoluntarioDetail> {
    const updatedResult = await query<{ id: number }>(
      `UPDATE voluntario
       SET entrego_certificado_nacimiento = $1,
           firmo_codigo_conducta = $2
       WHERE id = $3
       RETURNING id`,
      [input.entregoCertificadoNacimiento, input.firmoCodigoConducta, id]
    );

    if (!updatedResult.rows[0]) {
      throw new HttpError(404, 'Voluntario no encontrado');
    }

    return this.getVoluntarioById(id);
  }
}

export const voluntarioService = new VoluntarioService();