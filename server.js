require('dotenv').config();
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MySQL pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'alignbox_chat',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// REST endpoint: get all messages
app.get('/messages', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, sender, content, created_at FROM messages ORDER BY created_at ASC');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Optional POST fallback if client wants to use REST instead of socket
app.post('/message', async (req, res) => {
  try {
    const { sender, content } = req.body;
    const [result] = await pool.query('INSERT INTO messages (sender, content) VALUES (?, ?)', [sender, content]);
    const [rows] = await pool.query('SELECT id, sender, content, created_at FROM messages WHERE id = ?', [result.insertId]);
    const message = rows[0];
    io.emit('new_message', message);
    res.json({ ok: true, message });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Socket.IO real-time
io.on('connection', (socket) => {
  console.log('socket connected:', socket.id);

  socket.on('send_message', async (data) => {
    try {
      const { sender, content } = data;
      const [result] = await pool.query('INSERT INTO messages (sender, content) VALUES (?, ?)', [sender, content]);
      const [rows] = await pool.query('SELECT id, sender, content, created_at FROM messages WHERE id = ?', [result.insertId]);
      const message = rows[0];
      // broadcast to all clients
      io.emit('new_message', message);
    } catch (err) {
      console.error('send_message error:', err);
      socket.emit('error_message', { error: 'could not save message' });
    }
  });

  socket.on('disconnect', () => {
    console.log('socket disconnected:', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
