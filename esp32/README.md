# Module ESP32 — Smart Waste Management (Sujet 13, Équipe A)

Ce dossier contient le firmware C++ de l'objet connecté (`src/main.ino`) ainsi que la configuration du broker MQTT local sécurisé (`mosquitto.conf`).

## Câblage matériel (Broches ESP32)

| Composant | Broche ESP32 | Rôle |
| --- | --- | --- |
| Capteur HC-SR04 (TRIG) | GPIO 5 | Déclenchement de la mesure ultrasonique |
| Capteur HC-SR04 (ECHO) | GPIO 18 | Réception de l'écho ultrasonique |
| LED Verte | GPIO 25 | État local : niveau inférieur à 50 % (NORMAL) |
| LED Orange | GPIO 26 | État local : niveau entre 50 % et 79 % (WARNING) |
| LED Rouge | GPIO 27 | État local : niveau supérieur ou égal à 80 % (CRITICAL) |
| LED Distante | GPIO 32 | Actionneur piloté à distance via MQTT (ON / OFF) |

Note : Dans `src/main.ino`, la constante `#define SIMULATION_MODE` permet de basculer entre le mode simulation (`true`, utilisé sur Wokwi) et le mode réel (`false`, avec le capteur HC-SR04 physique).

## Topics MQTT et format JSON

Préfixe officiel : `kit-esp32/13/A/team13/`

| Topic | Direction | Rôle |
| --- | --- | --- |
| `kit-esp32/13/A/team13/telemetry` | ESP32 -> Broker -> Backend | Envoi périodique du JSON de mesure |
| `kit-esp32/13/A/team13/status` | ESP32 -> Broker -> Backend | Statut de connexion (`online` / `offline` via Last Will LWT) |
| `kit-esp32/13/A/team13/command` | Backend -> Broker -> ESP32 | Commande distante de la LED sur GPIO 32 (`ON` / `OFF`) |

Exemple de payload JSON envoyé sur `telemetry` :

```json
{
  "deviceId": "BIN_01",
  "timestamp": 120,
  "source": "simulated",
  "fillLevel": 65,
  "alert": "WARNING",
  "remoteLed": "OFF"
}