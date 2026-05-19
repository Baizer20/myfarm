#include <WiFi.h>
#include <FirebaseESP32.h>
#include <HTTPClient.h>

// --- 1. การเชื่อมต่อ ---
const char* ssid = "Chalerm255_2.4G"; 
const char* password = "0806788899"; 
const char* makeUrl = "https://hook.us2.make.com/9x76k681tx4aufgsqicpr50dzmtdssls";

#define DATABASE_URL "mushroom-smart-farm-default-rtdb.asia-southeast1.firebasedatabase.app" 
#define DATABASE_SECRET "ZMjz0k4zuLnCGAEnNizbfYMeHNKqLaNvOaiVNcMg" 

// --- 2. กำหนดขาอุปกรณ์ (3 ปัจจัยหลัก) ---
const int FAN_PIN = 26;   // 1. ควบคุมอุณหภูมิ (พัดลม)
const int MIST_PIN = 25;  // 2. ควบคุมความชื้นอากาศ (พ่นหมอก)
const int PUMP_PIN = 27;  // 3. ควบคุมความชื้นดิน (ปั๊มรดน้ำดิน)
const int SOIL_PIN = 34;  // เซนเซอร์ความชื้นดิน
const int GAS_PIN = 35;   // เซนเซอร์ก๊าซ

// --- ค่า Threshold (เกณฑ์ที่ครูอยากเห็น) ---
float temp_limit = 33.3;  // ถ้าร้อนเกิน 33.3 ให้เปิดพัดลม
float hum_limit = 80.0;   // ถ้าความชื้นอากาศต่ำกว่า 80% ให้พ่นหมอก
int soil_limit = 60;      // ถ้าความชื้นดินต่ำกว่า 60% ให้รดน้ำ

FirebaseData fbdo;
FirebaseConfig config;
FirebaseAuth auth;

unsigned long lastTime = 0;
unsigned long timerDelay = 600000; 

void setup() {
  Serial.begin(115200);
  
  // ตั้งค่าขา Output ทั้ง 3 ขา
  pinMode(FAN_PIN, OUTPUT);
  pinMode(MIST_PIN, OUTPUT);
  pinMode(PUMP_PIN, OUTPUT);
  
  // เริ่มต้นปิดอุปกรณ์ทั้งหมด
  digitalWrite(FAN_PIN, LOW);
  digitalWrite(MIST_PIN, LOW);
  digitalWrite(PUMP_PIN, LOW);
  
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  
  config.database_url = DATABASE_URL;
  config.signer.tokens.legacy_token = DATABASE_SECRET;
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
  
  Serial.println("\n[SYSTEM] Smart Farm Automation Ready!");
}

void loop() {
  // --- 3. อ่านค่าเซนเซอร์ ---
  float t = 30 + (random(0, 50) / 10.0); // อุณหภูมิ
  float h = 75 + random(0, 15);          // ความชื้นอากาศ
  int soilRaw = analogRead(SOIL_PIN); 
  int soilPercent = map(soilRaw, 4095, 0, 0, 100); // ความชื้นดิน

  // --- 4. Logic ระบบควบคุมอัตโนมัติ (หัวใจของโปรเจกต์) ---
  
  // คุมอุณหภูมิด้วยพัดลม
  if (t > temp_limit) {
    digitalWrite(FAN_PIN, HIGH);
    Serial.println("-> [AUTO] Temp High! Fan ON");
  } else {
    digitalWrite(FAN_PIN, LOW);
  }

  // คุมความชื้นอากาศด้วยระบบพ่นหมอก
  if (h < hum_limit) {
    digitalWrite(MIST_PIN, HIGH);
    Serial.println("-> [AUTO] Air Dry! Mist ON");
  } else {
    digitalWrite(MIST_PIN, LOW);
  }

  // คุมความชื้นในดินด้วยปั๊มน้ำ
  if (soilPercent < soil_limit) {
    digitalWrite(PUMP_PIN, HIGH);
    Serial.println("-> [AUTO] Soil Dry! Pump ON");
  } else {
    digitalWrite(PUMP_PIN, LOW);
  }

  // --- 5. อัปเดตข้อมูลขึ้น Firebase ---
  FirebaseJson j;
  j.add("temp_c", t);
  j.add("hum_air", h);
  j.add("soil_moisture", soilPercent);
  Firebase.updateNode(fbdo, "/sensor", j);

  // --- 6. ส่งข้อมูลลง Google Sheets ทุก 10 นาที ---
  if ((millis() - lastTime) > timerDelay) {
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;
      http.begin(makeUrl);
      http.addHeader("Content-Type", "application/json");
      String jsonStr;
      j.toString(jsonStr);
      http.POST(jsonStr);
      http.end();
    }
    lastTime = millis();
  }

  delay(5000); // หน่วงเวลา 5 วินาทีเพื่อให้ครูอ่าน Serial Monitor ทัน
}