-- ============================================================
-- Hostel Management System - Production Ready Database Schema
-- Database: hostel_database
-- ============================================================

DROP DATABASE IF EXISTS hostel_database;
CREATE DATABASE hostel_database CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hostel_database;

-- 1. Admins / Staff Table
CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE,
  role ENUM('superadmin', 'warden', 'accountant', 'caretaker') DEFAULT 'warden',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default Admin Credentials (Username: admin, Password: admin123 | Username: radhey, Password: god / admin123)
INSERT INTO admins (username, password_hash, full_name, email, role) VALUES
('admin', '$2b$10$dNe.nPxpXYxlUSSOGxPk1.2azjTSwui1ik8IrtbhnfIjX7RsQUPVS', 'Chief Warden', 'admin@csjmu.ac.in', 'superadmin'),
('radhey', '$2b$10$dNe.nPxpXYxlUSSOGxPk1.2azjTSwui1ik8IrtbhnfIjX7RsQUPVS', 'Rajyavardhan Radhey', 'radhey@csjmu.ac.in', 'warden');

-- 2. Hostels Table
CREATE TABLE hostels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) UNIQUE NOT NULL,
  type ENUM('boys', 'girls', 'co-ed') DEFAULT 'boys',
  address VARCHAR(255) NOT NULL,
  total_capacity INT DEFAULT 100,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO hostels (id, name, type, address, total_capacity) VALUES
(1, 'Shiva ji Boys Hostel', 'boys', 'CSJMU Campus North Wing, Kanpur', 150),
(2, 'Sawaran Girls Hostel', 'girls', 'CSJMU Campus South Wing, Kanpur', 120);

-- 3. Dedicated Rooms Table (Track capacity, floor, type & occupancy)
CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hostel_id INT NOT NULL,
  room_number VARCHAR(20) NOT NULL,
  floor INT DEFAULT 1,
  capacity INT DEFAULT 2,
  room_type ENUM('standard_non_ac', 'standard_ac', 'deluxe_ac') DEFAULT 'standard_non_ac',
  monthly_rent DECIMAL(10,2) DEFAULT 3500.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_hostel_room (hostel_id, room_number),
  FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON DELETE CASCADE
);

-- Seed Rooms for Hostel 1 & 2
INSERT INTO rooms (id, hostel_id, room_number, floor, capacity, room_type, monthly_rent) VALUES
(1, 1, '101', 1, 2, 'standard_non_ac', 3000.00),
(2, 1, '102', 1, 2, 'standard_non_ac', 3000.00),
(3, 1, '103', 1, 2, 'standard_ac', 4500.00),
(4, 1, '104', 1, 2, 'standard_ac', 4500.00),
(5, 1, '105', 1, 3, 'standard_non_ac', 2500.00),
(6, 2, '201', 2, 2, 'standard_non_ac', 3000.00),
(7, 2, '202', 2, 2, 'standard_non_ac', 3000.00),
(8, 2, '203', 2, 2, 'standard_ac', 4500.00),
(9, 2, '204', 2, 2, 'standard_ac', 4500.00),
(10, 2, '205', 2, 3, 'standard_non_ac', 2500.00);

-- 4. Students Table (With password hash, emergency details, parent contact, room ref)
CREATE TABLE students (
  student_id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(150) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  hostel_id INT NOT NULL,
  room_id INT NULL,
  parent_name VARCHAR(150),
  parent_phone VARCHAR(20),
  emergency_contact VARCHAR(20),
  blood_group VARCHAR(10) DEFAULT 'O+',
  address TEXT,
  status ENUM('active', 'vacated', 'suspended') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON UPDATE CASCADE ON DELETE SET NULL
);

-- Default Student password is: student123
INSERT INTO students 
(student_id, name, email, password_hash, phone, hostel_id, room_id, parent_name, parent_phone, emergency_contact, blood_group, address, status) VALUES
('S001', 'Rahul Sharma', 'rahul.s@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9876543210', 1, 1, 'Manoj Sharma', '9876543201', '9876543202', 'B+', 'Flat 402, Civil Lines, Kanpur', 'active'),
('S002', 'Anjali Verma', 'anjali.v@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9123456780', 2, 6, 'Rajesh Verma', '9123456701', '9123456702', 'O+', 'Sector 15, Vasundhara, Ghaziabad', 'active'),
('S003', 'Amit Kumar', 'amit.k@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9988776655', 1, 1, 'Suresh Kumar', '9988776601', '9988776602', 'A+', 'House 22, Gomti Nagar, Lucknow', 'active'),
('S004', 'Priya Singh', 'priya.s@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9012345678', 2, 6, 'Mahesh Singh', '9012345601', '9012345602', 'AB+', 'Lane 3, Lanka, Varanasi', 'active'),
('S005', 'Vikas Yadav', 'vikas.y@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9090909090', 1, 2, 'Dharmendra Yadav', '9090909001', '9090909002', 'O+', 'Village Chandausi, Moradabad', 'active'),
('S006', 'Neha Gupta', 'neha.g@csjmu.ac.in', '$2b$10$PN7rjEoUDtrzQIRNNtIvq.x.MUpQvYNT0akPCoPQ7Rm6rOPPhQ9wi', '9345678123', 2, 7, 'Sunil Gupta', '9345678101', '9345678102', 'B-', 'Near Clock Tower, Meerut', 'active');

