import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middlewares/error.middleware';
import {
  authService,
  loginSchema,
  registerAdminSchema,
  updateAdminSchema,
  updateAdminStatusSchema,
} from '../services/auth.service';

function parseAdminIdParam(rawId: string | undefined): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, 'Identificador de administrador inválido');
  }
  return parsed;
}

export class AuthController {
  public async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const credentials = loginSchema.parse(req.body);
      const result = await authService.login(credentials);

      res.status(200).json({
        message: 'Inicio de sesión exitoso',
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  public async registerAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = registerAdminSchema.parse(req.body);
      const admin = await authService.registerAdmin(data);

      res.status(201).json({
        message: 'Administrador registrado correctamente',
        admin,
      });
    } catch (error) {
      next(error);
    }
  }

  public async me(req: Request, res: Response): Promise<void> {
    res.status(200).json({
      admin: req.admin,
    });
  }

  public async listAdmins(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const administradores = await authService.listAdministradores();
      res.status(200).json({ administradores });
    } catch (error) {
      next(error);
    }
  }

  public async getAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = parseAdminIdParam(req.params.id);
      const admin = await authService.getAdminById(adminId);
      res.status(200).json({ admin });
    } catch (error) {
      next(error);
    }
  }

  public async updateAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = parseAdminIdParam(req.params.id);
      const data = updateAdminSchema.parse(req.body);
      const admin = await authService.updateAdmin(adminId, data);

      res.status(200).json({
        message: 'Administrador actualizado correctamente',
        admin,
      });
    } catch (error) {
      next(error);
    }
  }

  public async updateAdminStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = parseAdminIdParam(req.params.id);
      const data = updateAdminStatusSchema.parse(req.body);
      const currentAdminId = req.admin!.id;
      const admin = await authService.updateAdminStatus(adminId, data, currentAdminId);

      res.status(200).json({
        message: admin.activo
          ? 'Administrador activado correctamente'
          : 'Administrador desactivado correctamente',
        admin,
      });
    } catch (error) {
      next(error);
    }
  }

  public async logout(_req: Request, res: Response): Promise<void> {
    // JWT stateless: el cliente elimina el token almacenado localmente.
    res.status(200).json({
      message: 'Sesión cerrada correctamente',
    });
  }
}

export const authController = new AuthController();