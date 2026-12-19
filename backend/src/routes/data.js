const r = require('express').Router();
const { auth, requireRole } = require('../middleware/auth');
const { Bin, Device, Alert, Command, Emptying, Zone, User, Audit, Measurement } = require('../models');
const { zoneIdsFor, zoneFilter } = require('../services/access');
const audit = require('../services/audit');
const { sendCommand } = require('../mqtt/client');

const admin = requireRole('ADMIN');
const own = req => (req.user.role === 'ADMIN' ? {} : { email: req.user.email });

// Mesures d'une poubelle (graphique)
r.get('/measurements', auth, async (req, res) => {
  const { binId, from } = req.query;
  if (typeof binId !== 'string') return res.status(400).json({ error: 'binId manquant' });
  const ids = await zoneIdsFor(req.user);
  const bin = await Bin.findOne({ binId, ...zoneFilter(ids) }).lean();
  if (!bin) return res.status(403).json({ error: 'Accès interdit' });
  const since = from ? new Date(from) : new Date(Date.now() - 24 * 3600000);
  if (isNaN(since)) return res.status(400).json({ error: 'Date invalide' });
  const data = await Measurement.find({ 'meta.binId': binId, timestamp: { $gte: since } })
    .sort({ timestamp: 1 }).limit(1000).lean();
  res.json(data.map(m => ({ timestamp: m.timestamp, fillLevel: m.fillLevel, source: m.source })));
});

// Alertes visibles par l'utilisateur
r.get('/alerts', auth, async (req, res) => {
  const ids = await zoneIdsFor(req.user);
  const bins = await Bin.find(zoneFilter(ids)).lean();
  const devices = await Device.find(zoneFilter(ids)).lean();
  const keys = [...bins.map(b => b.binId), ...devices.map(d => d.deviceId)];
  res.json(await Alert.find({ binId: { $in: keys } }).sort({ createdAt: -1 }).limit(50).lean());
});

// Priorité des tournées : 0,6 remplissage + 0,25 vitesse + 0,15 temps depuis le vidage
r.get('/priority', auth, async (req, res) => {
  const ids = await zoneIdsFor(req.user);
  const bins = await Bin.find(zoneFilter(ids)).lean();
  const now = Date.now();
  const out = [];
  for (const b of bins) {
    const ms = await Measurement.find({
      'meta.binId': b.binId, timestamp: { $gte: new Date(now - 3 * 3600000) }
    }).sort({ timestamp: 1 }).lean();
    let rate = 0;
    if (ms.length > 1) {
      const hours = (ms[ms.length - 1].timestamp - ms[0].timestamp) / 3600000;
      if (hours > 0) rate = (ms[ms.length - 1].fillLevel - ms[0].fillLevel) / hours;
    }
    rate = Math.min(Math.max(rate / 20, 0), 1);            // 20 % par heure = 1
    const age = Math.min((now - new Date(b.lastEmptiedAt || 0)) / 3600000 / 48, 1); // 48 h = 1
    const score = 0.6 * (b.fillLevel / 100) + 0.25 * rate + 0.15 * age;
    out.push({ binId: b.binId, score: Math.round(score * 100) / 100 });
  }
  res.json(out.sort((a, b) => b.score - a.score));
});

// Historiques
r.get('/commands', auth, async (req, res) =>
  res.json(await Command.find(own(req)).sort({ createdAt: -1 }).limit(50).lean()));
r.get('/emptyings', auth, async (req, res) =>
  res.json(await Emptying.find(own(req)).sort({ createdAt: -1 }).limit(50).lean()));

// Statistiques par zone (pipeline d'agrégation) : ADMIN
r.get('/stats/zones', auth, admin, async (req, res) => {
  const rows = await Bin.aggregate([
    { $match: { zoneId: { $exists: true } } },
    { $group: { _id: '$zoneId', bins: { $sum: 1 }, avgFill: { $avg: '$fillLevel' } } }
  ]);
  const out = [];
  for (const row of rows) {
    const z = await Zone.findById(row._id).lean();
    out.push({
      zone: z ? z.name : '?', bins: row.bins, avgFill: Math.round(row.avgFill),
      emptyings: await Emptying.countDocuments({ zoneId: row._id })
    });
  }
  res.json(out);
});

// Journal d'audit : ADMIN
r.get('/audit', auth, admin, async (req, res) =>
  res.json(await Audit.find().sort({ createdAt: -1 }).limit(50).lean()));

// Préférences de l'utilisateur connecté
r.get('/me', auth, async (req, res) => {
  const u = await User.findById(req.user.id).lean();
  res.json((u && u.prefs) || { alertsEnabled: true });
});
r.put('/me', auth, async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $set: { prefs: { alertsEnabled: !!req.body.alertsEnabled } } });
  res.json({ ok: true });
});

// Enregistrer un vidage
r.post('/bins/:id/empty', auth, async (req, res) => {
  const ids = await zoneIdsFor(req.user);
  const bin = await Bin.findOne({ _id: req.params.id, ...zoneFilter(ids) }).lean();
  if (!bin) return res.status(403).json({ error: 'Accès interdit' });
  await Bin.updateOne({ _id: bin._id }, { fillLevel: 0, lastEmptiedAt: new Date() });
  await Emptying.create({ binId: bin.binId, zoneId: bin.zoneId, email: req.user.email, createdAt: new Date() });
  if (bin.deviceId) sendCommand(bin.deviceId, { reset: bin.binId });
  await audit(req, `Vidage ${bin.binId}`);
  res.json({ ok: true });
});

// Commande LED
r.post('/devices/:deviceId/command', auth, async (req, res) => {
  const { led } = req.body;
  if (!['on', 'off'].includes(led)) return res.status(400).json({ error: 'led doit être on ou off' });
  const ids = await zoneIdsFor(req.user);
  const dev = await Device.findOne({ deviceId: req.params.deviceId, ...zoneFilter(ids) }).lean();
  if (!dev) return res.status(403).json({ error: 'Accès interdit' });
  await Command.create({ deviceId: dev.deviceId, led, email: req.user.email, createdAt: new Date() });
  await audit(req, `Commande LED ${led} sur ${dev.deviceId}`);
  if (!sendCommand(dev.deviceId, { led })) return res.status(503).json({ error: 'MQTT indisponible' });
  res.json({ ok: true });
});

module.exports = r;