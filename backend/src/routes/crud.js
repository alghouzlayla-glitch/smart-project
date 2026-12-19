const r = require('express').Router();
const { auth, requireRole } = require('../middleware/auth');
const c = require('../controllers/crud');

const admin = requireRole('ADMIN');

for (const name of ['bins', 'zones', 'devices', 'users']) {
  // Poubelles et ESP32 : lisibles par tous (filtrés par zone). Le reste : ADMIN.
  const readers = (name === 'bins' || name === 'devices') ? [auth] : [auth, admin];
  r.get('/' + name, ...readers, c.list(name));
  r.post('/' + name, auth, admin, c.create(name));
  r.put('/' + name + '/:id', auth, admin, c.update(name));
  r.delete('/' + name + '/:id', auth, admin, c.remove(name));
}

module.exports = r;