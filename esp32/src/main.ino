#include <ESP32Servo.h>

// Broches ESP32
const int TRIG_PIN   = 5;   // GPIO 5 (D5)
const int ECHO_PIN   = 18;  // GPIO 18 (D18)

const int LED_GREEN  = 19;  // GPIO 19 (D19) - NORMAL (< 50 %)
const int LED_ORANGE = 21;  // GPIO 21 (D21) - WARNING (50 % - 79 %)
const int LED_RED    = 22;  // GPIO 22 (D22) - CRITICAL (>= 80 %)
const int LED_BLUE   = 23;  // GPIO 23 (D23) - LED Bleue (ajoutée)
const int BUZZER_PIN = 15;  // GPIO 15 (D15) - Alerte sonore
const int PIR_PIN    = 34;  // GPIO 34 (D34) - Capteur de mouvement PIR
const int SERVO_PIN  = 35;  // GPIO 13 (D13) - Servomoteur SG90 / MG90S

// Paramètres
const float BIN_HEIGHT_CM = 30.0;            // Hauteur intérieure de ta poubelle (en cm)
const unsigned long LID_OPEN_TIME_MS = 3000; // Temps d'ouverture du couvercle (3 secondes)

Servo lidServo;
bool blueLedState = false;
bool lidIsOpen = false;
unsigned long lidOpenedAt = 0;

void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(PIR_PIN, INPUT);

  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_ORANGE, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(LED_BLUE, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  // Tout éteindre au démarrage
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_ORANGE, LOW);
  digitalWrite(LED_RED, LOW);
  digitalWrite(LED_BLUE, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  // Initialisation du servomoteur sur D13
  lidServo.setPeriodHertz(50);
  lidServo.attach(SERVO_PIN, 500, 2400);
  lidServo.write(0); // Couvercle fermé au démarrage

  Serial.println("=== TEST ULTRASON + PIR + SERVO + 4 LEDS + BUZZER ===");
  Serial.println("Astuce : tape ON ou OFF dans le Moniteur serie pour la LED Bleue.");
}

void loop() {
  // Commande rapide de la LED Bleue depuis le Moniteur série (ON / OFF)
  if (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    cmd.toUpperCase();
    if (cmd == "ON") {
      blueLedState = true;
      digitalWrite(LED_BLUE, HIGH);
      Serial.println("-> LED Bleue (D23) : ON");
    } else if (cmd == "OFF") {
      blueLedState = false;
      digitalWrite(LED_BLUE, LOW);
      Serial.println("-> LED Bleue (D23) : OFF");
    }
  }

  // 0. Lecture du capteur PIR (HIGH = mouvement détecté) + commande du servomoteur
  int motionDetected = digitalRead(PIR_PIN);
  unsigned long now = millis();

  if (motionDetected == HIGH) {
    if (!lidIsOpen) {
      lidServo.write(90); // Tourne à 90° -> Couvercle ouvert
      lidIsOpen = true;
      Serial.println(">>> PIR : MOUVEMENT ! -> Servomoteur OUVERT (90 deg)");
    }
    lidOpenedAt = now; // Réinitialise le délai tant qu'il y a du mouvement
  }

  if (lidIsOpen && (now - lidOpenedAt >= LID_OPEN_TIME_MS)) {
    lidServo.write(0); // Retour à 0° -> Couvercle fermé
    lidIsOpen = false;
    Serial.println(">>> Plus de mouvement -> Servomoteur FERME (0 deg)");
  }

  // 1. Mesure de la distance avec le HC-SR04
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000);

  if (duration == 0) {
    Serial.print("PIR : ");
    Serial.print(motionDetected == HIGH ? "MOUVEMENT !" : "Aucun");
    Serial.print(" | Couvercle : ");
    Serial.print(lidIsOpen ? "OUVERT" : "FERME");
    Serial.println(" | Aucun echo detecte (verifie le cablage HC-SR04)");
    delay(500);
    return;
  }

  float distance = duration * 0.034 / 2.0;

  // 2. Calcul du pourcentage de remplissage
  int fillLevel = (int)(((BIN_HEIGHT_CM - distance) / BIN_HEIGHT_CM) * 100.0);
  fillLevel = constrain(fillLevel, 0, 100);

  // 3. Affichage dans le Moniteur série
  Serial.print("PIR : ");
  Serial.print(motionDetected == HIGH ? "MOUVEMENT !" : "Aucun");
  Serial.print(" | Couvercle : ");
  Serial.print(lidIsOpen ? "OUVERT" : "FERME");
  Serial.print(" | Distance : ");
  Serial.print(distance);
  Serial.print(" cm | Remplissage : ");
  Serial.print(fillLevel);
  Serial.print(" % | LED Bleue : ");
  Serial.print(blueLedState ? "ON" : "OFF");
  Serial.print(" | Etat : ");

  // 4. Allumage des LEDs et du Buzzer selon le niveau
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_ORANGE, LOW);
  digitalWrite(LED_RED, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  if (fillLevel < 50) {
    digitalWrite(LED_GREEN, HIGH);
    Serial.println("NORMAL (LED Verte)");
  } else if (fillLevel < 80) {
    digitalWrite(LED_ORANGE, HIGH);
    Serial.println("WARNING (LED Orange)");
  } else {
    digitalWrite(LED_RED, HIGH);
    Serial.println("CRITICAL (POUBELLE PLEINE -> LED Rouge + ALARME !)");
    // Alarme sonore : 3 bips forts quand la poubelle est pleine
    for (int i = 0; i < 3; i++) {
      tone(BUZZER_PIN, 2000, 200);
      delay(300);
    }
    noTone(BUZZER_PIN);
    digitalWrite(BUZZER_PIN, LOW);
  }

  delay(500); // Une mesure toutes les 0.5 s
}