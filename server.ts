import { PORT } from './src/config/env';
import { connectDB } from './src/config/db';
import app from './src/app';
import mongoose from 'mongoose';

async function start(): Promise<void> {
  await connectDB();
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  function shutdown(signal: string) {
    console.log(`${signal} received — shutting down gracefully`);
    server.close(async () => {
      await mongoose.disconnect();
      console.log('MongoDB disconnected. Server closed.');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
