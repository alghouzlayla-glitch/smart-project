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

### Travaux déjà réalisés (Pôle IoT / Simulation)
- **Dépôt GitHub :** Structure principale (`smart-project`) créée et poussée sur la branche `main`.
- **Firmware ESP32 (`esp32/src/main.ino`) :** Code complet intégrant la lecture simulée/réelle, la gestion des 3 LEDs d'état locales (Verte < 50%, Orange 50–79%, Rouge >= 80%) et la communication MQTT.
- **Validation Wokwi :** Simulation testée et validée avec publication périodique des données JSON.
- **Broker MQTT local :** Fichier `esp32/mosquitto.conf` créé et testé.
- **Test Last Will (LWT) :** Passage automatique du statut à `online` au démarrage et à `offline` lors de la coupure vérifié.
- **Documentation :** Captures des tests (`wokwi.png` et `terminal.mosquito.png`) ajoutées dans le dossier `documentation/`.

### Prochaines étapes
- **Backend, Base de données et Frontend :** Développement de l'API Node.js/Express, des modèles MongoDB, de l'authentification JWT/bcrypt et de l'interface React.
- **Intégration matérielle (Phase finale) :** Câblage physique de l'ESP32, du capteur ultrason HC-SR04 et des LEDs, puis passage en mode réel (`SIMULATION_MODE = false`).

---

## Architecture technique

1. **Objet connecté (Couche 1) :** ESP32, capteur ultrason HC-SR04 (ou mode simulation), 3 LEDs d'état locales (Verte, Orange, Rouge) et 1 LED commandée à distance.
2. **Communication (Couche 2) :** Protocole MQTT (HiveMQ Cloud TLS port `8883` ou Mosquitto) avec gestion du Last Will and Testament (LWT).
3. **Backend (Couche 3) :** Node.js / Express + `MQTT.js`, API REST/JSON, authentification JWT/bcrypt, gestion des rôles (`ADMIN` / `USER`).
4. **Persistance (Couche 4) :** MongoDB (collections, index temporels, pipelines d'agrégation).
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

### Exemple de payload JSON (Télémétrie)

```json
{
  "deviceId": "BIN_01",
  "timestamp": 120,
  "source": "simulated",
  "fillLevel": 65,
  "alert": "WARNING",
  "remoteLed": "OFF"
}
```
Note : `source` vaut `"simulated"` sur Wokwi ou `"real"` avec le capteur HC-SR04 physique (configurable via `#define SIMULATION_MODE` dans `esp32/src/main.ino`).

---

## Structure du dépôt

```text
smart-project/
├── esp32/           # Firmware ESP32 (src/main.ino), mosquitto.conf et documentation matérielle
├── backend/         # API Node.js/Express, client MQTT, auth JWT/bcrypt et services
├── frontend/        # Application React (dashboard temps réel, alertes, commandes)
├── database/        # Modèles MongoDB, indexation, seed.js et documentation
├── documentation/   # Rapports, diagrammes et captures (wokwi.png, terminal.mosquito.png)
└── README.md
```
---

## Simulation Wokwi
- Lien de la simulation : [Ouvrir le projet sur Wokwi](https://wokwi.com/projects/483750469898719233)

---

## Commandes de test rapides (MQTT / Wokwi)

1. **Lancer le broker Mosquitto local :**
   ```bash
   mosquitto -c esp32/mosquitto.conf -v
   ```
2. **Ecouter tous les messages du projet :**
   ```bash
   mosquitto_sub -h broker.hivemq.com -t "kit-esp32/13/A/team13/#" -v
   ```
3. **Tester une commande distante (allumer la LED) :**
   ```bash
   mosquitto_pub -h broker.hivemq.com -t "kit-esp32/13/A/team13/command" -m "ON"
   ```
4. **Lancer la simulation sur Wokwi** avec `esp32/src/main.ino` et vérifier que le topic `status` passe à `online`, puis à `offline` lors de l'arrêt.

---

## Sécurité et rôles

- **Variables sensibles :** Aucun mot de passe, secret JWT ou identifiant MQTT ne doit être envoyé sur Git. Utiliser un fichier `.env` local basé sur `.env.example`.
- **Rôles applicatifs :**
  - `ADMIN` : Gestion des utilisateurs, configuration et envoi de commandes distantes.
  - `USER` : Consultation des mesures, graphiques et alertes.
````[cite: 1]



