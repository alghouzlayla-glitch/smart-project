#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

#define SIMULATION_MODE true  


const char* ssid = "Wokwi-GUEST";
const char* password = "";

const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;
const char* mqtt_user = "";     
const char* mqtt_pass = "";     


const char* device_id = "BIN_01";
const char* topic_telemetry = "kit-esp32/13/A/team13/telemetry";
const char* topic_status    = "kit-esp32/13/A/team13/status";
const char* topic_command   = "kit-esp32/13/A/team13/command";

// Broches ESP32
const int TRIG_PIN   = 5;
const int ECHO_PIN   = 18;
const int LED_GREEN  = 25;
const int LED_ORANGE = 26;
const int LED_RED    = 27;
const int LED_REMOTE = 32; // LED commandée à distance depuis le Backend/React

// Paramètres de la poubelle (en cm)
const float BIN_HEIGHT_CM = 100.0;

WiFiClient espClient;
PubSubClient client(espClient);

unsigned long lastMsg = 0;
int simFillLevel = 20;
bool remoteLedOverride = false;

// ===================== CONNEXION WI-FI =====================
void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("Connexion au Wi-Fi : ");
  Serial.println(ssid);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWi-Fi connecté ! IP : " + WiFi.localIP().toString());
}

// ===================== RÉCEPTION COMMANDE DISTANTE =====================
void callback(char* topic, byte* payload, unsigned int length) {
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  message.trim();
  Serial.print("Commande reçue [");
  Serial.print(topic);
  Serial.print("] : ");
  Serial.println(message);

  // Accepte soit "ON"/"OFF", soit un JSON {"led":"ON"} ou {"led":"OFF"}
  String cmd = message;
  cmd.toUpperCase();

  if (cmd == "ON" || message.indexOf("\"ON\"") != -1 || message.indexOf("\"on\"") != -1) {
    digitalWrite(LED_REMOTE, HIGH);
    remoteLedOverride = true;
    Serial.println("-> LED distante ALLUMÉE");
  } else if (cmd == "OFF" || message.indexOf("\"OFF\"") != -1 || message.indexOf("\"off\"") != -1) {
    digitalWrite(LED_REMOTE, LOW);
    remoteLedOverride = false;
    Serial.println("-> LED distante ÉTEINTE");
  }
}

// ===================== RECONNEXION MQTT + LWT =====================
void reconnect() {
  while (!client.connected()) {
    Serial.print("Connexion au broker MQTT...");
    String clientId = "ESP32-Team13A-" + String(random(0xffff), HEX);

    // Last Will Testament (LWT) : publie "offline" en cas de coupure brutale
    bool connected;
    if (strlen(mqtt_user) > 0) {
      connected = client.connect(clientId.c_str(), mqtt_user, mqtt_pass, topic_status, 1, true, "offline");
    } else {
      connected = client.connect(clientId.c_str(), topic_status, 1, true, "offline");
    }

    if (connected) {
      Serial.println(" connecté !");
      client.publish(topic_status, "online", true);
      client.subscribe(topic_command);
      Serial.print("Abonné à : ");
      Serial.println(topic_command);
    } else {
      Serial.print(" échec, rc=");
      Serial.print(client.state());
      Serial.println(" -> nouvelle tentative dans 5s");
      delay(5000);
    }
  }
}

// ===================== MESURE REMPLISSAGE =====================
int readFillLevel() {
  if (SIMULATION_MODE) {
    simFillLevel += random(5, 15);
    if (simFillLevel > 100) simFillLevel = 10;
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
    int level = (int)(((BIN_HEIGHT_CM - distance) / BIN_HEIGHT_CM) * 100.0);
    return constrain(level, 0, 100);
  }
}

// ===================== GESTION DES LEDs LOCALES =====================
String updateStatusLEDs(int fillLevel) {
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_ORANGE, LOW);
  digitalWrite(LED_RED, LOW);

  if (fillLevel < 50) {
    digitalWrite(LED_GREEN, HIGH);
    return "NORMAL";
  } else if (fillLevel < 80) {
    digitalWrite(LED_ORANGE, HIGH);
    return "WARNING";
  } else {
    digitalWrite(LED_RED, HIGH);
    return "CRITICAL";
  }
}


void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_ORANGE, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(LED_REMOTE, OUTPUT);

  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  unsigned long now = millis();
  if (now - lastMsg > 5000) { // Envoi toutes les 5 secondes
    lastMsg = now;

    int fillLevel = readFillLevel();
    String alertStatus = updateStatusLEDs(fillLevel);

    
    StaticJsonDocument<256> doc;
    doc["deviceId"] = device_id;
    doc["timestamp"] = now / 1000;
    doc["source"] = SIMULATION_MODE ? "simulated" : "real";
    doc["fillLevel"] = fillLevel;
    doc["alert"] = alertStatus;
    doc["remoteLed"] = remoteLedOverride ? "ON" : "OFF";

    char buffer[256];
    serializeJson(doc, buffer);

    Serial.print("Publication [");
    Serial.print(topic_telemetry);
    Serial.print("] : ");
    Serial.println(buffer);

    client.publish(topic_telemetry, buffer);
  }
}