import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Run test files one after another. Each file starts its own test database,
    // and starting two at once can fight over the downloaded binary and ports.
    fileParallelism: false,
    // Tests talk to a remote Atlas database, so a slow connection can need more than 30 s.
    testTimeout: 90000,
    // The first run downloads a MongoDB binary for the in-memory test database.
    hookTimeout: 180000,
    // Retry once: a dropped connection to Atlas should not fail a good test.
    retry: 1,
    // Dummy values so env validation passes. Tests never touch your real Atlas DB.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/vyaparflow-test',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
      CLIENT_ORIGINS: 'http://localhost:5173',
      // Uploaded test images go to a temp folder, not into your project.
      UPLOAD_DIR: path.join(os.tmpdir(), 'vyaparflow-test-uploads'),
      CLOUDINARY_URL: '',
      // Fake Razorpay test keys: tests never call Razorpay (the network call is mocked).
      RAZORPAY_KEY_ID: 'rzp_test_dummykey',
      RAZORPAY_KEY_SECRET: 'dummysecret0123456789',
    },
  },
});
