const mongoose = require('mongoose');

const make = (name, collection) =>
  mongoose.model(name, new mongoose.Schema({}, { strict: false }), collection);

module.exports = {
  User: make('User', 'users'),
  Zone: make('Zone', 'zones'),
  Device: make('Device', 'devices'),
  Bin: make('Bin', 'bins'),
  Alert: make('Alert', 'alerts'),
  Command: make('Command', 'commands'),
  Emptying: make('Emptying', 'emptyings'),
  Measurement: make('Measurement', 'measurements'),
  Audit: make('Audit', 'auditlogs')
};