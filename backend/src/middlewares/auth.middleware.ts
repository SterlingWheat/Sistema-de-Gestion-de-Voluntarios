import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db';
import { env } from '../config/env';

export interface AdminJwtPayload extends jwt.JwtPayload {
  sub: string;
  usuario?: string;
}

export interface AuthenticatedAdmin {
  id: number;
  nombreCompleto: string;
  carnetIdentidad: string;
  celular: string;
  usuario: string;
  cargo: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

export async function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        message: 'Token de autenticación requerido',
      });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({
        message: 'Token de autenticación vacío',
      });
      return;
    }

    const verified = jwt.verify(token, env.JWT_SECRET);
    if (typeof verified === 'string' || !verified.sub) {
      res.status(401).json({
        message: 'Token JWT inválido',
      });
      return;
    }

    const decoded = verified as AdminJwtPayload;
    const adminId = Number(decoded.sub);

    if (!Number.isInteger(adminId) || adminId <= 0) {
      res.status(401).json({
        message: 'Token inválido',
      });
      return;
    }

    // Único rol: Administrador. 'cargo' es informativo y no otorga ni restringe permisos.
    const result = await query<AuthenticatedAdmin>(
      `SELECT
         id,
         nombre_completo AS "nombreCompleto",
         carnet_identidad AS "carnetIdentidad",
         celular,
         usuario,
         cargo
       FROM administrador
       WHERE id = $1`,
      [adminId]
    );

    const admin = result.rows[0];
    if (!admin) {
      res.status(401).json({
        message: 'Administrador no encontrado o sesión inválida',
      });
      return;
    }

    req.admin = admin;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ message: 'La sesión ha expirado' });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ message: 'Token JWT inválido' });
      return;
    }
    next(error);
  }
}