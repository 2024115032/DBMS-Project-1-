require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const pool = new Pool({
  user: 'postgres',
  host: '127.0.0.1',
  database: 'management',
  password: 'selva',
  port: 5432,
});

pool.connect()
  .then(client => {
    return client.query('SELECT NOW()')
      .then(res => {
        console.log('✅ PostgreSQL connected!');
        client.release();
      })
      .catch(err => {
        client.release();
        console.error(' PostgreSQL query error:', err.stack);
      });
  })
  .catch(err => {
    console.error(' PostgreSQL connection failed:', err.stack);
  });
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });
app.post('/api/register', async (req, res) => {
  const { fullName, user, email, age, gender, dob, mobile, pass } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(pass, 10);
    const result = await pool.query(
      `INSERT INTO users (fullname, username, email, password, age, gender, dob, mobile)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [fullName, user, email, hashedPassword, age || null, gender || null, dob || null, mobile || null]
    );
    res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Username or email already exists' });
    } else res.status(500).json({ error: 'Server error' });
  }
});
app.post('/api/login', async (req, res) => {
  const { user, pass } = req.body;
  try {
    const result = await pool.query(`SELECT * FROM users WHERE username=$1`, [user]);
    if (result.rows.length === 0)
      return res.status(400).json({ error: 'Invalid username or password!' });

    const validPass = await bcrypt.compare(pass, result.rows[0].password);
    if (!validPass)
      return res.status(400).json({ error: 'Incorrect password!' });

    const u = result.rows[0];
    const userData = {
      id: u.id,
      fullName: u.fullname,
      user: u.username,
      email: u.email,
      age: u.age,
      gender: u.gender,
      dob: u.dob,
      mobile: u.mobile,
      
    };

    res.json({ success: true, user: userData });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
});
app.post('/api/upload', upload.single('file'), async (req, res) => {
  const { userId, note } = req.body;
  if (!req.file) return res.status(400).json({ error: 'File is required' });

  try {
    const result = await pool.query(
      `INSERT INTO prescriptions (user_id, image, note, date)
       VALUES ($1,$2,$3,NOW()) RETURNING *`,
      [userId, req.file.filename, note || '']
    );
    res.json({ success: true, prescription: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
});
app.get('/api/prescriptions/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const result = await pool.query(
      `SELECT id, image, note, date FROM prescriptions WHERE user_id=$1 ORDER BY date DESC`,
      [userId]
    );
    const prescriptions = result.rows.map(p => ({
      id: p.id,
      note: p.note,
      date: p.date,
      image_url: `http://localhost:${PORT}/uploads/${encodeURIComponent(p.image)}`
    }));

    res.json(prescriptions);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
});
app.listen(PORT, () => console.log(` Server running on port ${PORT}`));
