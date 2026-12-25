# Smart Waste Management — Sujet 13 (Equipe A / team13)

Système IoT complet de gestion intelligente des déchets urbains développé dans le cadre du mini-projet IoT avec ESP32 (FST Tanger). Il permet de surveiller en temps réel le taux de remplissage des poubelles, de détecter les anomalies et pannes réseau (Last Will LWT), de piloter une LED à distance et d'optimiser l'ordre de priorité des tournées de collecte.

---

## Equipe et répartition des rôles

- **Sujet :** 13 — Smart Waste Management
- **Equipe :** Equipe A (`team13`)

| Rôle | Responsabilités |
| :--- | :--- |
| **Membre 1 (IoT / Embarqué)** | Firmware ESP32, capteurs et actionneurs, simulation Wokwi, broker MQTT, Last Will (LWT) et documentation matérielle. |
| **Membre 2 (Full-Stack / Data)** | Backend Node.js/Express, API REST sécurisée (JWT/bcrypt), base de données MongoDB, Frontend React et dashboard temps réel. |

---

## Etat d'avancement actuel

### Travaux réalisés (Pôle IoT / Matériel réel & Simulation — Membre 1)
- **Dépôt GitHub :** Structure principale (`smart-project`) créée et poussée sur la branche `main`.
- **Firmware ESP32 (`esp32/src/main.ino`) :** Code complet intégrant la lecture simulée/réelle, la gestion des 3 LEDs d'état locales (Verte < 50%, Orange 50–79%, Rouge >= 80%), le buzzer, l'écran LCD I2C et la communication MQTT.
- **Validation Wokwi :** Simulation testée et validée avec publication périodique des données JSON (`source: "simulated"`).
- **Broker MQTT local :** Fichier `esp32/mosquitto.conf` créé, configuré et testé sur le réseau local (`10.213.146.121:1883`).
- **Test Last Will (LWT) :** Passage automatique du statut à `online` au démarrage et à `offline` lors de la coupure vérifié.
- **Validation sur matériel réel (ESP32 physique) :**
  - **Câblage complet :** Capteur ultrason HC-SR04 (`TRIG`: D12, `ECHO`: D13), écran LCD I2C (`SDA`: 25, `SCL`: 26), LEDs d'état locales, buzzer et LED bleue commandée à distance (`D23`).
  - **Téléversement & Réseau :** Configuration Arduino IDE (`Upload Speed: 115200`, `Flash Mode: DIO`), connexion au Wi-Fi local (`Layla`) et au broker Mosquitto local (`10.213.146.121:1883`).
  - **Télémétrie réelle :** Publication toutes les 2 secondes des vraies mesures (`deviceId: "esp32-01"`, `source: "real"`, `fillLevel`, `alert`, `remoteLed`) sur `kit-esp32/13/A/team13/telemetry`.
- **Documentation visuelle (`documentation/`) :**
  - Captures initiales : `wokwi.png`, `wokwi-on-off.png`, `terminal.mosquito.png`, `mosquitto-on-off.png`, `mongo-collections.png`, `mongo-indexes.png`, `mongo-timeseries-ttl.png`, `mongo-unique-email.png`.
  - **Nouvelles captures d'intégration ajoutées :**
    - `esp32-serial-mqtt.png` : Moniteur Série Arduino IDE (connexion Wi-Fi/MQTT et envoi des trames `source: "real"`).
    - `backend-start.png` : Terminal Node.js (`MongoDB connecté`, `Serveur sur le port 3000`, `MQTT connecté`).
    - `mongo-measurements-real.png` : Collection `measurements` dans MongoDB Compass filtrée sur `{"source": "real"}`.
    - `postman-login.png`, `postman-bins.png`, `postman-led.png` : Tests des routes API (`200 OK`, JWT, données réelles et commande LED).
    - `dashboard-online.png`, `dashboard-alert.png`, `dashboard-history.png` : Dashboard React en temps réel (`esp32-01 : online`, `BIN-01 (real)`, alerte `> 80 %` et graphique historique).

### Travaux réalisés (Pôle Backend / Base de données — Membre 2)
- **Backend Node.js / Express :**
  - Création et configuration du serveur Express (modules : config, contrôleurs, modèles, middleware, routes et services).
  - Connexion à MongoDB avec Mongoose (`mongodb://127.0.0.1:27017/smartwaste`).
  - Routes API REST pour les zones, poubelles, dispositifs, utilisateurs, mesures, alertes, commandes, vidages, statistiques, priorités et audit.
