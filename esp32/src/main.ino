#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ===================== CONFIGURATION WI-FI & MQTT =====================
const char* ssid        = "TON_WIFI";           
const char* password    = "TON_MDP_WIFI";        

const char* mqtt_server = "TON_IP_BROKER";  
const int   mqtt_port   = 1883;
const char* mqtt_user   = "esp32_bin01";     
const char* mqtt_pass   = "TON_MDP_ESP32";       

const char* device_id       = "BIN_01";
const char* topic_telemetry = "kit-esp32/13/A/team13/telemetry";
const char* topic_status    = "kit-esp32/13/A/team13/status";
const char* topic_command   = "kit-esp32/13/A/team13/command";

// ===================== BROCHES RÉELLES ESP32 =====================
const int LCD_SDA    = 25;
const int LCD_SCL    = 26;

const int TRIG_PIN   = 12;
const int ECHO_PIN   = 13;

const int LED_GREEN  = 19;
const int LED_ORANGE = 21;
const int LED_RED    = 22;
const int LED_BLUE   = 23;  // LED commandée à distance depuis le Backend/React

const int BUZZER_PIN = 18;

// ===================== PARAMÈTRES =====================
const float HAUTEUR_POUBELLE_CM        = 25.0;
const unsigned long MEASURE_INTERVAL   = 200;
const unsigned long MQTT_SEND_INTERVAL = 2000; // Envoi MQTT toutes les 2 secondes

LiquidCrystal_I2C lcd(0x27, 16, 2);
WiFiClient espClient;
PubSubClient client(espClient);

bool blueLedState = false;
unsigned long lastMeasureTime = 0;
unsigned long lastMqttTime = 0;

String etatActuel = "VERT";
String dernierEtatAffiche = "";
int dernierPourcent = -1;
int compteurVert = 0;

// ===================== CONNEXION WI-FI (CORRIGÉE) =====================
void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("Connexion au Wi-Fi : ");
  Serial.println(ssid);

  WiFi.mode(WIFI_STA);
  WiFi.disconnect(true);
  delay(1000);
  WiFi.begin(ssid, password);

  int essais = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    essais++;
    if (essais % 20 == 0) {
      Serial.print(" [code=");
      Serial.print(WiFi.status());
      Serial.println("]");
    }
  }
  Serial.println("\nWi-Fi connecté ! IP : " + WiFi.localIP().toString());
}

// ===================== RÉCEPTION COMMANDE DISTANTE (LED BLEUE) =====================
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

  String cmd = message;
  cmd.toUpperCase();

  if (cmd == "ON" || message.indexOf("\"ON\"") != -1 || message.indexOf("\"on\"") != -1) {
    blueLedState = true;
    digitalWrite(LED_BLUE, HIGH);
    Serial.println("-> LED Bleue (D23) ALLUMÉE");
  } else if (cmd == "OFF" || message.indexOf("\"OFF\"") != -1 || message.indexOf("\"off\"") != -1) {
    blueLedState = false;
    digitalWrite(LED_BLUE, LOW);
    Serial.println("-> LED Bleue (D23) ÉTEINTE");
  }
}

// ===================== RECONNEXION MQTT + LWT =====================
void reconnect() {
  while (!client.connected()) {
    Serial.print("Connexion au broker MQTT...");
    String clientId = "ESP32-Team13A-" + String(random(0xffff), HEX);

    bool connected = client.connect(
      clientId.c_str(),
      mqtt_user,
      mqtt_pass,
      topic_status,
      1,
      true,
      "offline"
    );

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

void setup() {
  Serial.begin(115200);

  Wire.begin(LCD_SDA, LCD_SCL);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Smart Waste Init");

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_ORANGE, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(LED_BLUE, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_ORANGE, LOW);
  digitalWrite(LED_RED, LOW);
  digitalWrite(LED_BLUE, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Smart Waste Pret");
  delay(800);
  lcd.clear();
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  // Commande locale optionnelle via le Moniteur série (ON / OFF)
  if (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    cmd.toUpperCase();
    if (cmd == "ON") {
      blueLedState = true;
      digitalWrite(LED_BLUE, HIGH);
    } else if (cmd == "OFF") {
      blueLedState = false;
      digitalWrite(LED_BLUE, LOW);
    }
  }

  unsigned long now = millis();
  if (now - lastMeasureTime >= MEASURE_INTERVAL) {
    lastMeasureTime = now;

    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    long duration = pulseIn(ECHO_PIN, HIGH, 20000);
    if (duration == 0) return;

    float distance = duration * 0.034 / 2.0;
    if (distance < 1.0 || distance > 200.0) return;

    float niveauRempli = HAUTEUR_POUBELLE_CM - distance;
    if (niveauRempli < 0) niveauRempli = 0;
    if (niveauRempli > HAUTEUR_POUBELLE_CM) niveauRempli = HAUTEUR_POUBELLE_CM;

    int pourcentage = (int)((niveauRempli / HAUTEUR_POUBELLE_CM) * 100.0);

    // Logique de seuils + compteur anti-retour au vert par erreur
    if (etatActuel == "VERT") {
      compteurVert = 0;
      if (distance <= 7.0) {
        etatActuel = "PLEINE !";
        tone(BUZZER_PIN, 2000, 150);
      } else if (distance <= 14.0) {
        etatActuel = "JAUNE";
      }
    } else if (etatActuel == "JAUNE") {
      if (distance <= 7.0) {
        compteurVert = 0;
        etatActuel = "PLEINE !";
        tone(BUZZER_PIN, 2000, 150);
      } else if (distance > 17.0) {
        compteurVert++;
        if (compteurVert >= 5) {
          etatActuel = "VERT";
          compteurVert = 0;
        }
      } else {
        compteurVert = 0;
      }
    } else if (etatActuel == "PLEINE !") {
      if (distance > 17.0) {
        compteurVert++;
        if (compteurVert >= 5) {
          etatActuel = "VERT";
          compteurVert = 0;
        }
      } else if (distance > 8.5) {
        compteurVert = 0;
        etatActuel = "JAUNE";
      } else {
        compteurVert = 0;
      }
    }

    digitalWrite(LED_GREEN, etatActuel == "VERT" ? HIGH : LOW);
    digitalWrite(LED_ORANGE, etatActuel == "JAUNE" ? HIGH : LOW);
    digitalWrite(LED_RED, etatActuel == "PLEINE !" ? HIGH : LOW);

    if (etatActuel != dernierEtatAffiche || pourcentage != dernierPourcent) {
      dernierEtatAffiche = etatActuel;
      dernierPourcent = pourcentage;
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Rempli: ");
      lcd.print(pourcentage);
      lcd.print(" %");
      lcd.setCursor(0, 1);
      lcd.print(etatActuel);
    }

    // Publication MQTT vers Mosquitto & le Backend toutes les 2 secondes
    if (now - lastMqttTime >= MQTT_SEND_INTERVAL) {
      lastMqttTime = now;

      String alertStatus = "NORMAL";
      if (etatActuel == "JAUNE") alertStatus = "WARNING";
      else if (etatActuel == "PLEINE !") alertStatus = "CRITICAL";

      StaticJsonDocument<256> doc;
      doc["deviceId"]  = device_id;
      doc["timestamp"] = now / 1000;
      doc["source"]    = "real";
      doc["fillLevel"] = pourcentage;
      doc["alert"]     = alertStatus;
      doc["remoteLed"] = blueLedState ? "ON" : "OFF";

      char buffer[256];
      serializeJson(doc, buffer);

      Serial.print("MQTT -> ");
      Serial.println(buffer);
      client.publish(topic_telemetry, buffer);
    }
  }
}