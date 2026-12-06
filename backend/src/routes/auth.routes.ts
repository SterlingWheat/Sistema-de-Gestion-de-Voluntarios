import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const authRouter = Router();

// Rutas públicas
authRouter.post('/login', (req, res, next) => authController.login(req, res, next));

// Rutas protegidas (requieren sesión activa de un Administrador)
authRouter.get('/me', requireAdminAuth, (req, res) => authController.me(req, res));
authRouter.post('/logout', requireAdminAuth, (req, res) => authController.logout(req, res));
authRouter.post('/register', requireAdminAuth, (req, res, next) =>
  authController.registerAdmin(req, res, next)
);
authRouter.get('/administradores', requireAdminAuth, (req, res, next) =>
  authController.listAdmins(req, res, next)
);
authRouter.get('/administradores/:id', requireAdminAuth, (req, res, next) =>
  authController.getAdmin(req, res, next)
);
authRouter.put('/administradores/:id', requireAdminAuth, (req, res, next) =>
  authController.updateAdmin(req, res, next)
);
authRouter.patch('/administradores/:id/estado', requireAdminAuth, (req, res, next) =>
  authController.updateAdminStatus(req, res, next)
);

export { authRouter };