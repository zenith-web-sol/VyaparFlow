import 'dotenv/config';
import dns from 'node:dns';
import mongoose from 'mongoose';

// Two ways to get a test database:
//
// 1. Default: an in-memory MongoDB *replica set* (transactions need a replica set).
// 2. Fallback: set TEST_MONGODB_URI in server/.env to a SEPARATE database whose name
//    ends in "-test" (e.g. .../vyaparflow-test). Useful when the in-memory binary
//    will not run on your machine. Tests wipe every collection in that database,
//    so a safety check refuses to run against any other name.
let replSet;

export async function startTestDb() {
  const externalUri = process.env.TEST_MONGODB_URI;

  if (externalUri) {
    dns.setServers(['8.8.8.8', '1.1.1.1']); // same SRV-lookup workaround as config/db.js
    await mongoose.connect(externalUri);
    if (!mongoose.connection.name.endsWith('-test')) {
      const name = mongoose.connection.name;
      await mongoose.disconnect();
      throw new Error(
        `Refusing to run tests on database "${name}". Its name must end in "-test" ` +
          'because tests delete all data in it.'
      );
    }
  } else {
    // Loaded only when needed, so the package can be uninstalled if you use TEST_MONGODB_URI.
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
  }

  // Build indexes (e.g. unique email) before the first test runs.
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
}

export async function stopTestDb() {
  await mongoose.disconnect();
  await replSet?.stop();
}

export async function clearTestDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}
