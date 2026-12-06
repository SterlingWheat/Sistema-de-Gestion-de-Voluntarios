import { app } from './app';
import { pool, query } from './config/db';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  try {
    await query('SELECT 1');
    console.log('[DB] Conexión verificada con PostgreSQL en Neon DB');

    const server = app.listen(env.PORT, () => {
      console.log(`[Server] Backend corriendo en http://localhost:${env.PORT}`);
    });

    const shutdown = async (signal: string): Promise<void> => {
      console.log(`\n[Server] Señal ${signal} recibida. Cerrando servidor...`);
      server.close(async () => {
        await pool.end();
        console.log('[DB] Pool de conexión cerrado.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('[Server] Error crítico al iniciar la aplicación:', error);
    await pool.end();
    process.exit(1);
  }
}

void bootstrap();