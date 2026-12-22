# 🏛️ Hostel Management System (Enterprise Edition)

[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green?logo=node.js)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-v5.x-black?logo=express)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0%2B-blue?logo=mysql)](https://www.mysql.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/radheyyyyy/Hostel-Management-System/pulls)

A modern, full-stack, production-ready **Hostel Management System** tailored for universities, engineering colleges, and residential institutions. Built with high-aesthetic Vanilla JS/CSS, Node.js with MySQL connection pooling, secure password hashing, automated bed capacity guards, digital leave sanctioning, maintenance ticket dispatching, fee demands, and night curfew check-in tracking.

---

## 🌟 Key Highlights & Architecture

### 🛡️ 1. Warden & Administrator Command Center
- **Live Campus Metrics**: Real-time overview of active residents, bed occupancy rates, pending leaves, open maintenance tickets, and fee collection summaries.
- **Resident Directory & Allocations**: Complete CRUD with dynamic multi-criteria search (by name, student ID, mobile, or room), hostel filters, and guardian contacts.
- **Capacity Guard & Room Inventory**: Live bed availability tracking across floors, AC / Non-AC room types, and automatic prevention of over-allocations.
- **Digital Leave Sanctioning**: Inspect student outstation departure dates, emergency reasons, parent consent verification, and approve/reject with remarks.
- **Maintenance Operations Desk**: Categorized repair ticketing (Electrical, Plumbing, Wi-Fi, Carpentry, Housekeeping) with real-time status dispatch (`Open`, `In Progress`, `Closed`).
- **Fee Demands & Collection Ledger**: Generate fee invoices (room rent, mess charges, caution deposits) and record transaction settlement receipts.
- **Night Curfew & Gate Attendance**: Track student returns against 10:00 PM curfew (`Present`, `Late`, `Absent`, `On Leave`).
- **Targeted Notice Broadcasts**: Publish announcements campus-wide or targeted to specific hostels with urgency prioritization (`Normal`, `Important`, `Urgent`).

### 🎓 2. Student Resident Portal
- **Allocated Room & Hostel Identity**: View allocated room number, floor, room specification, and monthly tariff.
- **Emergency & Guardian Profile**: Keep blood group, local emergency contact, and permanent residential address updated.
- **Digital Leave Pass Submission**: Apply for holidays or family functions with integrated parent consent acknowledgment.
- **Instant Maintenance Reporting**: Submit room issues with description and follow warden remarks.
- **Fee Ledger & Online Payment**: View due invoices and simulate instant fee settlement with generated transaction receipts.
- **Resident Notice Board**: Real-time broadcast stream relevant to their specific hostel and campus.
- **Self-Service Password Management**: Securely change account passwords anytime.
- **RFID Entry / Exit Status**: Check live `INSIDE HOSTEL (IN)` / `OUTSIDE HOSTEL (OUT)` status, last gate scan time, assigned RFID UID, and personal scan history.

### 📡 3. RFID Entry / Exit System
Run the idempotent migration after importing `database/hostel_mgmt.sql`:
```bash
mysql -u root -p < database/entry_exit_migration.sql
```
- **Gate Scanner Kiosk (`rfid-scanner.html`)**: Supports USB keyboard-wedge RFID readers (auto-focus input) and manual/quick-test scans, with Auto-Toggle (`IN` ↔ `OUT`), Force `IN`, and Force `OUT` modes.
- **Warden Live View (`entry-exit-warden.html`)**: Live `IN`/`OUT` summary cards, search & status filters, inline RFID UID assignment, manual override, and filterable scan logs.
- **Student Live View (`student-entry-status.html`)**: Personal live presence status and entry/exit history with auto-refresh.
- **Hardware API (`POST /api/entry/scan`)**: ESP32/Arduino readers can POST `{ "uid": "UID1001", "gate": "Main Gate" }` directly to the backend.
- Additional endpoints: `POST /api/entry/manual`, `GET /api/entry/status`, `GET /api/entry/status/:student_id`, `GET /api/entry/logs`, `PUT /api/entry/assign-rfid/:student_id`.

---

## 🛠️ Tech Stack

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | HTML5, Modern CSS3, Vanilla JS | Ultra-fast, zero-dependency SPA architecture with customized design system, animated modal engine, and floating toast notifications. |
| **Backend** | Node.js, Express.js (v5) | RESTful API with route modularity and centralized error handling. |
| **Database** | MySQL 8.0 / MariaDB | Relational schema with foreign key constraints, connection pooling (`mysql2/promise`), and UTF-8 collation. |
| **Security** | `bcryptjs`, `dotenv` | Hashed password authentication and environment-segregated configuration. |

---

## 📂 Project Structure

```
Hostel-Management-System/
├── backend/
│   ├── server.js              # Production Express REST API with Connection Pooling
│   ├── package.json           # Dependencies & scripts
│   ├── .env.example           # Environment template (safe for git)
│   └── .env                   # Local credentials (git-ignored)
├── database/
│   └── hostel_mgmt.sql        # Complete production SQL schema & seed data
├── index.html                 # Main Campus Residence Landing Portal
├── admin-login.html           # Warden & Administrator Authentication
├── admin-dashboard.html       # Unified Admin Command Center (8 feature tabs)
├── student-login.html         # Student Resident Authentication
├── student-dashboard.html     # Unified Resident Portal (5 feature tabs)
├── frontend.js                # Reusable API fetcher, modals & toast system
├── styles.css                 # Modern responsive CSS Design System
├── .gitignore                 # Excludes node_modules and .env secrets
├── LICENSE                    # MIT License
└── README.md
```

---

## 🔑 Default Pre-Seeded Accounts

| Role | Portal Login | Username / Student ID | Default Password | Assigned Hostel |
| :--- | :--- | :--- | :--- | :--- |
| **Chief Warden** | `admin-login.html` | `admin` | `admin123` | All Hostels (Superadmin) |
| **Hostel Warden** | `admin-login.html` | `radhey` | `admin123` | All Hostels (Warden) |
| **Resident Student (Boys)** | `student-login.html` | `S001` | `student123` | Shivaji Boys Hostel (Room 101) |
| **Resident Student (Girls)** | `student-login.html` | `S002` | `student123` | Sawaran Girls Hostel (Room 201) |
| **Resident Student** | `student-login.html` | `S003` | `student123` | Shivaji Boys Hostel (Room 101) |

---

## ⚙️ Quickstart Installation & Setup

### 1️⃣ Clone the Repository
```bash
git clone https://github.com/radheyyyyy/Hostel-Management-System.git
cd Hostel-Management-System
```

### 2️⃣ Database Setup
1. Ensure your **MySQL Server** (or XAMPP / WAMP) is active on port `3306`.
2. Import the schema using MySQL CLI or MySQL Workbench / phpMyAdmin:
   ```bash
   mysql -u root -p < database/hostel_mgmt.sql
   ```
   *(This creates `hostel_database` and seeds sample hostels, rooms, students, and invoices).*

### 3️⃣ Backend Setup
1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Create your `.env` configuration file:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` with your MySQL credentials:*
   ```env
   PORT=5500
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD="your_mysql_password"
   DB_NAME=hostel_database
   DB_PORT=3306
   ```

4. Launch the API server:
   ```bash
   node server.js
   ```
   You should see:
   ```
   [DB] Connected successfully to MySQL database: hostel_database
   🚀 Hostel Management Backend running on http://localhost:5500
   ```

### 4️⃣ Launch Frontend
- Open [`index.html`](file:///e:/VS/project/Hostel-Management-System-main/Hostel-Management-System-main/index.html) in any modern web browser or run it with Live Server.

---

## 👨‍💻 Author & Acknowledgments

* **Author**: Rajyavardhan Radhey ([@radheyyyyy](https://github.com/radheyyyyy))
* **Degree**: B.Tech / BCA - CSE (Artificial Intelligence)
* **University**: Chhatrapati Shahu Ji Maharaj University (CSJMU), Kanpur
* **Project**: Academic Full-Stack Database Management Demonstration

---

## 🤝 Contributing
1. Fork the Project (`https://github.com/radheyyyyy/Hostel-Management-System/fork`)
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📜 License
Distributed under the **MIT License**. See `LICENSE` for more information.
