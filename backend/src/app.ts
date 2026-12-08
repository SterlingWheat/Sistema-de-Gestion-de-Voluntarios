import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import { asistenciaRouter } from './routes/asistencia.routes';
import { authRouter } from './routes/auth.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { horarioRouter } from './routes/horario.routes';
import { observacionRouter } from './routes/observacion.routes';
import { reportesRouter } from './routes/reportes.routes';
import { voluntarioRouter } from './routes/voluntario.routes';

const app = express();

const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'Casa Amandita - Gestión de Voluntarios',
  });
});

app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/reportes', reportesRouter);
app.use('/api/voluntarios', voluntarioRouter);
app.use('/api/horarios', horarioRouter);
app.use('/api/asistencias', asistenciaRouter);
app.use('/api/observaciones', observacionRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };