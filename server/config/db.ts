import mongoose from 'mongoose';
import { env } from './env.ts';

export type StorageMode = 'mongodb' | 'local-file';

let activeStorageMode: StorageMode = 'local-file';

export function getStorageMode(): StorageMode {
  return activeStorageMode;
}

export async function connectDatabase(): Promise<StorageMode> {
  if (!env.mongoUri) {
    activeStorageMode = 'local-file';
    return activeStorageMode;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    activeStorageMode = 'mongodb';
    console.log('[NEXORA] Connected to MongoDB Atlas.');
    return activeStorageMode;
  } catch (err) {
    console.warn(
      '[NEXORA] MongoDB connection unavailable; falling back to local persistent JSON store.',
      err instanceof Error ? err.message : ''
    );
    activeStorageMode = 'local-file';
    return activeStorageMode;
  }
}
