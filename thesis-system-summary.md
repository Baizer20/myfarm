# เอกสารสรุปสถาปัตยกรรมระบบ: ระบบฟาร์มเห็ดอัจฉริยะ (Mushroom Smart Farm / เห็ดโคนน้อย IoT)

> เอกสารฉบับนี้จัดทำขึ้นจากการวิเคราะห์ซอร์สโค้ดจริงภายในโฟลเดอร์โปรเจกต์ `test_farm` (สถานะ Working Tree ปัจจุบัน) เพื่อใช้เป็นข้อมูลประกอบในบท "สถาปัตยกรรมระบบ" และ "การดำเนินงานของโครงงาน" ของเล่มปริญญานิพนธ์
>
> หมายเหตุ: ค่าความลับ (เช่น รหัสผ่าน Wi-Fi, Database Secret, API Key) ที่ปรากฏในซอร์สโค้ด ได้ถูกปกปิดไว้ในเอกสารนี้โดยเจตนา

---

## สารบัญ

1. [ภาพรวมโปรเจกต์ (Project Overview)](#1-ภาพรวมโปรเจกต์-project-overview)
2. [โครงสร้างโปรเจกต์ (Project Structure)](#2-โครงสร้างโปรเจกต์-project-structure)
3. [โมดูลและการทำงานสำคัญ (Core Modules & Logic)](#3-โมดูลและการทำงานสำคัญ-core-modules--logic)
4. [ความสัมพันธ์ของข้อมูล (Data Flow / Database Schema)](#4-ความสัมพันธ์ของข้อมูล-data-flow--database-schema)
5. [ข้อสังเกตทางเทคนิคและข้อจำกัดของระบบ](#5-ข้อสังเกตทางเทคนิคและข้อจำกัดของระบบ)

---

## 1. ภาพรวมโปรเจกต์ (Project Overview)

### 1.1 หน้าที่และวัตถุประสงค์ของระบบ

โครงงานนี้เป็น **ระบบติดตามและควบคุมสภาพแวดล้อมโรงเรือนเพาะเห็ดผ่านเครือข่ายอินเทอร์เน็ต (Internet of Things: IoT)** ซึ่งประกอบด้วยอุปกรณ์ฝั่งฮาร์ดแวร์ (ไมโครคอนโทรลเลอร์ ESP32) ทำหน้าที่อ่านค่าเซนเซอร์และสั่งงานอุปกรณ์ภายในโรงเรือน และเว็บแอปพลิเคชันซึ่งทำหน้าที่เป็นแดชบอร์ดสำหรับผู้ดูแลฟาร์ม โดยมีวัตถุประสงค์หลักดังนี้

| ลำดับ | วัตถุประสงค์ | โมดูลที่รับผิดชอบ |
|:---:|---|---|
| 1 | ตรวจวัดค่าสภาพแวดล้อม ได้แก่ อุณหภูมิ ความชื้นอากาศ ความชื้นดิน และก๊าซ แล้วส่งขึ้นฐานข้อมูลคลาวด์แบบเรียลไทม์ | เฟิร์มแวร์ ESP32 |
| 2 | แสดงผลค่าเซนเซอร์ปัจจุบันและกราฟแนวโน้มอุณหภูมิเทียบกับค่ามาตรฐาน | หน้า Dashboard |
| 3 | ควบคุมอุปกรณ์ในโรงเรือน (พัดลมระบายอากาศ ระบบพ่นหมอก/ปั๊มน้ำ และไฟกระตุ้นดอก) จากระยะไกล ทั้งแบบรายอุปกรณ์และแบบสั่งทั้งหมดพร้อมกัน | หน้า Dashboard (แท็บควบคุม) + เฟิร์มแวร์ ESP32 |
| 4 | จัดการโรงเรือนหลายหลัง (เพิ่ม แก้ไขชื่อ ลบ) | หน้า Dashboard |
| 5 | บันทึกข้อมูลย้อนหลังลง Google Sheets และวิเคราะห์อุณหภูมิเฉลี่ยรายชั่วโมง รายเดือน และกลางวัน/กลางคืน | เฟิร์มแวร์ ESP32 → Make.com → Google Sheets → หน้า Analytics |
| 6 | แจ้งเตือนและประกาศข่าวสารไปยังทีมงานผ่านหลายช่องทาง (Webhook ของ Make.com, อีเมลผ่าน EmailJS และ Browser Notification) | หน้า Notifications |
| 7 | ควบคุมสิทธิ์การเข้าถึงด้วยระบบยืนยันตัวตนด้วยอีเมลและรหัสผ่าน | หน้า Login + Firebase Authentication |

### 1.2 เทคโนโลยี เฟรมเวิร์ก และภาษาโปรแกรมที่ใช้

#### (ก) ฝั่งอุปกรณ์ IoT (Edge Device)

| รายการ | รายละเอียด |
|---|---|
| ฮาร์ดแวร์ | ไมโครคอนโทรลเลอร์ ESP32 |
| ภาษา | C/C++ (Arduino Framework) |
| ไลบรารี | `WiFi.h` (เชื่อมต่อเครือข่ายไร้สาย), `FirebaseESP32.h` (เชื่อมต่อ Firebase Realtime Database), `HTTPClient.h` (ส่งคำร้อง HTTP POST ไปยัง Webhook) |
| อุปกรณ์ต่อพ่วง | เซนเซอร์ก๊าซ (Analog, GPIO 35), เซนเซอร์ความชื้นดิน (Analog, GPIO 34), รีเลย์ควบคุมปั๊มน้ำ (Digital Output, GPIO 25) |

#### (ข) ฝั่งเว็บแอปพลิเคชัน (Frontend)

| รายการ | เวอร์ชัน/แหล่งที่มา | บทบาท |
|---|---|---|
| HTML5 / JavaScript (ES6+) / JSX | — | ภาษาหลักในการพัฒนาส่วนติดต่อผู้ใช้ |
| React | 18 (UMD ผ่าน CDN unpkg / cdnjs) | สร้างส่วนติดต่อผู้ใช้แบบ Component และจัดการสถานะด้วย Hooks (`useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`) |
| Babel Standalone | ผ่าน CDN | แปลง (Transpile) JSX เป็น JavaScript บนเบราว์เซอร์ขณะรันไทม์ (`<script type="text/babel">`) โดยไม่ต้องมีขั้นตอน Build |
| Tailwind CSS | Play CDN | กำหนดรูปแบบการแสดงผลด้วย Utility Classes |
| Chart.js | ผ่าน CDN jsDelivr | วาดกราฟเส้นแสดงแนวโน้มอุณหภูมิ |
| Lucide Icons | ผ่าน CDN unpkg | ชุดไอคอนของส่วนติดต่อผู้ใช้ |
| Google Fonts (Kanit) | — | แบบอักษรภาษาไทย |
| Firebase JavaScript SDK | 8.10.0 (Namespaced API) | `firebase-app`, `firebase-auth`, `firebase-database` |
| EmailJS Browser SDK | 3 | ส่งอีเมลแจ้งเตือนจากฝั่งเบราว์เซอร์โดยตรง |

#### (ค) ฝั่งบริการคลาวด์ (Backend-as-a-Service และบริการภายนอก)

| บริการ | บทบาทในระบบ |
|---|---|
| **Firebase Realtime Database** (ภูมิภาค `asia-southeast1`) | ฐานข้อมูลหลักแบบ NoSQL (JSON Tree) ทำหน้าที่เป็นตัวกลางรับ-ส่งข้อมูลแบบเรียลไทม์ระหว่าง ESP32 กับเว็บแอปพลิเคชัน |
| **Firebase Authentication** | ยืนยันตัวตนผู้ใช้ด้วยอีเมล/รหัสผ่าน (Email/Password Provider) |
| **Firebase Hosting** | ให้บริการไฟล์เว็บแบบสถิต (Static Hosting) จากโฟลเดอร์ `public/` |
| **Cloud Functions for Firebase** | เตรียมโครงสร้างไว้ (Node.js 24, `firebase-functions` v7, `firebase-admin` v13) แต่ยังไม่มีฟังก์ชันที่เปิดใช้งาน |
| **Make.com (Webhook)** | รับข้อมูลเซนเซอร์จาก ESP32 และข้อความแจ้งเตือนจากเว็บ เพื่อส่งต่อไปยัง Google Sheets / LINE (ตามที่ตั้งค่าไว้ในฝั่ง Make.com) |
| **Google Sheets (Visualization API: gviz)** | เก็บข้อมูลประวัติย้อนหลัง และให้หน้า Analytics ดึงข้อมูลในรูปแบบ JSON |
| **EmailJS** | ส่งอีเมลแจ้งเตือนผ่าน Service/Template ที่กำหนดไว้ |

### 1.3 สถาปัตยกรรมระบบโดยรวม (High-Level Architecture)

ระบบมีลักษณะเป็น **สถาปัตยกรรม IoT แบบสามชั้น (Three-Tier IoT Architecture)** ได้แก่ ชั้นอุปกรณ์ (Perception/Device Layer) ชั้นเครือข่ายและคลาวด์ (Network/Cloud Layer) และชั้นแอปพลิเคชัน (Application Layer) โดยใช้ Firebase Realtime Database เป็นตัวกลางแบบ Publish/Subscribe

```mermaid
flowchart LR
    subgraph Device["ชั้นอุปกรณ์ (ESP32)"]
        S1[เซนเซอร์ความชื้นดิน<br/>GPIO 34]
        S2[เซนเซอร์ก๊าซ<br/>GPIO 35]
        S3[อุณหภูมิ/ความชื้นอากาศ<br/>*จำลองค่าด้วย random*]
        R1[รีเลย์ปั๊มน้ำ<br/>GPIO 25]
    end

    subgraph Cloud["ชั้นคลาวด์"]
        RTDB[(Firebase<br/>Realtime Database)]
        AUTH[Firebase<br/>Authentication]
        HOST[Firebase Hosting]
        MAKE[Make.com Webhook]
        GS[(Google Sheets)]
        EJS[EmailJS]
    end

    subgraph App["ชั้นแอปพลิเคชัน (เว็บเบราว์เซอร์)"]
        LOGIN[index.html<br/>Login]
        DASH[dashboard.html<br/>Dashboard/Control]
        ANA[analytics.html<br/>Analytics]
        NOTI[notifications.html<br/>Notifications]
    end

    S1 & S2 & S3 --> |updateNode /sensor ทุก ~2 วินาที| RTDB
    RTDB --> |getInt /control/water_pump| R1
    Device --> |HTTP POST JSON ทุก 10 นาที| MAKE
    MAKE --> GS

    HOST -.ให้บริการไฟล์.-> App
    LOGIN <--> AUTH
    DASH <--> |on value / update| RTDB
    ANA --> |fetch gviz JSON| GS
    ANA <--> RTDB
    NOTI <--> RTDB
    NOTI --> |HTTP POST form| MAKE
    NOTI --> EJS
```

---

## 2. โครงสร้างโปรเจกต์ (Project Structure)

### 2.1 แผนผังโฟลเดอร์

```text
test_farm/
├── #include WiFi.h.txt          # ซอร์สโค้ดเฟิร์มแวร์ ESP32 (Arduino C++) บันทึกเป็นไฟล์ข้อความ
├── .firebaserc                  # ผูกโปรเจกต์กับ Firebase Project ID: mushroom-smart-farm
├── .gitignore                   # รายการไฟล์ที่ไม่ติดตามด้วย Git
├── firebase.json                # การตั้งค่า Firebase (Hosting, Database Rules, Auth, Functions)
├── database.rules.json          # กฎความปลอดภัยของ Realtime Database
├── functions/                   # Cloud Functions for Firebase (โครงสร้างเริ่มต้น)
│   ├── index.js                 #   ตั้งค่า setGlobalOptions({ maxInstances: 10 }) ยังไม่มีฟังก์ชัน export
│   ├── package.json             #   Node 24, firebase-functions ^7, firebase-admin ^13
│   └── .gitignore
├── public/                      # Document Root ของ Firebase Hosting
│   ├── index.html               # หน้าเข้าสู่ระบบ (Login) – โค้ด React แบบ Inline
│   ├── dashboard.html           # โครงหน้า Dashboard → โหลด js/dashboard_page.js
│   ├── analytics.html           # โครงหน้า Analytics → โหลด js/analytics_page.js
│   ├── notifications.html       # หน้าแจ้งเตือน – โค้ด React แบบ Inline (ฉบับที่ใช้งานจริง)
│   ├── 404.html                 # หน้าแสดงข้อผิดพลาดมาตรฐานของ Firebase Hosting
│   ├── css/
│   │   └── style.css            # สไตล์เสริม (Glass Card แบบ Apple) – ไม่ได้ถูกอ้างอิงจากหน้าใด
│   └── js/
│       ├── config.js            # เริ่มต้น Firebase และประกาศตัวแปร Global (window.db, window.auth)
│       ├── auth.js              # สคริปต์ตรวจสอบสถานะล็อกอินแบบ Vanilla JS (ES Module)
│       ├── login_page.js        # Component หน้า Login (ฉบับแยกไฟล์ – ไม่ได้ถูกโหลด)
│       ├── dashboard_page.js    # Component หลักของหน้า Dashboard และแผงควบคุม
│       ├── analytics_page.js    # Component หน้าวิเคราะห์ข้อมูล
│       └── notifications_page.js# Component หน้าแจ้งเตือน (ฉบับทางเลือก – ไม่ได้ถูกโหลด)
└── .firebase/                   # แคชการ Deploy ของ Firebase CLI (ไม่ติดตามด้วย Git)
```

### 2.2 หน้าที่ของไฟล์หลัก

| ไฟล์ | ประเภท | หน้าที่ |
|---|---|---|
| `#include WiFi.h.txt` | เฟิร์มแวร์ | เชื่อมต่อ Wi-Fi และ Firebase, อ่านค่าเซนเซอร์, เขียนค่าขึ้น `/sensor`, ส่ง Webhook ทุก 10 นาที, อ่านค่า `/control/water_pump` เพื่อสั่งรีเลย์ |
| `firebase.json` | การตั้งค่า | กำหนด `public` เป็นโฟลเดอร์ Hosting, ชี้ไฟล์กฎฐานข้อมูล, เปิดใช้ Email/Password Provider และกำหนดแหล่งซอร์สของ Functions |
| `database.rules.json` | การตั้งค่าความปลอดภัย | กำหนด `.read: true` และ `.write: true` ที่ราก (เปิดสิทธิ์อ่าน-เขียนทั้งหมด) |
| `public/js/config.js` | โมดูลส่วนกลาง | เรียก `firebase.initializeApp()` แล้วผูก `window.db = firebase.database()`, `window.auth = firebase.auth()` และ `window.LINE_WEBHOOK` ให้ทุกหน้าใช้ร่วมกัน |
| `public/index.html` | หน้าเว็บ | ฟอร์มเข้าสู่ระบบ เรียก `signInWithEmailAndPassword()` และแปลรหัสข้อผิดพลาดของ Firebase เป็นข้อความภาษาไทย |
| `public/js/dashboard_page.js` | Component | แสดงค่าเซนเซอร์เรียลไทม์, กราฟควบคุมอุณหภูมิ (Control Chart), จัดการโรงเรือน และแผงควบคุมอุปกรณ์ |
| `public/js/analytics_page.js` | Component | ดึงข้อมูลจาก Google Sheets มาประมวลผลค่าเฉลี่ยรายชั่วโมง/กลางวัน/กลางคืน และแสดงตารางบันทึกเรียลไทม์จาก Firebase |
| `public/notifications.html` | หน้าเว็บ + Component | ตั้งค่า Webhook และรายชื่ออีเมลทีม, ส่งประกาศ/แจ้งเตือนด่วน และแสดงประวัติการแจ้งเตือนล่าสุด |
| `public/js/notifications_page.js` | Component (ไม่ได้ใช้งาน) | หน้าแจ้งเตือนรุ่นทางเลือกที่อิง LINE Channel Access Token และเขียนคิวข้อความลง `/messages/outbox` |
| `public/js/login_page.js` | Component (ไม่ได้ใช้งาน) | หน้า Login รุ่นแยกไฟล์ (หน้า `index.html` ใช้โค้ด Inline แทน) |
| `public/js/auth.js` | สคริปต์ | ตรวจสอบสถานะล็อกอินและเปลี่ยนเส้นทางหน้า (ใช้ไวยากรณ์ `import` แบบ ES Module) |
| `functions/index.js` | Cloud Functions | โครงสร้างเริ่มต้น จำกัด `maxInstances: 10` ยังไม่มี Trigger ใดถูก Export |

### 2.3 การโหลดสคริปต์ของแต่ละหน้า (Script Loading Order)

เนื่องจากระบบไม่ใช้เครื่องมือ Build (เช่น Webpack หรือ Vite) ลำดับการโหลดสคริปต์ใน `<head>`/`<body>` จึงมีความสำคัญต่อการทำงาน

| หน้า | Firebase SDK ที่โหลด | โหลด `config.js` | วิธีโหลดโค้ด React |
|---|---|:---:|---|
| `index.html` | app, auth, database | ✓ | Inline `<script type="text/babel">` |
| `dashboard.html` | app, database, auth | ✓ | `<script type="text/babel" src="js/dashboard_page.js">` |
| `analytics.html` | app, auth, database | ✓ (+ `auth.js`) | `<script type="text/babel" src="js/analytics_page.js">` |
| `notifications.html` | app, database (ไม่มี auth) | ✗ (เริ่มต้น Firebase เองภายในหน้า) | Inline `<script type="text/babel">` + EmailJS SDK |

---

## 3. โมดูลและการทำงานสำคัญ (Core Modules & Logic)

### 3.1 เฟิร์มแวร์ ESP32 (`#include WiFi.h.txt`)

#### 3.1.1 ค่าคงที่และตัวแปรสำคัญ

| ตัวแปร | ค่า | ความหมาย |
|---|---|---|
| `GAS_PIN` | 35 | ขาอนาล็อกของเซนเซอร์ก๊าซ |
| `SOIL_PIN` | 34 | ขาอนาล็อกของเซนเซอร์ความชื้นดิน |
| `PUMP_PIN` | 25 | ขาดิจิทัลควบคุมรีเลย์ปั๊มน้ำ |
| `timerDelay` | 600000 ms | คาบเวลาส่ง Webhook (10 นาที) |
| `lastTime` | — | เวลาล่าสุดที่ส่ง Webhook (ใช้ร่วมกับ `millis()`) |
| `DATABASE_URL` | `mushroom-smart-farm-default-rtdb.asia-southeast1...` | ที่อยู่ Realtime Database |
| `DATABASE_SECRET` | *(ปกปิด)* | Legacy Token สำหรับยืนยันสิทธิ์ของอุปกรณ์ |
| `makeUrl` | *(Webhook ของ Make.com)* | ปลายทางส่งข้อมูลเพื่อบันทึกลง Google Sheets |

#### 3.1.2 ฟังก์ชัน `setup()`

1. เริ่มต้น Serial ที่ 115200 bps
2. กำหนด `PUMP_PIN` เป็น Output และสั่ง `LOW` (ปิดปั๊มเป็นสถานะเริ่มต้นเพื่อความปลอดภัย)
3. เชื่อมต่อ Wi-Fi และวนรอจนสถานะเป็น `WL_CONNECTED`
4. กำหนด `config.database_url` และ `config.signer.tokens.legacy_token` แล้วเรียก `Firebase.begin()` และ `Firebase.reconnectWiFi(true)`

#### 3.1.3 ฟังก์ชัน `loop()` (ทำงานซ้ำทุกประมาณ 2 วินาที)

| ขั้นตอน | การทำงาน | รายละเอียด/สูตร |
|:---:|---|---|
| 1 | อ่านอุณหภูมิ | `t = 30 + random(0,40)/10.0` → ช่วง 30.0–33.9 °C (**ค่าจำลอง**) |
| 2 | อ่านความชื้นอากาศ | `h = 65 + random(0,20)` → ช่วง 65–84 % (**ค่าจำลอง**) |
| 3 | อ่านความชื้นดิน | `soilPercent = map(analogRead(SOIL_PIN), 4095, 0, 0, 100)` — แปลงค่า ADC 12 บิตแบบกลับด้าน (ค่า ADC สูง = ดินแห้ง) เป็นร้อยละ |
| 4 | อ่านค่าก๊าซ | `gasValue = analogRead(GAS_PIN) / 409.5` — ปรับสเกล ADC 0–4095 เป็น 0–10 |
| 5 | เขียนขึ้นฐานข้อมูล | สร้าง `FirebaseJson` ที่มีคีย์ `temp_c`, `hum_air`, `soil_moisture`, `gas_raw` แล้วเรียก `Firebase.updateNode(fbdo, "/sensor", j)` |
| 6 | ส่ง Webhook ตามคาบ | หาก `millis() - lastTime > timerDelay` และ Wi-Fi ยังเชื่อมต่อ ให้ส่ง HTTP POST (`Content-Type: application/json`) ด้วย JSON ชุดเดียวกันไปยัง Make.com |
| 7 | รับคำสั่งควบคุม | `Firebase.getInt(fbdo, "/control/water_pump")` หากค่า `> 0` สั่ง `digitalWrite(PUMP_PIN, HIGH)` มิฉะนั้นสั่ง `LOW` |
| 8 | หน่วงเวลา | `delay(2000)` |

> **ข้อสังเกต:** ค่าระดับ 0–10 จากหน้าเว็บถูกตีความเป็นสถานะเปิด/ปิด (Binary) เท่านั้นในเฟิร์มแวร์ ยังไม่มีการแปลงระดับเป็นสัญญาณ PWM และยังไม่มีการอ่านค่า `fan_status` หรือ `light_status` ในเฟิร์มแวร์

### 3.2 โมดูลเริ่มต้นระบบส่วนกลาง (`public/js/config.js`)

ทำหน้าที่เป็น **Singleton Initializer** ของ Firebase สำหรับหน้าเว็บ โดย

- ตรวจสอบว่ามีอ็อบเจกต์ `firebase` (SDK โหลดสำเร็จ) และยังไม่เคยเริ่มต้นแอป (`!firebase.apps.length`) ก่อนเรียก `initializeApp()` เพื่อป้องกันการเริ่มต้นซ้ำ
- ประกาศตัวแปร Global ที่ทุก Component ใช้ร่วมกัน ได้แก่ `window.db`, `window.auth` และ `window.LINE_WEBHOOK`
- แนวทางนี้ทำให้ Component แต่ละหน้าสามารถเข้าถึงฐานข้อมูลได้โดยไม่ต้องใช้ระบบ Module Bundler

### 3.3 โมดูลยืนยันตัวตน (หน้า Login – `public/index.html`)

- Component `LoginPage` เก็บสถานะ `email`, `password`, `loading`, `error`
- ฟังก์ชัน `handleLogin(e)` เรียก `window.auth.signInWithEmailAndPassword(email, password)` เมื่อสำเร็จจะเปลี่ยนเส้นทางไปยัง `dashboard.html`
- เมื่อไม่สำเร็จจะใช้โครงสร้าง `switch (err.code)` แปลรหัสข้อผิดพลาดเป็นข้อความภาษาไทย ดังตาราง

| รหัสข้อผิดพลาด (Firebase) | ข้อความที่แสดง |
|---|---|
| `auth/user-not-found` | ไม่พบชื่อผู้ใช้งานนี้ในระบบ |
| `auth/wrong-password` | รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง |
| `auth/invalid-email` | รูปแบบอีเมลไม่ถูกต้อง |
| `auth/user-disabled` | บัญชีนี้ถูกระงับการใช้งาน |
| `auth/invalid-credential` | อีเมลหรือรหัสผ่านไม่ถูกต้อง |
| `auth/too-many-requests` | ลองผิดเกินจำนวนครั้งที่กำหนด บัญชีถูกล็อคชั่วคราว |

### 3.4 โมดูล Dashboard และแผงควบคุม (`public/js/dashboard_page.js`)

Component หลักชื่อ `App` ถูก Render ลงใน `#dashboard-root` โดยแบ่งการทำงานเป็นส่วนดังนี้

#### 3.4.1 สถานะ (State) และตัวอ้างอิง (Ref) สำคัญ

| ชื่อ | ค่าเริ่มต้น | ความหมาย |
|---|---|---|
| `user` | `null` | ผู้ใช้ที่ล็อกอินอยู่ (จาก Firebase Auth) |
| `houses` | `[]` | รายการโรงเรือนจาก `/houses` |
| `selectedId` | `null` | รหัสโรงเรือนที่กำลังเลือก |
| `devices` | `{fan_status:0, water_pump:0, light_status:0}` | สถานะอุปกรณ์จาก `/control` |
| `mainSensor` | `{temp:31.2, humid:85, soil:65}` | ค่าเซนเซอร์ล่าสุดจาก `/sensor` |
| `tempHistory` | อาร์เรย์ 7 ค่า | หน้าต่างข้อมูลอุณหภูมิย้อนหลัง 7 จุด (T-6 ถึง Now) |
| `activeTab` | `'dashboard'` | แท็บที่แสดง (`dashboard` หรือ `controls`) |
| `currentImg` | `0` | ดัชนีภาพในสไลด์โชว์ |
| `chartRef`, `chartInstance` | `useRef` | อ้างอิง `<canvas>` และอินสแตนซ์ของ Chart.js เพื่อทำลาย/สร้างใหม่ |

#### 3.4.2 ลำดับการทำงานของ Effect (Lifecycle)

1. **Image Slider** – `setInterval` ทุก 5 วินาที เลื่อน `currentImg` แบบวนรอบ (`(prev + 1) % length`)
2. **Authentication Guard** – สมัคร `auth.onAuthStateChanged()` หากไม่มีผู้ใช้ให้เปลี่ยนเส้นทางกลับ `index.html` (หากหาอ็อบเจกต์ `window.auth` ไม่พบ จะยกเลิกสถานะโหลดหลัง 2 วินาที)
3. **Database Sync** – เมื่อมี `user` แล้ว จะสมัครฟัง (`.on('value')`) สามเส้นทางพร้อมกัน
   - `/houses` → แปลงอ็อบเจกต์เป็นอาร์เรย์ด้วย `Object.entries().map()` และเลือกโรงเรือนแรกอัตโนมัติ
   - `/sensor` → อัปเดต `mainSensor` และเลื่อนหน้าต่าง `tempHistory`
   - `/control` → อัปเดต `devices`
   - ฟังก์ชัน Cleanup เรียก `.off()` เพื่อยกเลิกการฟังเมื่อ Component ถูกถอดออก
4. **Chart Rendering** – ทำลายกราฟเดิมและสร้างกราฟเส้นใหม่ทุกครั้งที่ `houses`, `tempHistory`, `activeTab` หรือ `sigmaStats` เปลี่ยน พร้อมเรียก `lucide.createIcons()` เพื่อแปลงแท็กไอคอน

#### 3.4.3 อัลกอริทึมเด่น

**(ก) หน้าต่างเลื่อนข้อมูลอุณหภูมิ (Sliding Window / FIFO Buffer)**

```javascript
setTempHistory(prev => [...prev.slice(1), newTemp]);
```

ทุกครั้งที่ค่า `/sensor` เปลี่ยน ระบบจะตัดค่าเก่าสุดออกหนึ่งค่าและต่อค่าใหม่ท้ายอาร์เรย์ ทำให้มีข้อมูลคงที่ 7 จุดเสมอ ใช้แสดงแนวโน้มระยะสั้นบนกราฟ

**(ข) แผนภูมิควบคุมอุณหภูมิ (Temperature Control Chart) — `sigmaStats`**

คำนวณด้วย `useMemo` (คำนวณครั้งเดียว) โดยใช้ค่าเป้าหมาย (Target) = **31.5 °C** และกำหนดขอบเขตเบี่ยงเบนดังนี้

| ระดับ | สูตร | ค่า (°C) | สีที่แสดง |
|---|---|:---:|---|
| MAX (Upper Limit) | Target + 1.8 | 33.3 | แดง |
| PLUS2 | Target + 1.1 | 32.6 | ส้ม |
| PLUS1 | Target + 0.6 | 32.1 | เหลือง |
| **TARGET** | — | **31.5** | เขียว |
| MINUS1 | Target − 0.6 | 30.9 | เหลือง |
| MINUS2 | Target − 1.2 | 30.3 | ส้ม |
| MIN (Lower Limit) | Target − 1.8 | 29.7 | แดง |

กราฟ Chart.js ประกอบด้วย 4 ชุดข้อมูล (Dataset) คือ ข้อมูลจริง (Live Data), เส้นเป้าหมาย (เส้นประสีเขียว), เส้นขอบบน และเส้นขอบล่าง (สีแดง) แกน Y กำหนดช่วงคงที่ 29.5–33.5 °C ระยะขั้น 0.5 ซึ่งเป็นแนวคิดเดียวกับ **แผนภูมิควบคุมเชิงสถิติ (Statistical Process Control Chart)** ที่ใช้เฝ้าระวังว่ากระบวนการ (อุณหภูมิในโรงเรือน) อยู่ในเกณฑ์ควบคุมหรือไม่

> หมายเหตุ: ค่าเบี่ยงเบนในโค้ดเป็นค่าคงที่ที่กำหนดไว้ล่วงหน้า (Hard-coded) มิได้คำนวณจากส่วนเบี่ยงเบนมาตรฐานของข้อมูลจริง และระยะ PLUS2 (+1.1) กับ MINUS2 (−1.2) ไม่สมมาตรกัน

**(ค) การผูกค่าเซนเซอร์กับโรงเรือน (`activeHouse`)**

```javascript
if (found && houses[0]?.id === found.id) return { ...found, ...mainSensor, status: 'online' };
```

ค่าเซนเซอร์จาก `/sensor` (ซึ่งมีเพียงชุดเดียว) จะถูกผูกกับ **โรงเรือนลำดับแรก** เท่านั้น และกำหนดสถานะเป็น `online` ส่วนโรงเรือนอื่นจะแสดงสถานะ `offline` และแสดงค่าเป็น `--`

#### 3.4.4 ฟังก์ชันการสั่งงาน (Actions)

| ฟังก์ชัน | การทำงานกับฐานข้อมูล |
|---|---|
| `handleMasterControl(val)` | `db.ref('/control').update({fan_status: val, water_pump: val, light_status: val})` — ปุ่ม OFF ALL ส่ง 0 และ ON ALL ส่ง 10 |
| `handleIndividualToggle(id, val)` | `db.ref('/control').update({[id]: val})` — ใช้ทั้งปุ่ม ON/OFF และปุ่มเลือกระดับ 0–10 รายอุปกรณ์ |
| `addHouse()` | `db.ref('/houses').push({name, status:'offline', createdAt: Date.now()})` |
| แก้ไขชื่อโรงเรือน | `db.ref('/houses/{id}').update({name})` |
| ลบโรงเรือน | `db.ref('/houses/{id}').remove()` (มีกล่องยืนยันก่อนลบ) |
| `handleLogoutClick()` | `auth.signOut()` แล้วเปลี่ยนเส้นทางไป `index.html` |

#### 3.4.5 รายการอุปกรณ์ที่ควบคุมได้ (`deviceList`)

| คีย์ในฐานข้อมูล | ชื่อที่แสดง | ไอคอน |
|---|---|---|
| `fan_status` | การระบายอากาศ | wind |
| `water_pump` | ระบบพ่นหมอก | droplets |
| `light_status` | แสงกระตุ้นดอก | sun |

### 3.5 โมดูลวิเคราะห์ข้อมูล (`public/js/analytics_page.js`)

Component `AnalyticsApp` ถูก Render ลงใน `#analytics-root` มีขั้นตอนการประมวลผลดังนี้

#### 3.5.1 การดึงข้อมูลจาก Google Sheets

- สร้าง URL รูปแบบ `https://docs.google.com/spreadsheets/d/{SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=Sheet1`
- ข้อมูลที่ได้เป็นข้อความที่ห่อ JSON ไว้ภายในการเรียกฟังก์ชัน (JSONP-like) ระบบจึงตัดสตริงตั้งแต่ `{` ตัวแรกถึง `}` ตัวสุดท้าย แล้วจึง `JSON.parse()`
- อ่านแถวจาก `json.table.rows` โดยคอลัมน์ `c[0]` = เวลา, `c[1]` = อุณหภูมิ, `c[2]` = ความชื้น (ปัดเศษด้วย `Math.round`)

#### 3.5.2 อัลกอริทึมแยกวิเคราะห์เวลา (Timestamp Parsing)

รองรับรูปแบบเวลาที่หลากหลายจาก Google Sheets ได้แก่

| รูปแบบ | ตัวอย่าง | การดึงค่า |
|---|---|---|
| วัน/เดือน/ปี เวลา | `25/9/2026 14:30:00` | แยกด้วย `/` → `day = tokens[0]`, `month = tokens[1] - 1` |
| ISO 8601 | `2026-09-25T14:30:00` | แยกด้วย `-` เมื่อส่วนแรกยาว 4 หลัก → `day = tokens[2]`, `month = tokens[1] - 1` |
| เวลาอย่างเดียว | `14:30` | ดึงเฉพาะชั่วโมง |

ชั่วโมงดึงจากส่วนหลังตัวคั่น (`' '` หรือ `'T'`) แล้วแยกด้วย `:` แถวที่ไม่มีเวลาหรือค่าอุณหภูมิไม่ใช่ตัวเลข จะคืนค่า `null` และถูกกรองออกด้วย `.filter(item => item !== null)` (Data Cleaning)

#### 3.5.3 อัลกอริทึมการคำนวณค่าเฉลี่ย

**(ก) อุณหภูมิเฉลี่ยกลางวัน/กลางคืน**

- กลางวัน: `6 ≤ hour ≤ 18`
- กลางคืน: `hour < 6` หรือ `hour > 18`
- ค่าเฉลี่ย = ผลรวมอุณหภูมิ ÷ จำนวนรายการ (ทศนิยม 1 ตำแหน่ง) ใช้ `Array.reduce()`

**(ข) อุณหภูมิเฉลี่ยรายชั่วโมง 24 ช่วง (`hourlyStats`, คำนวณด้วย `useMemo`)**

```text
1. กรองข้อมูลตามเดือนที่ผู้ใช้เลือก (selectedMonth)
   - หากเดือนนั้นไม่มีข้อมูล → ใช้ข้อมูลทั้งหมดแทน (Fallback)
2. สำหรับแต่ละชั่วโมง h = 0..23
   - หากมีข้อมูลในชั่วโมงนั้น → ค่าเฉลี่ยของชั่วโมงนั้น
   - หากไม่มี → ใช้ค่าเฉลี่ยรวมของชุดข้อมูลทั้งหมดแทน (Mean Imputation)
   - หากค่าเฉลี่ยรวม ≤ 0 → null (กราฟเชื่อมช่องว่างด้วย spanGaps: true)
```

ผลลัพธ์แสดงเป็นกราฟเส้นแบบเติมพื้นที่ (Area) แกน Y ช่วง 20–40 °C

#### 3.5.4 การอ่านบันทึกเรียลไทม์จาก Firebase

- สมัครฟังเส้นทาง `artifacts/{appId}/public/data/logs` โดยใช้ `.limitToLast(20)` (ค่า `appId` ใช้ตัวแปร `__app_id` หากมี มิฉะนั้นใช้ `'mushroom-smart-farm'`)
- จัดรูปแบบข้อมูลให้รองรับชื่อฟิลด์ได้หลายแบบ (`temp_c` หรือ `temp`, `hum_air` หรือ `humid`, `ts` หรือ `timestamp`) แล้วกลับลำดับ (`.reverse()`) เพื่อแสดงรายการล่าสุดก่อน

### 3.6 โมดูลการแจ้งเตือน (`public/notifications.html`)

Component `NotificationPage` (โค้ดแบบ Inline ที่ใช้งานจริง) ทำงานร่วมกับ Firebase โดยเริ่มต้นแอปด้วย `databaseURL` เพียงค่าเดียว และใช้ EmailJS สำหรับส่งอีเมล

#### 3.6.1 ฟังก์ชัน `sendAlert(msg, type)` — กระบวนการแจ้งเตือนแบบหลายช่องทาง (Multi-Channel Notification)

```mermaid
sequenceDiagram
    participant U as ผู้ใช้ (เว็บ)
    participant UI as NotificationPage
    participant DB as Firebase RTDB
    participant MK as Make.com Webhook
    participant EJ as EmailJS
    participant BR as Browser Notification

    U->>UI: กดส่งประกาศ / แจ้งเตือนด่วน
    UI->>UI: เพิ่มรายการลง alerts (เก็บสูงสุด 10 รายการ)
    UI->>DB: push /alerts_queue {message, emails, timestamp, sender, status:'pending'}
    UI->>DB: push /alerts {message, time, type}
    UI->>MK: POST (URLSearchParams) message, temp_c, hum_air, emails, timestamp
    loop สำหรับทุกอีเมลใน emailList
        UI->>EJ: emailjs.send(SERVICE_ID, TEMPLATE_ID, templateParams)
    end
    UI->>BR: new Notification('แจ้งเตือนฟาร์ม', {body})
```

- การส่งแต่ละช่องทางห่อด้วย `try/catch` แยกกัน ทำให้ความล้มเหลวของช่องทางหนึ่ง (เช่น Webhook) ไม่ขัดขวางช่องทางอื่น (Fault Isolation)
- หาก URL ของ Webhook ที่ตั้งค่าไว้สั้นกว่า 10 ตัวอักษร ระบบจะใช้ค่าเริ่มต้น `DEFAULT_WEBHOOK`
- หากไม่มีรายชื่ออีเมล ระบบจะใช้ `DEFAULT_EMAILS`
- Browser Notification จะขอสิทธิ์ (`Notification.requestPermission()`) ก่อนหากยังไม่ได้รับอนุญาต

#### 3.6.2 การจัดเก็บการตั้งค่าแบบสองชั้น (Dual-Layer Persistence) พร้อม Debounce

1. **ตอนโหลดหน้า** อ่านค่าจาก `localStorage['farm_notification_settings']` ก่อน (แสดงผลได้ทันที) แล้วจึงสมัครฟัง `/settings/notifications` จาก Firebase เพื่อเขียนทับด้วยค่าล่าสุดบนคลาวด์
2. **ตอนแก้ไข** เมื่อ `lineWebhook` หรือ `emailList` เปลี่ยน จะตั้ง `setTimeout` 400 ms (Debounce) ก่อนบันทึกทั้งใน `localStorage` และ `db.ref('/settings/notifications').update()` เพื่อลดจำนวนครั้งการเขียน
3. ตัวแปร `hasLoadedSettings` ป้องกันไม่ให้ค่าเริ่มต้นไปเขียนทับค่าบนคลาวด์ก่อนการโหลดครั้งแรกเสร็จสิ้น
4. ปุ่ม "บันทึกรายชื่อทีมถาวร" (`handleSaveConfig`) บันทึกทันทีพร้อมแจ้งผลลัพธ์

#### 3.6.3 ฟังก์ชันอื่น ๆ

| ฟังก์ชัน | หน้าที่ |
|---|---|
| `addEmail()` | ตรวจสอบว่าไม่ว่าง มีเครื่องหมาย `@` และไม่ซ้ำ ก่อนเพิ่มเข้า `emailList` |
| `removeEmail(index)` | ลบอีเมลตามลำดับ |
| `handleQuickNotify()` | ส่งข้อความแจ้งเตือนด่วนสำเร็จรูป "ตรวจสอบระบบฟาร์มเห็ดประจำวัน" |
| `handleBroadcast()` | ส่งข้อความที่ผู้ใช้พิมพ์ โดยเติมคำนำหน้า "📢 ประกาศ:" |
| ส่วน Recent Activity | สมัครฟัง `/alerts` ด้วย `.limitToLast(10)` และแสดงไอคอนตาม `type` (`temp` = เทอร์โมมิเตอร์, อื่น ๆ = เครื่องหมายถูก) |

#### 3.6.4 โมดูลทางเลือก `public/js/notifications_page.js` (ไม่ได้ถูกโหลดโดยหน้าใด)

เป็นรุ่นออกแบบทางเลือกที่ใช้ LINE Messaging API แบบคิวข้อความ โดย
- เก็บการตั้งค่า `channel_access_token`, `email_receiver`, `is_active` ใน `/settings/notifications`
- ฟังก์ชัน `sendBroadcast()` เขียนข้อความลง `/messages/outbox` ด้วยสถานะ `pending` เพื่อรอให้ Bot/Backend นำไปประมวลผล (รูปแบบ **Outbox Pattern**)
- มีรายชื่อสมาชิกทีมแบบค่าคงที่ (Static) สำหรับแสดงผล

### 3.7 Cloud Functions (`functions/`)

อยู่ในสถานะโครงสร้างเริ่มต้น (Scaffold) กำหนดเพียง `setGlobalOptions({ maxInstances: 10 })` เพื่อควบคุมค่าใช้จ่าย ยังไม่มีฟังก์ชัน Trigger ใดถูก Export จึงยังไม่มีการประมวลผลฝั่งเซิร์ฟเวอร์ (คิว `/alerts_queue` และ `/messages/outbox` จึงยังไม่มีตัวประมวลผลภายในโปรเจกต์นี้)

### 3.8 ความสัมพันธ์ระหว่างโมดูล

```mermaid
flowchart TD
    CFG[config.js<br/>window.db / window.auth] --> LOGIN[index.html<br/>LoginPage]
    CFG --> DASH[dashboard_page.js<br/>App]
    CFG --> ANA[analytics_page.js<br/>AnalyticsApp]
    NOTI[notifications.html<br/>NotificationPage<br/>เริ่มต้น Firebase เอง]

    LOGIN -- สำเร็จ --> DASH
    DASH -- ไม่ได้ล็อกอิน --> LOGIN
    DASH -- แถบนำทาง --> ANA
    DASH -- แถบนำทาง --> NOTI
    ANA -- แถบนำทาง --> DASH
    ANA -- แถบนำทาง --> NOTI
    NOTI -- แถบนำทาง --> DASH
    NOTI -- แถบนำทาง --> ANA
```

ทุกหน้า (ยกเว้น Login) มี **แถบนำทางด้านล่าง (Bottom Navigation Bar)** 4 เมนู ได้แก่ หน้าแรก, ควบคุม, สถานะ/วิเคราะห์ และแจ้งเตือน ซึ่งเป็นการนำทางระหว่างไฟล์ HTML (Multi-Page Application) ขณะที่ภายในหน้า Dashboard ใช้การสลับแท็บด้วยสถานะ `activeTab` (Single-Page ภายในหน้า)

---

## 4. ความสัมพันธ์ของข้อมูล (Data Flow / Database Schema)

### 4.1 โครงสร้างฐานข้อมูล Firebase Realtime Database

Firebase Realtime Database จัดเก็บข้อมูลเป็นโครงสร้างต้นไม้ JSON (JSON Tree) โดยโครงสร้างที่สกัดได้จากโค้ดมีดังนี้

```text
mushroom-smart-farm-default-rtdb (root)
├── sensor/                          ← เขียนโดย ESP32, อ่านโดย Dashboard
│   ├── temp_c: number               (อุณหภูมิ °C)
│   ├── hum_air: number              (ความชื้นอากาศ %)
│   ├── soil_moisture: number        (ความชื้นดิน %)
│   └── gas_raw: number              (ค่าก๊าซสเกล 0–10)
│
├── control/                         ← เขียนโดย Dashboard, อ่านโดย ESP32 และ Dashboard
│   ├── fan_status: number (0–10)
│   ├── water_pump: number (0–10)
│   └── light_status: number (0–10)
│
├── houses/                          ← CRUD โดย Dashboard
│   └── {pushId}/
│       ├── name: string
│       ├── status: "online" | "offline"
│       └── createdAt: number (Unix ms)
│
├── settings/
│   └── notifications/               ← อ่าน/เขียนโดยหน้า Notifications
│       ├── line_webhook: string     (URL ของ Make.com Webhook)
│       ├── email_receiver: string   (อีเมลคั่นด้วย ", ")
│       ├── updated_at: ServerTimestamp
│       ├── channel_access_token?: string   (เฉพาะโมดูลทางเลือก)
│       └── is_active?: boolean              (เฉพาะโมดูลทางเลือก)
│
├── alerts/                          ← ประวัติการแจ้งเตือน (อ่านล่าสุด 10 รายการ)
│   └── {pushId}/
│       ├── message: string
│       ├── time: number (Unix ms)
│       └── type: string ("info" | "temp")
│
├── alerts_queue/                    ← คิวงานแจ้งเตือนสำหรับผู้ประมวลผลภายนอก
│   └── {pushId}/
│       ├── message: string
│       ├── emails: string
│       ├── timestamp: string (รูปแบบ th-TH)
│       ├── sender: "Smart Farm Admin"
│       └── status: "pending"
│
├── messages/
│   └── outbox/                      ← (เฉพาะโมดูลทางเลือก notifications_page.js)
│       └── {pushId}/
│           ├── message, type:"broadcast", timestamp, status:"pending", target_token
│
└── artifacts/
    └── {appId}/public/data/logs/    ← อ่านโดยหน้า Analytics (ล่าสุด 20 รายการ)
        └── {id}/
            ├── temp_c | temp
            ├── hum_air | humid
            └── ts | timestamp
```

### 4.2 ตารางสรุปเส้นทางข้อมูล (Data Path Matrix)

| เส้นทาง (Path) | ผู้เขียน (Writer) | ผู้อ่าน (Reader) | รูปแบบการเข้าถึง |
|---|---|---|---|
| `/sensor` | ESP32 (`updateNode`) | Dashboard | Real-time Listener (`on('value')`) |
| `/control` | Dashboard (`update`) | ESP32 (`getInt` แบบ Polling), Dashboard | Polling ทุก ~2 วินาที / Real-time Listener |
| `/houses` | Dashboard (`push`/`update`/`remove`) | Dashboard | Real-time Listener |
| `/settings/notifications` | หน้า Notifications (Debounce 400 ms) | หน้า Notifications | Real-time Listener + LocalStorage Cache |
| `/alerts` | หน้า Notifications (`push`) | หน้า Notifications | Real-time Listener (`limitToLast(10)`) |
| `/alerts_queue` | หน้า Notifications (`push`) | *(ยังไม่มีผู้ประมวลผลในโปรเจกต์)* | Queue |
| `/messages/outbox` | `notifications_page.js` (ไม่ได้ใช้งาน) | *(ยังไม่มีผู้ประมวลผล)* | Queue / Outbox |
| `artifacts/{appId}/public/data/logs` | *(ไม่พบผู้เขียนในโปรเจกต์)* | Analytics | Real-time Listener (`limitToLast(20)`) |

### 4.3 แหล่งข้อมูลภายนอก (External Data Stores)

| แหล่งข้อมูล | โครงสร้าง | ผู้เขียน | ผู้อ่าน |
|---|---|---|---|
| Google Sheets (`Sheet1`) | คอลัมน์ A = เวลา, B = อุณหภูมิ, C = ความชื้น | Make.com (รับ JSON จาก ESP32 ทุก 10 นาที) | หน้า Analytics ผ่าน gviz API |
| `localStorage['farm_notification_settings']` | `{line_webhook, email_receiver, updated_at}` | หน้า Notifications | หน้า Notifications |

### 4.4 ทิศทางการไหลของข้อมูล (Data Flow)

#### 4.4.1 การไหลของข้อมูลเซนเซอร์ (Monitoring Flow – Uplink)

```mermaid
sequenceDiagram
    participant ESP as ESP32
    participant DB as Firebase RTDB (/sensor)
    participant D as Dashboard
    participant MK as Make.com
    participant GS as Google Sheets
    participant A as Analytics

    loop ทุก ~2 วินาที
        ESP->>ESP: อ่านค่าเซนเซอร์ / คำนวณค่า
        ESP->>DB: updateNode(/sensor, {temp_c, hum_air, soil_moisture, gas_raw})
        DB-->>D: on('value') → อัปเดต mainSensor และ tempHistory
        D->>D: วาด Control Chart ใหม่
    end
    loop ทุก 10 นาที
        ESP->>MK: HTTP POST JSON
        MK->>GS: เพิ่มแถวข้อมูล
    end
    A->>GS: fetch gviz/tq?tqx=out:json
    GS-->>A: ข้อมูลทั้งชีต
    A->>A: Parse → Clean → คำนวณค่าเฉลี่ยรายชั่วโมง/กลางวัน/กลางคืน
```

#### 4.4.2 การไหลของคำสั่งควบคุม (Control Flow – Downlink)

```mermaid
sequenceDiagram
    participant U as ผู้ใช้
    participant D as Dashboard
    participant DB as Firebase RTDB (/control)
    participant ESP as ESP32
    participant R as รีเลย์ปั๊มน้ำ (GPIO 25)

    U->>D: กดปุ่ม ON / OFF / ระดับ 0–10
    D->>DB: update({water_pump: level})
    DB-->>D: on('value') → อัปเดตสถานะปุ่ม
    loop ทุก ~2 วินาที
        ESP->>DB: getInt(/control/water_pump)
        DB-->>ESP: level
        alt level > 0
            ESP->>R: digitalWrite(HIGH) – เปิด
        else level = 0
            ESP->>R: digitalWrite(LOW) – ปิด
        end
    end
```

#### 4.4.3 การไหลของการยืนยันตัวตน (Authentication Flow)

1. ผู้ใช้กรอกอีเมล/รหัสผ่านในหน้า `index.html`
2. เรียก `firebase.auth().signInWithEmailAndPassword()` ไปยัง Firebase Authentication
3. เมื่อสำเร็จ SDK จะเก็บ Session ไว้ในเบราว์เซอร์ และเปลี่ยนเส้นทางไป `dashboard.html`
4. หน้า Dashboard ตรวจสอบด้วย `onAuthStateChanged()` หากไม่มีผู้ใช้จะส่งกลับหน้า Login และจะเริ่มสมัครฟังฐานข้อมูลเมื่อยืนยันตัวตนสำเร็จแล้วเท่านั้น
5. การออกจากระบบเรียก `auth.signOut()`

### 4.5 แผนภาพความสัมพันธ์ของเอนทิตี (Conceptual ER Diagram)

```mermaid
erDiagram
    USER ||--o{ HOUSE : "จัดการ"
    USER ||--|| CONTROL : "สั่งงาน"
    USER ||--o{ ALERT : "สร้าง"
    USER ||--|| NOTIFICATION_SETTINGS : "กำหนดค่า"
    DEVICE_ESP32 ||--|| SENSOR : "เขียนค่า"
    DEVICE_ESP32 ||--|| CONTROL : "อ่านคำสั่ง"
    DEVICE_ESP32 ||--o{ SHEET_ROW : "ส่งผ่าน Make.com"
    HOUSE ||--o| SENSOR : "ผูกเฉพาะโรงเรือนแรก"
    ALERT ||--|| ALERT_QUEUE : "สร้างคู่กัน"

    USER { string email string uid }
    HOUSE { string pushId string name string status number createdAt }
    SENSOR { number temp_c number hum_air number soil_moisture number gas_raw }
    CONTROL { number fan_status number water_pump number light_status }
    ALERT { string message number time string type }
    ALERT_QUEUE { string message string emails string timestamp string sender string status }
    NOTIFICATION_SETTINGS { string line_webhook string email_receiver number updated_at }
    SHEET_ROW { string timestamp number temp number humid }
```

---

## 5. ข้อสังเกตทางเทคนิคและข้อจำกัดของระบบ

ส่วนนี้รวบรวมข้อเท็จจริงที่พบจากโค้ด เพื่อใช้ประกอบหัวข้อ "ข้อจำกัดของระบบ" และ "ข้อเสนอแนะ" ในเล่มปริญญานิพนธ์

### 5.1 ด้านฟังก์ชันการทำงาน

| ลำดับ | ข้อสังเกต | ผลกระทบ |
|:---:|---|---|
| 1 | ค่าอุณหภูมิและความชื้นอากาศในเฟิร์มแวร์เป็นค่าสุ่มจำลอง (`random()`) โดยมีคอมเมนต์ระบุให้เปลี่ยนเป็นเซนเซอร์ DHT22 | ข้อมูลอุณหภูมิ/ความชื้นยังไม่ใช่ค่าจากสภาพแวดล้อมจริง |
| 2 | เฟิร์มแวร์ควบคุมเฉพาะ `water_pump` และตีความระดับ 0–10 เป็นเปิด/ปิด | การปรับระดับ และการควบคุมพัดลม/ไฟ ยังไม่มีผลต่อฮาร์ดแวร์ |
| 3 | `/sensor` มีเพียงชุดเดียว และผูกกับโรงเรือนลำดับแรกเท่านั้น | ระบบหลายโรงเรือนยังไม่สามารถแยกค่าเซนเซอร์ต่อโรงเรือนได้ |
| 4 | ค่าขอบเขตของ Control Chart เป็นค่าคงที่ ไม่ได้คำนวณจากค่าส่วนเบี่ยงเบนมาตรฐานจริง | การเฝ้าระวังเชิงสถิติยังไม่ปรับตามข้อมูล |
| 5 | Webhook จากหน้าแจ้งเตือนส่งค่า `temp_c: "32.0"` และ `hum_air: "80"` แบบคงที่ | ข้อความแจ้งเตือนไม่สะท้อนค่าเซนเซอร์ปัจจุบัน |
| 6 | เส้นทาง `artifacts/{appId}/public/data/logs` ไม่มีผู้เขียนข้อมูลในโปรเจกต์ | ตาราง Real-time Logs ในหน้า Analytics จะว่างเปล่า |
| 7 | คิว `/alerts_queue` และ `/messages/outbox` ยังไม่มีผู้ประมวลผล (Cloud Functions ยังว่าง) | ข้อมูลในคิวจะคงสถานะ `pending` |
| 8 | ยังไม่มีการแจ้งเตือนอัตโนมัติเมื่อค่าเซนเซอร์เกินเกณฑ์ การแจ้งเตือนทั้งหมดเริ่มจากผู้ใช้กดส่ง | — |
| 9 | ไฟล์ `login_page.js`, `notifications_page.js` และ `css/style.css` ไม่ได้ถูกอ้างอิงจากหน้าใด | เป็นโค้ดสำรอง/รุ่นทดลอง |
| 10 | `analytics.html` โหลด `auth.js` ซึ่งใช้ `import` แบบ ES Module ผ่านแท็ก `<script>` ปกติ (ไม่มี `type="module"`) | สคริปต์ดังกล่าวจะเกิด Syntax Error และไม่ทำงาน หน้า Analytics จึงไม่มีการตรวจสอบสิทธิ์ผู้ใช้ |
| 11 | หน้า Notifications ไม่โหลด Firebase Auth และไม่ตรวจสอบสถานะล็อกอิน | ผู้ที่ทราบ URL สามารถเข้าถึงหน้าได้โดยตรง |

### 5.2 ด้านความปลอดภัย

| ลำดับ | ข้อสังเกต | ข้อเสนอแนะ |
|:---:|---|---|
| 1 | `database.rules.json` กำหนด `.read: true` และ `.write: true` ที่ราก | กำหนดกฎให้อ่าน-เขียนได้เฉพาะ `auth != null` และแยกสิทธิ์ตามเส้นทาง (เช่น ให้อุปกรณ์เขียนได้เฉพาะ `/sensor`) |
| 2 | รหัสผ่าน Wi-Fi, Database Secret (Legacy Token) และ URL Webhook ถูกเขียนไว้ตรงในเฟิร์มแวร์ | แยกเก็บในไฟล์ตั้งค่าที่ไม่ถูก Commit และเปลี่ยนไปใช้ Service Account / Custom Token |
| 3 | EmailJS Public Key, Service ID, Template ID และอีเมลเริ่มต้นอยู่ในโค้ดฝั่งเบราว์เซอร์ | ย้ายการส่งอีเมลไปยัง Cloud Functions |
| 4 | Firebase Web Config (apiKey ฯลฯ) อยู่ในโค้ดฝั่งไคลเอนต์ | เป็นแนวปฏิบัติปกติของ Firebase แต่ต้องอาศัย Security Rules ที่รัดกุมร่วมด้วย |

### 5.3 ด้านสถาปัตยกรรมและประสิทธิภาพ

| ลำดับ | ข้อสังเกต | ข้อเสนอแนะ |
|:---:|---|---|
| 1 | ใช้ Babel Standalone แปลง JSX บนเบราว์เซอร์ขณะรันไทม์ | ใช้เครื่องมือ Build (เช่น Vite) เพื่อลดเวลาโหลดหน้าเว็บ |
| 2 | โหลดไลบรารีบางตัวด้วยเวอร์ชัน `@latest` หรือไม่ระบุเวอร์ชัน | ตรึงเวอร์ชัน (Version Pinning) เพื่อความเสถียร |
| 3 | ESP32 ใช้การ Polling `/control` ทุก ~2 วินาที | ใช้ Stream Listener (`Firebase.beginStream`) เพื่อลดความหน่วงและปริมาณการเรียก |
| 4 | การตั้งค่า Firebase ถูกประกาศซ้ำในหลายไฟล์ (`config.js`, `notifications.html`, `notifications_page.js`) | รวมให้ใช้ `config.js` เป็นแหล่งเดียว |
| 5 | Dashboard สร้างอินสแตนซ์ Chart.js ใหม่ทั้งหมดทุกครั้งที่ข้อมูลเปลี่ยน | ใช้ `chart.update()` แทนการทำลายและสร้างใหม่ |

---

> **สรุป:** ระบบฟาร์มเห็ดอัจฉริยะนี้ใช้สถาปัตยกรรม IoT แบบสามชั้น โดยมี Firebase Realtime Database เป็นศูนย์กลางการแลกเปลี่ยนข้อมูลแบบเรียลไทม์ระหว่างอุปกรณ์ ESP32 กับเว็บแอปพลิเคชันที่พัฒนาด้วย React ระบบรองรับการติดตามสภาพแวดล้อม การควบคุมอุปกรณ์จากระยะไกล การวิเคราะห์ข้อมูลย้อนหลังผ่าน Google Sheets และการแจ้งเตือนหลายช่องทาง ทั้งนี้ยังมีประเด็นด้านความปลอดภัยของฐานข้อมูล การเชื่อมต่อเซนเซอร์จริง และการประมวลผลฝั่งเซิร์ฟเวอร์ ที่สามารถพัฒนาต่อยอดได้ในอนาคต
