const mqtt = require('mqtt');
const { Bin, Device, Alert, Measurement } = require('../models');

const PREFIX = process.env.MQTT_PREFIX;
let client = null;

async function onTelemetry(deviceId, m) {
  const binId = m.binId || 'BIN-01';
  if (typeof m.fillLevel !== 'number'
      || m.fillLevel < 0 || m.fillLevel > 100
      || !['real', 'simulated'].includes(m.source)) return;

  const bin = await Bin.findOne({ binId }).lean();
  if (!bin) return;

  await Measurement.create({
    timestamp: new Date(),
    meta: { binId: bin.binId, zoneId: bin.zoneId },
    fillLevel: m.fillLevel,
    source: m.source
  });
  await Bin.updateOne({ binId: bin.binId }, { fillLevel: m.fillLevel, source: m.source });
  await Device.updateOne({ deviceId: m.deviceId || deviceId || 'esp32-01' }, { status: 'online', lastSeen: new Date() });

  if (m.fillLevel >= (bin.threshold || 80)) {
    const recent = await Alert.findOne({
      binId: bin.binId, createdAt: { $gte: new Date(Date.now() - 30 * 60000) }
    });
    if (!recent) {
      await Alert.create({
        binId: bin.binId, createdAt: new Date(),
        message: `Seuil dépassé (${m.fillLevel} %), collecte nécessaire`
      });
    }
  }
}

async function onStatus(deviceId, text) {
  const status = text === 'online' ? 'online' : 'offline';
  await Device.updateOne({ deviceId: deviceId || 'esp32-01' }, { status, lastSeen: new Date() });
  if (status === 'offline') {
    await Alert.create({ binId: deviceId || 'esp32-01', createdAt: new Date(), message: 'ESP32 hors ligne' });
  }
}

exports.start = () => {
  if (!process.env.MQTT_URL) return console.log('MQTT désactivé (MQTT_URL manquant)');
  client = mqtt.connect(process.env.MQTT_URL, {
    username: process.env.MQTT_USER,
    password: process.env.MQTT_PASS,
    reconnectPeriod: 5000
  });
  client.on('connect', () => {
    console.log('MQTT connecté');
    client.subscribe([
      `${PREFIX}/+/telemetry`, `${PREFIX}/+/status`, `${PREFIX}/+/ack`,
      `${PREFIX}/telemetry`, `${PREFIX}/status`, `${PREFIX}/ack`
    ]);
  });
  client.on('error', e => console.error('MQTT :', e.message));
  client.on('message', async (topic, payload) => {
    try {
      const parts = topic.slice(PREFIX.length + 1).split('/');
      const deviceId = parts.length === 2 ? parts[0] : 'esp32-01';
      const type = parts.length === 2 ? parts[1] : parts[0];
      const text = payload.toString();
      if (type === 'telemetry') await onTelemetry(deviceId, JSON.parse(text));
      else if (type === 'status') await onStatus(deviceId, text);
      else console.log('ACK', deviceId, text);
    } catch (e) { console.error('Message MQTT ignoré :', e.message); }
  });
};

exports.sendCommand = (deviceId, body) => {
  if (!client || !client.connected) return false;
  client.publish(`${PREFIX}/${deviceId}/cmd`, JSON.stringify(body));
  client.publish(`${PREFIX}/command`, JSON.stringify(body));
  return true;
};