-- 5. Notices Table
CREATE TABLE notices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  audience ENUM('all','hostel') NOT NULL DEFAULT 'all',
  hostel_id INT NULL,
  priority ENUM('normal', 'important', 'urgent') DEFAULT 'normal',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON UPDATE CASCADE ON DELETE SET NULL
);

INSERT INTO notices (title, body, audience, priority) VALUES 
('Semester Reopening Guidelines', 'All students must report to their respective hostels before the 10th of August. Gate biometric verification is mandatory upon arrival.', 'all', 'important'),
('Hostel Mess Maintenance', 'The mess in Shivaji Boys Hostel will operate in the Common Hall this Friday evening due to deep sanitization.', 'hostel', 'normal');

-- 6. Maintenance Requests Table
CREATE TABLE maintenance_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  hostel_id INT NOT NULL,
  room_id INT NULL,
  category VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open','in_progress','closed') DEFAULT 'open',
  admin_remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON UPDATE CASCADE ON DELETE SET NULL
);

INSERT INTO maintenance_requests (student_id, hostel_id, room_id, category, description, status) VALUES
('S001', 1, 1, 'Electrical', 'Ceiling fan regulator is faulty and speed is stuck at maximum.', 'open'),
('S002', 2, 6, 'Plumbing', 'Bathroom tap dripping continuously causing water wastage.', 'in_progress');

-- 7. Leave Applications Table
CREATE TABLE leave_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  hostel_id INT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason VARCHAR(255) NOT NULL,
  parent_consent BOOLEAN DEFAULT TRUE,
  status ENUM('pending','approved','rejected') DEFAULT 'pending',
  admin_remarks VARCHAR(255) NULL,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (hostel_id) REFERENCES hostels(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

INSERT INTO leave_applications (student_id, hostel_id, from_date, to_date, reason, status) VALUES
('S001', 1, '2026-11-10', '2026-11-14', 'Attending Elder Sister Wedding in Delhi', 'approved'),
('S002', 2, '2026-11-18', '2026-11-20', 'Medical Checkup with Family Doctor', 'pending'),
('S003', 1, '2026-11-25', '2026-11-28', 'Festival Leave for Diwali Celebrations', 'pending');

-- 8. Fees & Payments Table
CREATE TABLE fees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  title VARCHAR(150) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  due_date DATE NOT NULL,
  status ENUM('pending', 'paid', 'overdue') DEFAULT 'pending',
  paid_at TIMESTAMP NULL,
  payment_method VARCHAR(50) NULL,
  transaction_id VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE
);

INSERT INTO fees (student_id, title, amount, due_date, status, paid_at, payment_method, transaction_id) VALUES
('S001', 'Hostel Rent & Utility - Semester 1', 18000.00, '2026-09-01', 'paid', '2026-08-28 11:30:00', 'UPI', 'UPI/20260828/88771234'),
('S001', 'Mess & Dining Charges - Nov 2026', 3500.00, '2026-11-05', 'pending', NULL, NULL, NULL),
('S002', 'Hostel Rent & Utility - Semester 1', 18000.00, '2026-09-01', 'paid', '2026-08-30 14:15:00', 'Net Banking', 'NB-99881122'),
('S002', 'Mess & Dining Charges - Nov 2026', 3500.00, '2026-11-05', 'pending', NULL, NULL, NULL),
('S003', 'Hostel Rent & Utility - Semester 1', 18000.00, '2026-09-01', 'overdue', NULL, NULL, NULL);

-- 9. Daily Attendance / Night Gate Pass Table
CREATE TABLE attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  date DATE NOT NULL,
  status ENUM('present', 'absent', 'on_leave', 'late') DEFAULT 'present',
  in_time TIME NULL,
  remarks VARCHAR(255) NULL,
  marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_student_attendance (student_id, date),
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE CASCADE
);

INSERT INTO attendance (student_id, date, status, in_time, remarks) VALUES
('S001', CURDATE(), 'present', '20:45:00', 'Checked in on time'),
('S002', CURDATE(), 'present', '20:55:00', 'Checked in on time'),
('S003', CURDATE(), 'late', '22:15:00', 'Late return with lab pass permission');
