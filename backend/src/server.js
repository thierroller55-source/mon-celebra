import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { APP_NAME } from './config/brand.js';
import { logger } from './utils/logger.js';
import { connectDB } from './config/db.js';
import { purgeExpiredTrashedEvents } from './services/event.service.js';

const TRASH_RETENTION_DAYS = 30;
const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;

async function runTrashPurge() {
  try {
    const purged = await purgeExpiredTrashedEvents({ retentionDays: TRASH_RETENTION_DAYS });
    if (purged > 0) {
      logger.info(`Corbeille : ${purged} evenement(s) expire(s) supprime(s) definitivement.`);
    }
  } catch (error) {
    logger.warn(`Purge corbeille echouee : ${error.message}`);
  }
}

const server = app.listen(env.PORT, () => {
  logger.info(`API ${APP_NAME} demarree : http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

connectDB()
  .then(() => {
    runTrashPurge();
    setInterval(runTrashPurge, PURGE_INTERVAL_MS);
  })
  .catch((error) => {
    logger.warn(
      `API demarree sans connexion MongoDB. Verifiez MONGO_URI. (${error.message})`,
    );
  });

function shutdown(signal) {
  logger.info(`Arret du serveur (${signal})...`);
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
}

['SIGINT', 'SIGTERM'].forEach((signal) => {
  process.on(signal, () => shutdown(signal));
});
