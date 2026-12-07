import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

// Some ISP/router DNS servers refuse the SRV lookups that mongodb+srv:// needs
// (error: querySrv ECONNREFUSED). In development, use public DNS instead.
if (!env.isProd) dns.setServers(['8.8.8.8', '1.1.1.1']);

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.connection.close();
}
