#include <WiFi.h>
#include <PubSubClient.h>

// --- 1. CONFIGURATION RÉSEAU & MQTT ---
const char* ssid        = "Wokwi-GUEST";      // Remplace par ton Wi-Fi pour la carte réelle
const char* password    = "";                 // Mot de passe Wi-Fi
const char* mqtt_server = "broker.hivemq.com"; // Ou l'IP locale de ton PC (Mosquitto)

// --- 2. BROCHES MATÉRIELLES (ESP32) ---
const int TRIG_PIN   = 12; // Capteur Ultrason HC-SR04 (Trig)
const int ECHO_PIN   = 14; // Capteur Ultrason HC-SR04 (Echo)
const int LED_VERTE  = 2;  // Niveau OK (< 50%)
const int LED_ORANGE = 4;  // Niveau Moyen (50% - 79%)
const int LED_ROUGE  = 5;  // Alerte Pleine (>= 80%)

// --- 3. IDENTIFIANTS & TOPICS MQTT (Sujet 13) ---
const char* bin_id          = "BIN_01";
const char* topic_telemetry = "fstt/smartwaste/bin01/telemetry";
const char* topic_status    = "fstt/smartwaste/bin01/status";

// Mode simulation : true = simule le remplissage sans capteur | false = lit le capteur HC-SR04
const bool SIMULATION_MODE = true;
const float BIN_HEIGHT_CM  = 30.0; // Hauteur totale de la poubelle en cm

WiFiClient espClient;
PubSubClient client(espClient);
int simFillLevel = 0;

void setup_wifi() {
  Serial.print("Connexion WiFi...");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" OK !");
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Connexion MQTT...");
    // Last Will (LWT) : publie "offline" automatiquement en cas de coupure
    if (client.connect("ESP32_SmartWaste_01", topic_status, 1, true, "offline")) {
      Serial.println(" OK !");
      client.publish(topic_status, "online", true);
    } else {
      Serial.print(" Erreur rc=");
      Serial.println(client.state());
      delay(3000);
    }
  }
}

int getFillPercentage() {
  if (SIMULATION_MODE) {
    simFillLevel += 15;
    if (simFillLevel > 100) simFillLevel = 0;
    return simFillLevel;
  } else {
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    long duration = pulseIn(ECHO_PIN, HIGH, 30000);
    float distance = duration * 0.034 / 2.0;
    if (distance <= 0 || distance > BIN_HEIGHT_CM) return 0;

    int pct = (int)(((BIN_HEIGHT_CM - distance) / BIN_HEIGHT_CM) * 100.0);
    return constrain(pct, 0, 100);
  }
}

void updateLEDs(int level) {
  digitalWrite(LED_VERTE,  level < 50 ? HIGH : LOW);
  digitalWrite(LED_ORANGE, (level >= 50 && level < 80) ? HIGH : LOW);
  digitalWrite(LED_ROUGE,  level >= 80 ? HIGH : LOW);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_VERTE, OUTPUT);
  pinMode(LED_ORANGE, OUTPUT);
  pinMode(LED_ROUGE, OUTPUT);

  setup_wifi();
  client.setServer(mqtt_server, 1883);
}

void loop() {
  if (!client.connected()) reconnect();
  client.loop();

  int fillLevel = getFillPercentage();
  updateLEDs(fillLevel);

  String payload = "{\"binId\":\"" + String(bin_id) + 
                   "\",\"fillLevel\":" + String(fillLevel) + 
                   ",\"alert\":" + String(fillLevel >= 80 ? "true" : "false") + "}";

  Serial.println("MQTT -> " + payload);
  client.publish(topic_telemetry, payload.c_str());

  delay(4000);
}