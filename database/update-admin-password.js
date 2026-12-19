const path = require('path');

const backendNodeModules = path.join(__dirname, '../backend/node_modules');

require(path.join(backendNodeModules, 'dotenv')).config({
    path: path.join(__dirname, '../backend/.env')
});

const mongoose = require(path.join(backendNodeModules, 'mongoose'));
const bcrypt = require(path.join(backendNodeModules, 'bcrypt'));

async function updateAdminPassword() {
    try {
        if (!process.env.ADMIN_PASSWORD) {
            throw new Error('ADMIN_PASSWORD est absent du fichier .env');
        }

        await mongoose.connect(process.env.MONGO_URI);

        const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);

        const result = await mongoose.connection.db.collection('users').updateOne(
            { email: 'admin@gmail.com' },
            { $set: { password: hash } }
        );

        if (result.matchedCount === 0) {
            console.log('Administrateur introuvable.');
        } else {
            console.log('Mot de passe administrateur mis à jour.');
        }

    } catch (error) {
        console.error('Erreur :', error.message);
    } finally {
        await mongoose.disconnect();
    }
}

updateAdminPassword();