const path = require('path');

const backendNodeModules = path.join(__dirname, '../backend/node_modules');

require(path.join(backendNodeModules, 'dotenv')).config({
    path: path.join(__dirname, '../backend/.env')
});

const mongoose = require(path.join(backendNodeModules, 'mongoose'));
const bcrypt = require(path.join(backendNodeModules, 'bcrypt'));

async function run() {
await mongoose.connect('mongodb://127.0.0.1:27017/smartwaste');
  const db = mongoose.connection.db;
  await db.dropDatabase(); // efface tout avant de recommencer

  await db.createCollection('measurements', {
    timeseries: { timeField: 'timestamp', metaField: 'meta' },
    expireAfterSeconds: 60 * 60 * 24 * 90 // garde 90 jours (TTL)
  });

  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('bins').createIndex({ binId: 1 }, { unique: true });
  await db.collection('measurements').createIndex({ 'meta.binId': 1, timestamp: -1 });
  await db.collection('alerts').createIndex({ binId: 1, createdAt: -1 });

  const zones = await db.collection('zones').insertMany([{ name: 'Centre' }, { name: 'Campus' }]);
  const z1 = zones.insertedIds[0];
  const z2 = zones.insertedIds[1];

  await db.collection('users').insertMany([
    { email: 'admin@gmail.com', role: 'ADMIN', zoneIds: [],
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) },
    { email: 'user@gmail.com', role: 'USER', zoneIds: [z1],
      password: await bcrypt.hash(process.env.USER_PASSWORD, 10) }
  ]);

  await db.collection('devices').insertOne({ deviceId: 'esp32-01', zoneId: z1, status: 'offline' });

  const bins = [
    { binId: 'BIN-01', zoneId: z1, deviceId: 'esp32-01', threshold: 80, fillLevel: 45 },
    { binId: 'BIN-02', zoneId: z1, deviceId: 'esp32-01', threshold: 80, fillLevel: 88 },
    { binId: 'BIN-03', zoneId: z2, deviceId: 'esp32-01', threshold: 75, fillLevel: 30 }
  ];
  await db.collection('bins').insertMany(
    bins.map(b => ({ ...b, source: 'simulated', lastEmptiedAt: new Date() })));

  const measures = [];
  for (const b of bins) {
    for (let h = 24; h >= 0; h--) {
      measures.push({
        timestamp: new Date(Date.now() - h * 3600000),
        meta: { binId: b.binId, zoneId: b.zoneId },
        fillLevel: Math.max(0, b.fillLevel - h), source: 'simulated'
      });
    }
  }
  await db.collection('measurements').insertMany(measures);
  await db.collection('alerts').insertOne(
    { binId: 'BIN-02', message: 'Poubelle presque pleine', createdAt: new Date() });

  console.log('Base remplie');
  await mongoose.disconnect();
}
run();
