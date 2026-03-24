import 'dotenv/config';

const required = ['PORT', 'MONGO_URI'] as const;

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export const PORT: string = process.env.PORT!;
export const MONGO_URI: string = process.env.MONGO_URI!;
export const NODE_ENV: string = process.env.NODE_ENV ?? 'development';
