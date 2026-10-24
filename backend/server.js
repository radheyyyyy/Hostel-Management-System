// server.js - Production-Ready Hostel Management System API
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ===== DATABASE CONNECTION POOL =====
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '',
  database: process.env.DB_NAME || 'hostel_database',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0
};

const pool = mysql.createPool(dbConfig);

// Helper to verify passwords safely (supports bcrypt and fallback plain-text)
function verifyPassword(plain, stored) {
  if (!stored || !plain) return false;
  if (stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(plain, stored);
    } catch (e) {
      return false;
    }
  }
  return plain === stored;
}

// Test Pool Connection on Startup
pool.getConnection()
  .then((conn) => {
    console.log(`[DB] Connected successfully to MySQL database: ${dbConfig.database}`);
    conn.release();
  })
  .catch((err) => {
    console.warn(`[DB WARNING] Could not connect to MySQL (${err.code || err.message}). Please verify MySQL is running and database exists.`);
  });

// ==========================================
// 1. AUTHENTICATION & PROFILE APIs
// ==========================================

// Admin Login
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required' });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, username, password_hash, full_name, email, role FROM admins WHERE username = ?',
      [username.trim()]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }

    const admin = rows[0];
    const isMatch = verifyPassword(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }

    return res.json({
      success: true,
      token: 'ADMIN_SESSION_' + admin.id + '_' + Date.now(),
      admin: {
        id: admin.id,
        username: admin.username,
        full_name: admin.full_name,
        email: admin.email,
        role: admin.role
      }
    });
  } catch (e) {
    console.error('Admin login error:', e);
    return res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// Student Login (Student ID + Password)
app.post('/api/student/login', async (req, res) => {
  const { student_id, password } = req.body || {};
  if (!student_id) {
    return res.status(400).json({ success: false, message: 'Student ID is required' });
  }

  try {
    const [rows] = await pool.execute(`
      SELECT s.student_id, s.name, s.email, s.password_hash, s.phone, s.status,
             s.parent_name, s.parent_phone, s.emergency_contact, s.blood_group, s.address,
             h.id AS hostel_id, h.name AS hostel_name,
             r.id AS room_id, r.room_number, r.floor, r.room_type, r.monthly_rent
      FROM students s
      JOIN hostels h ON h.id = s.hostel_id
      LEFT JOIN rooms r ON r.id = s.room_id
      WHERE s.student_id = ?
    `, [student_id.trim()]);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Student record not found' });
    }

    const student = rows[0];

    // If password provided, verify it. If empty and password_hash exists, check
    if (password) {
      const isMatch = verifyPassword(password, student.password_hash);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Incorrect password' });
      }
    }

    // Do not return password hash to client
    delete student.password_hash;

    return res.json({
      success: true,
      token: 'STUDENT_SESSION_' + student.student_id + '_' + Date.now(),
      student
    });
  } catch (e) {
    console.error('Student login error:', e);
    return res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// Update Student Profile
app.put('/api/student/profile', async (req, res) => {
  const { student_id, phone, emergency_contact, parent_phone, address } = req.body || {};
  if (!student_id) return res.status(400).json({ error: 'student_id required' });

  try {
    await pool.execute(
      `UPDATE students 
       SET phone = COALESCE(?, phone), 
           emergency_contact = COALESCE(?, emergency_contact), 
           parent_phone = COALESCE(?, parent_phone), 
           address = COALESCE(?, address) 
       WHERE student_id = ?`,
      [phone || null, emergency_contact || null, parent_phone || null, address || null, student_id]
    );
    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Student Change Password
app.put('/api/student/change-password', async (req, res) => {
  const { student_id, current_password, new_password } = req.body || {};
  if (!student_id || !current_password || !new_password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const [rows] = await pool.execute('SELECT password_hash FROM students WHERE student_id = ?', [student_id]);
    if (!rows.length) return res.status(404).json({ error: 'Student not found' });

    if (!verifyPassword(current_password, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const newHash = bcrypt.hashSync(new_password, 10);
    await pool.execute('UPDATE students SET password_hash = ? WHERE student_id = ?', [newHash, student_id]);
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 2. DASHBOARD ANALYTICS & STATS
// ==========================================

app.get('/api/admin/stats', async (_req, res) => {
  try {
    const [[studentsCount]] = await pool.execute("SELECT COUNT(*) AS total FROM students WHERE status = 'active'");
    const [[hostelsCount]] = await pool.execute("SELECT COUNT(*) AS total FROM hostels");
    const [[roomsStats]] = await pool.execute(`
      SELECT 
        COUNT(id) AS total_rooms,
        COALESCE(SUM(capacity), 0) AS total_capacity
      FROM rooms
    `);

    const [[occupiedCount]] = await pool.execute(`
      SELECT COUNT(*) AS occupied_beds 
      FROM students 
      WHERE room_id IS NOT NULL AND status = 'active'
    `);

    const [[pendingLeaves]] = await pool.execute("SELECT COUNT(*) AS total FROM leave_applications WHERE status = 'pending'");
    const [[openComplaints]] = await pool.execute("SELECT COUNT(*) AS total FROM maintenance_requests WHERE status != 'closed'");
    const [[feesStats]] = await pool.execute(`
      SELECT 
        COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) AS pending_amount,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS collected_amount
      FROM fees
    `);

    const totalCapacity = Number(roomsStats.total_capacity) || 0;
    const occupiedBeds = Number(occupiedCount.occupied_beds) || 0;
    const availableBeds = Math.max(0, totalCapacity - occupiedBeds);
    const occupancyRate = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;

    res.json({
      success: true,
      stats: {
        total_students: studentsCount.total,
        total_hostels: hostelsCount.total,
        total_rooms: roomsStats.total_rooms,
        total_capacity: totalCapacity,
        occupied_beds: occupiedBeds,
        available_beds: availableBeds,
        occupancy_rate: occupancyRate,
        pending_leaves: pendingLeaves.total,
        open_complaints: openComplaints.total,
        pending_fees: Number(feesStats.pending_amount),
        collected_fees: Number(feesStats.collected_amount)
      }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 3. HOSTELS & ROOMS MANAGEMENT
// ==========================================

// List Hostels
app.get('/api/hostels', async (_req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT h.*, 
        COUNT(DISTINCT r.id) AS total_rooms,
        COUNT(DISTINCT s.student_id) AS total_students
      FROM hostels h
      LEFT JOIN rooms r ON r.hostel_id = h.id
      LEFT JOIN students s ON s.hostel_id = h.id AND s.status = 'active'
      GROUP BY h.id
      ORDER BY h.name
    `);
    res.json({ hostels: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Add Hostel
app.post('/api/hostels', async (req, res) => {
  const { name, address, type, total_capacity } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Hostel name is required' });

  try {
    await pool.execute(
      'INSERT INTO hostels (name, address, type, total_capacity) VALUES (?, ?, ?, ?)',
      [name, address || '', type || 'boys', Number(total_capacity) || 100]
    );
    res.json({ success: true, message: 'Hostel created successfully' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Hostel name already exists' });
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// List All Rooms with Live Occupancy
app.get('/api/rooms', async (req, res) => {
  const { hostel_id } = req.query || {};
  try {
    let sql = `
      SELECT r.id, r.hostel_id, r.room_number, r.floor, r.capacity, r.room_type, r.monthly_rent,
             h.name AS hostel_name,
             COUNT(s.student_id) AS occupied_beds,
             (r.capacity - COUNT(s.student_id)) AS available_beds
      FROM rooms r
      JOIN hostels h ON h.id = r.hostel_id
      LEFT JOIN students s ON s.room_id = r.id AND s.status = 'active'
    `;
    const params = [];
    if (hostel_id) {
      sql += ' WHERE r.hostel_id = ?';
      params.push(hostel_id);
    }
    sql += ' GROUP BY r.id ORDER BY h.name, r.floor, r.room_number';

    const [rows] = await pool.execute(sql, params);
    res.json({ rooms: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Add Room
app.post('/api/rooms', async (req, res) => {
  const { hostel_id, room_number, floor, capacity, room_type, monthly_rent } = req.body || {};
  if (!hostel_id || !room_number) {
    return res.status(400).json({ error: 'hostel_id and room_number are required' });
  }

  try {
    await pool.execute(
      `INSERT INTO rooms (hostel_id, room_number, floor, capacity, room_type, monthly_rent)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        Number(hostel_id),
        room_number.trim(),
        Number(floor) || 1,
        Number(capacity) || 2,
        room_type || 'standard_non_ac',
        Number(monthly_rent) || 3000.00
      ]
    );
    res.json({ success: true, message: 'Room added successfully' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Room number already exists in this hostel' });
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 4. STUDENTS MANAGEMENT (CRUD + Room Allocation)
// ==========================================

// List Students with Full Details & Filter/Search
app.get('/api/students', async (req, res) => {
  const { search, hostel_id, room_id, status } = req.query || {};

  try {
    let sql = `
      SELECT s.student_id, s.name, s.email, s.phone, s.status, s.blood_group,
             s.parent_name, s.parent_phone, s.emergency_contact, s.address, s.created_at,
             h.id AS hostel_id, h.name AS hostel_name,
             r.id AS room_id, r.room_number, r.floor, r.room_type,
             COALESCE(SUM(CASE WHEN f.status != 'paid' THEN f.amount ELSE 0 END), 0) AS pending_dues
      FROM students s
      JOIN hostels h ON h.id = s.hostel_id
      LEFT JOIN rooms r ON r.id = s.room_id
      LEFT JOIN fees f ON f.student_id = s.student_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (s.student_id LIKE ? OR s.name LIKE ? OR s.phone LIKE ? OR r.room_number LIKE ?)';
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }
    if (hostel_id) {
      sql += ' AND s.hostel_id = ?';
      params.push(hostel_id);
    }
    if (room_id) {
      sql += ' AND s.room_id = ?';
      params.push(room_id);
    }
    if (status) {
      sql += ' AND s.status = ?';
      params.push(status);
    }

    sql += ' GROUP BY s.student_id ORDER BY s.created_at DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ students: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Add New Student
app.post('/api/students', async (req, res) => {
  const {
    student_id, name, email, password, phone, hostel_id, room_id,
    parent_name, parent_phone, emergency_contact, blood_group, address
  } = req.body || {};

  if (!student_id || !name || !hostel_id) {
    return res.status(400).json({ error: 'student_id, name, and hostel_id are required' });
  }

  try {
    // If room is assigned, check if it has capacity
    if (room_id) {
      const [[roomInfo]] = await pool.execute(`
        SELECT r.capacity, COUNT(s.student_id) AS current_occupied
        FROM rooms r
        LEFT JOIN students s ON s.room_id = r.id AND s.status = 'active'
        WHERE r.id = ?
        GROUP BY r.id
      `, [room_id]);

      if (!roomInfo) return res.status(404).json({ error: 'Assigned room not found' });
      if (roomInfo.current_occupied >= roomInfo.capacity) {
        return res.status(400).json({ error: 'Selected room is already at full capacity!' });
      }
    }

    // Default password is 'student123' if not provided
    const passToHash = password || 'student123';
    const password_hash = bcrypt.hashSync(passToHash, 10);

    await pool.execute(
      `INSERT INTO students 
       (student_id, name, email, password_hash, phone, hostel_id, room_id, parent_name, parent_phone, emergency_contact, blood_group, address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student_id.trim(),
        name.trim(),
        email ? email.trim() : `${student_id.toLowerCase()}@hostel.local`,
        password_hash,
        phone || '',
        Number(hostel_id),
        room_id ? Number(room_id) : null,
        parent_name || '',
        parent_phone || '',
        emergency_contact || '',
        blood_group || 'O+',
        address || ''
      ]
    );

    res.json({ success: true, message: 'Student registered successfully' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Student ID or Email already exists in records' });
    }
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Update Student
app.put('/api/students/:id', async (req, res) => {
  const id = req.params.id;
  const {
    name, email, phone, hostel_id, room_id, status,
    parent_name, parent_phone, emergency_contact, blood_group, address
  } = req.body || {};

  try {
    // Validate room capacity if changing room
    if (room_id) {
      const [[roomInfo]] = await pool.execute(`
        SELECT r.capacity, COUNT(s.student_id) AS current_occupied
        FROM rooms r
        LEFT JOIN students s ON s.room_id = r.id AND s.status = 'active' AND s.student_id != ?
        WHERE r.id = ?
        GROUP BY r.id
      `, [id, room_id]);

      if (roomInfo && roomInfo.current_occupied >= roomInfo.capacity) {
        return res.status(400).json({ error: 'Selected room has reached max capacity' });
      }
    }

    const [r] = await pool.execute(
      `UPDATE students 
       SET name = COALESCE(?, name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone),
           hostel_id = COALESCE(?, hostel_id),
           room_id = ?,
           status = COALESCE(?, status),
           parent_name = COALESCE(?, parent_name),
           parent_phone = COALESCE(?, parent_phone),
           emergency_contact = COALESCE(?, emergency_contact),
           blood_group = COALESCE(?, blood_group),
           address = COALESCE(?, address)
       WHERE student_id = ?`,
      [
        name || null,
        email || null,
        phone || null,
        hostel_id ? Number(hostel_id) : null,
        room_id ? Number(room_id) : null,
        status || null,
        parent_name || null,
        parent_phone || null,
        emergency_contact || null,
        blood_group || null,
        address || null,
        id
      ]
    );

    if (!r.affectedRows) return res.status(404).json({ error: 'Student not found' });
    res.json({ success: true, message: 'Student updated successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Delete Student
app.delete('/api/students/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const [r] = await pool.execute('DELETE FROM students WHERE student_id = ?', [id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Student not found' });
    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 5. FEES & BILLING MANAGEMENT
// ==========================================

// List all fee records (Admin)
app.get('/api/fees', async (req, res) => {
  const { status, student_id } = req.query || {};
  try {
    let sql = `
      SELECT f.*, s.name AS student_name, h.name AS hostel_name, r.room_number
      FROM fees f
      JOIN students s ON s.student_id = f.student_id
      JOIN hostels h ON h.id = s.hostel_id
      LEFT JOIN rooms r ON r.id = s.room_id
      WHERE 1=1
    `;
    const params = [];
    if (status) {
      sql += ' AND f.status = ?';
      params.push(status);
    }
    if (student_id) {
      sql += ' AND f.student_id = ?';
      params.push(student_id);
    }
    sql += ' ORDER BY f.due_date ASC, f.id DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ fees: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Get Student Fees (Student Portal)
app.get('/api/fees/student/:student_id', async (req, res) => {
  const { student_id } = req.params;
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM fees WHERE student_id = ? ORDER BY due_date DESC',
      [student_id]
    );
    res.json({ fees: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Create Fee Invoice
app.post('/api/fees', async (req, res) => {
  const { student_id, title, amount, due_date } = req.body || {};
  if (!student_id || !title || !amount || !due_date) {
    return res.status(400).json({ error: 'student_id, title, amount, and due_date are required' });
  }

  try {
    await pool.execute(
      'INSERT INTO fees (student_id, title, amount, due_date, status) VALUES (?, ?, ?, ?, ?)',
      [student_id, title, Number(amount), due_date, 'pending']
    );
    res.json({ success: true, message: 'Fee invoice generated' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Pay / Clear Fee Record
app.put('/api/fees/:id/pay', async (req, res) => {
  const { id } = req.params;
  const { payment_method, transaction_id } = req.body || {};

  try {
    const txn = transaction_id || ('TXN-' + Math.floor(100000 + Math.random() * 900000));
    const [r] = await pool.execute(
      `UPDATE fees 
       SET status = 'paid', paid_at = CURRENT_TIMESTAMP, payment_method = ?, transaction_id = ?
       WHERE id = ?`,
      [payment_method || 'Online Payment', txn, id]
    );

    if (!r.affectedRows) return res.status(404).json({ error: 'Fee record not found' });
    res.json({ success: true, message: 'Payment recorded successfully', transaction_id: txn });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 6. ATTENDANCE & GATE PASS
// ==========================================

// Get Attendance for a Date
app.get('/api/attendance', async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  try {
    const [rows] = await pool.execute(`
      SELECT s.student_id, s.name, h.name AS hostel_name, r.room_number,
             COALESCE(a.status, 'not_marked') AS attendance_status,
             a.in_time, a.remarks
      FROM students s
      JOIN hostels h ON h.id = s.hostel_id
      LEFT JOIN rooms r ON r.id = s.room_id
      LEFT JOIN attendance a ON a.student_id = s.student_id AND a.date = ?
      WHERE s.status = 'active'
      ORDER BY h.name, r.room_number, s.name
    `, [date]);
    res.json({ date, attendance: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Mark Attendance
app.post('/api/attendance/mark', async (req, res) => {
  const { student_id, date, status, in_time, remarks } = req.body || {};
  if (!student_id || !status) return res.status(400).json({ error: 'student_id and status required' });

  const recordDate = date || new Date().toISOString().slice(0, 10);
  try {
    await pool.execute(`
      INSERT INTO attendance (student_id, date, status, in_time, remarks)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE status = VALUES(status), in_time = VALUES(in_time), remarks = VALUES(remarks)
    `, [student_id, recordDate, status, in_time || null, remarks || null]);
    res.json({ success: true, message: 'Attendance recorded' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 7. NOTICES MANAGEMENT
// ==========================================

// List Notices
app.get('/api/notices', async (req, res) => {
  const { hostel_id } = req.query || {};
  try {
    let sql = `
      SELECT n.id, n.title, n.body, n.audience, n.hostel_id, n.priority, n.created_at,
             h.name AS hostel_name
      FROM notices n
      LEFT JOIN hostels h ON h.id = n.hostel_id
    `;
    const params = [];
    if (hostel_id) {
      sql += ' WHERE n.audience = "all" OR (n.audience = "hostel" AND n.hostel_id = ?)';
      params.push(hostel_id);
    }
    sql += ' ORDER BY n.created_at DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ notices: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Post Notice
app.post('/api/notices', async (req, res) => {
  const { title, body, audience, hostel_id, priority } = req.body || {};
  if (!title || !body) return res.status(400).json({ error: 'title and body are required' });

  const aud = audience === 'hostel' ? 'hostel' : 'all';
  try {
    await pool.execute(
      'INSERT INTO notices (title, body, audience, hostel_id, priority) VALUES (?, ?, ?, ?, ?)',
      [title, body, aud, aud === 'hostel' ? Number(hostel_id) || null : null, priority || 'normal']
    );
    res.json({ success: true, message: 'Notice posted successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Delete Notice
app.delete('/api/notices/:id', async (req, res) => {
  const id = req.params.id;
  try {
    await pool.execute('DELETE FROM notices WHERE id = ?', [id]);
    res.json({ success: true, message: 'Notice deleted' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 8. MAINTENANCE COMPLAINTS & TICKETS
// ==========================================

// Create Maintenance Ticket (Student)
app.post('/api/maintenance', async (req, res) => {
  const { student_id, category, description } = req.body || {};
  if (!student_id || !category || !description) {
    return res.status(400).json({ error: 'student_id, category, and description are required' });
  }

  try {
    const [[student]] = await pool.execute(
      'SELECT hostel_id, room_id FROM students WHERE student_id = ?',
      [student_id]
    );

    if (!student) return res.status(404).json({ error: 'Student not found' });

    await pool.execute(
      'INSERT INTO maintenance_requests (student_id, hostel_id, room_id, category, description) VALUES (?, ?, ?, ?, ?)',
      [student_id, student.hostel_id, student.room_id, category, description]
    );
    res.json({ success: true, message: 'Maintenance ticket raised successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Admin: List All Maintenance Tickets
app.get('/api/maintenance', async (req, res) => {
  const { status, hostel_id } = req.query || {};
  try {
    let sql = `
      SELECT m.id, m.student_id, s.name AS student_name, s.phone AS student_phone,
             h.name AS hostel_name, r.room_number,
             m.category, m.description, m.status, m.admin_remarks, m.created_at, m.resolved_at
      FROM maintenance_requests m
      JOIN students s ON s.student_id = m.student_id
      JOIN hostels h ON h.id = m.hostel_id
      LEFT JOIN rooms r ON r.id = m.room_id
      WHERE 1=1
    `;
    const params = [];
    if (status) {
      sql += ' AND m.status = ?';
      params.push(status);
    }
    if (hostel_id) {
      sql += ' AND m.hostel_id = ?';
      params.push(hostel_id);
    }
    sql += ' ORDER BY m.created_at DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ tickets: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Student: Get My Tickets
app.get('/api/maintenance/mine/:student_id', async (req, res) => {
  const { student_id } = req.params;
  try {
    const [rows] = await pool.execute(
      `SELECT m.*, r.room_number
       FROM maintenance_requests m
       LEFT JOIN rooms r ON r.id = m.room_id
       WHERE m.student_id = ?
       ORDER BY m.created_at DESC`,
      [student_id]
    );
    res.json({ tickets: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Admin: Update Ticket Status & Remarks
app.put('/api/maintenance/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status, admin_remarks } = req.body || {};
  if (!['open', 'in_progress', 'closed'].includes(status)) {
    return res.status(400).json({ error: 'Status must be open, in_progress, or closed' });
  }

  try {
    const resolvedAt = status === 'closed' ? new Date() : null;
    const [r] = await pool.execute(
      `UPDATE maintenance_requests 
       SET status = ?, admin_remarks = COALESCE(?, admin_remarks), resolved_at = ?
       WHERE id = ?`,
      [status, admin_remarks || null, resolvedAt, id]
    );

    if (!r.affectedRows) return res.status(404).json({ error: 'Ticket not found' });
    res.json({ success: true, message: 'Ticket status updated' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 9. LEAVE APPLICATIONS
// ==========================================

// Student: Apply For Leave
app.post('/api/leaves', async (req, res) => {
  const { student_id, from_date, to_date, reason } = req.body || {};
  if (!student_id || !from_date || !to_date || !reason) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const [[student]] = await pool.execute('SELECT hostel_id FROM students WHERE student_id = ?', [student_id]);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    await pool.execute(
      'INSERT INTO leave_applications (student_id, hostel_id, from_date, to_date, reason) VALUES (?, ?, ?, ?, ?)',
      [student_id, student.hostel_id, from_date, to_date, reason]
    );
    res.json({ success: true, message: 'Leave application submitted successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Admin: List All Leaves
app.get('/api/leaves', async (req, res) => {
  const { status } = req.query || {};
  try {
    let sql = `
      SELECT l.*, s.name AS student_name, s.phone AS student_phone, s.parent_phone,
             h.name AS hostel_name, r.room_number
      FROM leave_applications l
      JOIN students s ON s.student_id = l.student_id
      JOIN hostels h ON h.id = l.hostel_id
      LEFT JOIN rooms r ON r.id = s.room_id
      WHERE 1=1
    `;
    const params = [];
    if (status) {
      sql += ' AND l.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY l.applied_at DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ leaves: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Student: Get My Leaves
app.get('/api/leaves/mine/:student_id', async (req, res) => {
  const { student_id } = req.params;
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM leave_applications WHERE student_id = ? ORDER BY applied_at DESC',
      [student_id]
    );
    res.json({ leaves: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Admin: Update Leave Status & Remarks
app.put('/api/leaves/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status, admin_remarks } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be pending, approved, or rejected' });
  }

  try {
    const [r] = await pool.execute(
      'UPDATE leave_applications SET status = ?, admin_remarks = COALESCE(?, admin_remarks) WHERE id = ?',
      [status, admin_remarks || null, id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Leave application not found' });
    res.json({ success: true, message: `Leave status updated to ${status}` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 10. SYSTEM ROOT & HEALTH
// ==========================================

app.get('/', (_req, res) => {
  res.json({
    status: 'online',
    service: 'Hostel Management System API',
    version: '2.0.0',
    timestamp: new Date()
  });
});

const PORT = process.env.PORT || 5500;
app.listen(PORT, () => {
  console.log(`🚀 Hostel Management Backend running on http://localhost:${PORT}`);
});