- **Authentification et sécurité :**
  - Authentification avec JWT, hachage bcrypt, gestion des rôles `ADMIN` et `USER` et protection des routes.
- **Base de données MongoDB :**
  - Collections : `users`, `zones`, `devices`, `bins`, `measurements` (Time Series, TTL 90 jours), `alerts`, `commands`, `emptyings` et `auditlogs`.
  - Index uniques sur `users.email` (testé avec `E11000 duplicate key`) et `bins.binId`.
- **Intégration MQTT côté Backend (`backend/src/mqtt/client.js`) :**
  - Abonnement aux topics avec et sans `deviceId` (`.../telemetry`, `.../status`, `.../ack`).
  - Enregistrement automatique des vraies mesures (`source: "real"`) dans `measurements` avec `binId: "BIN-01"` par défaut.
  - Mise à jour automatique du statut `esp32-01` à `online` et génération des alertes lors du dépassement de seuil (`>= 80 %`).
  - Envoi des commandes distantes vers `kit-esp32/13/A/team13/command` (et `.../esp32-01/cmd`).

### Travaux réalisés (Pôle Frontend — Membre 2)
- Application React + Vite connectée à l'API backend.
- Pages : Connexion, Tableau de bord temps réel, Historique avec graphiques, Statistiques par zone, Administration (CRUD) et Préférences.
- Gestion complète de l'affichage selon les rôles `ADMIN` (accès complet) et `USER` (`Tableau de bord`, `Historique`, `Préférences`).

### Tests et validations réalisés (Système complet)
- ✅ **Chaîne complète validée en temps réel :** ESP32 physique → Mosquitto → Backend Node.js → MongoDB (`source: "real"`) → Dashboard React (`esp32-01 : online`).
- ✅ **Tests API Postman :** `Login`, `Get Bins`, `Get Measurements` et `Control LED` (`200 OK`).
- ✅ **Tests rôles `ADMIN` et `USER` :** Vérification du masquage des onglets d'administration et des accès sur le frontend et l'API.
- ✅ **Tests matériels :** Lecture HC-SR04, mise à jour en direct de `BIN-01 (real)` et du graphique d'historique, commande LED bleue (`D23`).
- ✅ **Build Frontend :** `npm run lint` (0 erreur) et `npm run build` (réussi).



---

## Architecture technique

1. **Objet connecté (Couche 1) :** ESP32 physique, capteur ultrason HC-SR04, écran LCD I2C, 3 LEDs d'état locales (Verte, Jaune, Rouge), buzzer et 1 LED bleue commandée à distance (`D23`).
2. **Communication (Couche 2) :** Protocole MQTT via Mosquitto local (port `1883`) ou HiveMQ avec gestion du Last Will and Testament (LWT).
3. **Backend (Couche 3) :** Node.js / Express + `MQTT.js`, API REST/JSON, authentification JWT/bcrypt, gestion des rôles (`ADMIN` / `USER`).
4. **Persistance (Couche 4) :** MongoDB (collection Time Series `measurements`, TTL 90 jours, index uniques).
5. **Frontend (Couche 5) :** React responsive, tableau de bord temps réel, graphiques historiques, alertes et commandes distantes.

---

## Conventions MQTT et format JSON

### Topics officiels (Sujet 13 · Equipe A)
Préfixe obligatoire : `kit-esp32/13/A/team13/...`

| Topic MQTT | Direction | Rôle |
| :--- | :--- | :--- |
| `kit-esp32/13/A/team13/telemetry` | ESP32 -> Broker -> Backend | Publication périodique des mesures (taux de remplissage, alerte, mode). |
| `kit-esp32/13/A/team13/status` | ESP32 -> Broker -> Backend | Etat de connexion (`online` / `offline` via Last Will LWT). |
| `kit-esp32/13/A/team13/command` | Backend -> Broker -> ESP32 | Commande distante de la LED physique (`ON` / `OFF` ou `{"led":"ON"}`). |

### Exemple de payload JSON (Télémétrie réelle)

```json
{
  "deviceId": "esp32-01",
  "timestamp": 252,
  "source": "real",
  "fillLevel": 18,
  "alert": "NORMAL",
  "remoteLed": "OFF"
} 
```

---

## Liens du projet (Démo & Simulation)

- **Vidéo de démonstration (Google Drive) :** [Voir la vidéo de démonstration](https://drive.google.com/file/d/1dungAvicbFmY-JFdZzwLoQPLbj576Udd/view?usp=sharing)
- **Simulation Wokwi :** [Ouvrir le projet sur Wokwi](https://wokwi.com/projects/483750469898719233)
