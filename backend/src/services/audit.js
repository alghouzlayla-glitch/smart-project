const { Audit } = require('../models');

module.exports = (req, action) =>
  Audit.create({ email: req.user.email, action, createdAt: new Date() });