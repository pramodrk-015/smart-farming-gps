require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const fieldRoutes = require('./routes/fields');
const tractorRoutes = require('./routes/tractors');
const adminRoutes = require('./routes/admin');

const app = express();

// Security & middleware
const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || origin === allowedOrigin || /^http:\/\/localhost:\d+$/.test(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Health endpoint
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Smart Farming GPS API',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/fields', fieldRoutes);
app.use('/api/tractors', tractorRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ ok: false, error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler
app.use((err, req, res, _next) => {
  console.error('API Error:', err.message);
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ ok: false, error: messages.join(' ') });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ ok: false, error: `A record with this ${field} already exists.` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ ok: false, error: 'Invalid record ID format.' });
  }
  res.status(err.status || 500).json({ ok: false, error: err.message || 'Internal server error.' });
});

const PORT = Number(process.env.PORT) || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Smart Farming GPS backend running on http://localhost:${PORT}`);
  });
});
