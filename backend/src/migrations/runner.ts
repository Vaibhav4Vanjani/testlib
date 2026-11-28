import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { logger } from '../config/logger';
import { Migration } from '../models/migration.model';

export async function runPendingMigrations(): Promise<number> {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      logger.warn('Database connection not established. Skipping migration run.');
      return 0;
    }

    const migrationsDir = __dirname;
    const files = fs.readdirSync(migrationsDir)
      .filter((file) => {
        // Match format: {timestamp}-{change-name}.ts or .js
        return /^\d+-[\w.-]+\.(ts|js)$/.test(file) && !file.endsWith('.d.ts');
      })
      .sort((a, b) => {
        const timeA = parseInt(a.split('-')[0], 10) || 0;
        const timeB = parseInt(b.split('-')[0], 10) || 0;
        return timeA - timeB;
      });

    if (files.length === 0) {
      return 0;
    }

    let appliedCount = 0;

    for (const file of files) {
      const alreadyApplied = await Migration.findOne({ name: file });
      if (alreadyApplied) {
        continue;
      }

      logger.info(`⏳ Executing database migration: ${file}...`);
      const migrationPath = path.join(migrationsDir, file);
      const migrationModule = require(migrationPath);

      if (typeof migrationModule.up === 'function') {
        await migrationModule.up(db);
        await Migration.create({ name: file, appliedAt: new Date() });
        appliedCount++;
        logger.info(`✅ Migration applied successfully: ${file}`);
      } else {
        logger.warn(`⚠️ Migration ${file} does not export an up() function. Skipping.`);
      }
    }

    if (appliedCount > 0) {
      logger.info(`🚀 Applied ${appliedCount} pending database migration(s).`);
    }

    return appliedCount;
  } catch (error) {
    logger.error('❌ Failed during database migrations:', error);
    throw error;
  }
}

// Standalone runner CLI support
if (require.main === module) {
  const { connectDatabase } = require('../config/database');
  (async () => {
    try {
      await connectDatabase();
      const count = await runPendingMigrations();
      logger.info(`Migration runner finished. Applied ${count} migration(s).`);
      process.exit(0);
    } catch (e) {
      console.error(e);
      process.exit(1);
    }
  })();
}
