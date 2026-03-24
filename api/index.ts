/**
 * api/index.ts
 *
 * Vercel serverless entry point.
 * Connects to MongoDB once (connection is reused across warm invocations)
 * then re-exports the Express app as the default handler.
 */
import '../src/config/env';
import mongoose from 'mongoose';
import app from '../src/app';

let connected = false;

async function ensureConnected(): Promise<void> {
  if (connected || mongoose.connection.readyState === 1) return;
  await mongoose.connect(process.env.MONGO_URI as string);
  connected = true;
}

// Wrap app so every cold-start connects before serving the first request
const handler = async (req: any, res: any) => {
  await ensureConnected();
  return app(req, res);
};

export default handler;
