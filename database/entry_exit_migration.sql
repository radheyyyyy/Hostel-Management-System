-- RFID Entry/Exit System Migration for hostel_database
-- Safe to run multiple times (idempotent).
USE hostel_database;

-- 1. Add rfid_uid column to students if it does not already exist
SET @col_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'students'
    AND COLUMN_NAME = 'rfid_uid'
);
SET @sql_add_col := IF(
  @col_exists = 0,
  'ALTER TABLE students ADD COLUMN rfid_uid VARCHAR(50) NULL UNIQUE AFTER student_id',
  'SELECT "rfid_uid column already exists" AS info'
);
PREPARE stmt FROM @sql_add_col;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Current IN/OUT status per student (fast lookup for student & warden dashboards)
CREATE TABLE IF NOT EXISTS entry_status (
  student_id VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  rfid_uid VARCHAR(50) COLLATE utf8mb4_unicode_ci NULL,
  current_state ENUM('IN', 'OUT') NOT NULL DEFAULT 'IN',
  last_scan_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_gate VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT 'Main Gate',
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id),
  UNIQUE KEY uq_entry_status_rfid_uid (rfid_uid),
  CONSTRAINT fk_entry_status_student
    FOREIGN KEY (student_id) REFERENCES students(student_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Full entry/exit scan history log
CREATE TABLE IF NOT EXISTS entry_exit_logs (
  id INT NOT NULL AUTO_INCREMENT,
  student_id VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  rfid_uid VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  direction ENUM('IN', 'OUT') NOT NULL,
  gate VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT 'Main Gate',
  device_id VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT 'RFID-Scanner',
  scan_source ENUM('rfid', 'manual', 'api') DEFAULT 'rfid',
  scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_entry_logs_student_time (student_id, scanned_at),
  KEY idx_entry_logs_time (scanned_at),
  KEY idx_entry_logs_uid (rfid_uid),
  CONSTRAINT fk_entry_logs_student
    FOREIGN KEY (student_id) REFERENCES students(student_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Assign sample RFID UIDs to seeded students where not yet assigned
UPDATE students SET rfid_uid = 'UID1001' WHERE student_id = 'S001' AND rfid_uid IS NULL;
UPDATE students SET rfid_uid = 'UID1002' WHERE student_id = 'S002' AND rfid_uid IS NULL;
UPDATE students SET rfid_uid = 'UID1003' WHERE student_id = 'S003' AND rfid_uid IS NULL;
UPDATE students SET rfid_uid = 'UID1004' WHERE student_id = 'S004' AND rfid_uid IS NULL;
UPDATE students SET rfid_uid = 'UID1005' WHERE student_id = 'S005' AND rfid_uid IS NULL;
UPDATE students SET rfid_uid = 'UID1006' WHERE student_id = 'S006' AND rfid_uid IS NULL;

-- 5. Initialize entry_status for any student missing a row
INSERT INTO entry_status (student_id, rfid_uid, current_state, last_scan_time, last_gate)
SELECT s.student_id, s.rfid_uid, 'IN', NOW(), 'Main Gate'
FROM students s
WHERE NOT EXISTS (
  SELECT 1 FROM entry_status es WHERE es.student_id = s.student_id
);

-- 6. Seed baseline history entries if entry_exit_logs is empty
INSERT INTO entry_exit_logs (student_id, rfid_uid, direction, gate, device_id, scan_source, scanned_at)
SELECT es.student_id, es.rfid_uid, es.current_state, es.last_gate, 'Initial-Sync', 'api', es.last_scan_time
FROM entry_status es
WHERE es.rfid_uid IS NOT NULL
  AND (SELECT COUNT(*) FROM entry_exit_logs) = 0;
