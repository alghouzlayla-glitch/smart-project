const bcrypt = require('bcrypt');
const models = require('../models');
const audit = require('../services/audit');
const { zoneIdsFor, zoneFilter } = require('../services/access');

const SPEC = {
  bins:    { model: 'Bin',    strings: ['binId', 'deviceId'], required: ['binId', 'zone'] },
  zones:   { model: 'Zone',   strings: ['name'],              required: ['name'] },
  devices: { model: 'Device', strings: ['deviceId'],          required: ['deviceId'] },
  users:   { model: 'User',   strings: ['email', 'role'],     required: ['email', 'password'] }
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Le site manipule des noms de zones, la base stocke des identifiants
async function decorate(items) {
  const zones = await models.Zone.find().lean();
  const names = Object.fromEntries(zones.map(z => [String(z._id), z.name]));
  return items.map(i => {
    const o = { ...i };
    delete o.password;
    if (i.zoneId) o.zone = names[String(i.zoneId)];
    if (i.zoneIds) o.zones = i.zoneIds.map(z => names[String(z)]).filter(Boolean).join(', ');
    return o;
  });
}

async function build(name, body, creating) {
  const spec = SPEC[name];
  const doc = {};
  for (const f of spec.strings) {
    if (body[f] === undefined) continue;
    if (typeof body[f] !== 'string' || !body[f].trim()) throw httpError(400, f + ' invalide');
    doc[f] = body[f].trim();
  }
  if (creating) {
    for (const f of spec.required) {
      if (!body[f]) throw httpError(400, f + ' obligatoire');
    }
  }
  if (name === 'bins' && body.threshold !== undefined) {
    doc.threshold = Number(body.threshold);
    if (!(doc.threshold >= 0 && doc.threshold <= 100)) throw httpError(400, 'Seuil invalide (0 à 100)');
  }
  if ((name === 'bins' || name === 'devices') && body.zone !== undefined) {
    const z = await models.Zone.findOne({ name: String(body.zone) }).lean();
    if (!z) throw httpError(400, 'Zone inconnue');
    doc.zoneId = z._id;
  }
  if (name === 'users') {
    if (doc.role && !['ADMIN', 'USER'].includes(doc.role)) throw httpError(400, 'Rôle invalide');
    if (body.password) doc.password = await bcrypt.hash(String(body.password), 10);
    if (body.zones !== undefined) {
      const wanted = String(body.zones).split(',').map(s => s.trim()).filter(Boolean);
      const zones = await models.Zone.find({ name: { $in: wanted } }).lean();
      doc.zoneIds = zones.map(z => z._id);
    }
  }
  if (creating) {
    if (name === 'bins') Object.assign(doc, { fillLevel: 0, source: 'simulated', lastEmptiedAt: new Date() });
    if (name === 'devices') doc.status = 'offline';
    if (name === 'users') doc.role = doc.role || 'USER';
  }
  return doc;
}

exports.list = name => async (req, res) => {
  const ids = await zoneIdsFor(req.user);
  const filter = (name === 'bins' || name === 'devices') ? zoneFilter(ids) : {};
  const items = await models[SPEC[name].model].find(filter).lean();
  res.json(await decorate(items));
};

exports.create = name => async (req, res) => {
  const doc = await build(name, req.body, true);
  const item = await models[SPEC[name].model].create(doc);
  await audit(req, `Création ${name} ${item._id}`);
  res.status(201).json((await decorate([item.toObject()]))[0]);
};

exports.update = name => async (req, res) => {
  const doc = await build(name, req.body, false);
  const item = await models[SPEC[name].model]
    .findByIdAndUpdate(req.params.id, { $set: doc }, { new: true }).lean();
  if (!item) throw httpError(404, 'Introuvable');
  await audit(req, `Modification ${name} ${req.params.id}`);
  res.json((await decorate([item]))[0]);
};

exports.remove = name => async (req, res) => {
  const item = await models[SPEC[name].model].findByIdAndDelete(req.params.id);
  if (!item) throw httpError(404, 'Introuvable');
  await audit(req, `Suppression ${name} ${req.params.id}`);
  res.status(204).end();
};