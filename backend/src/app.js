const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/crud'));
app.use('/api', require('./routes/data'));

app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ error: 'Existe déjà' });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Identifiant invalide' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

module.exports = app;