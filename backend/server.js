require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const mqttClient = require('./src/mqtt/client');

connectDB()
  .then(() => {
    mqttClient.start();
    app.listen(process.env.PORT || 3000,
      () => console.log('Serveur sur le port ' + (process.env.PORT || 3000)));
  })
  .catch(err => console.error('Erreur MongoDB :', err.message));
