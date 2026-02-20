const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const compression = require('compression')
const rateLimit = require('express-rate-limit')
const morgan = require('morgan')
const hpp = require('hpp')
const cookieParser = require('cookie-parser')
const path = require('path')
const connectDB = require('./config/database')
const errorHandler = require('./middleware/errorHandler')
const routes = require('./routes')

// Load environment variables
require('dotenv').config()

// Environment validation
const requiredEnvVars = [
  'NODE_ENV',
  'MONGODB_URI',
  'JWT_SECRET',
  'PORT'
]

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar])
if (missingEnvVars.length > 0) {
  console.error('Missing required environment variables:', missingEnvVars)
  process.exit(1)
}

// Environment variables
const isProduction = process.env.NODE_ENV === 'production'
const isDevelopment = process.env.NODE_ENV === 'development'

// Connect to database
connectDB()

const app = express()

// Hide Express.js information
app.disable('x-powered-by')

// Trust proxy
app.set('trust proxy', 1)

// Helmet security
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: false,
}))

// Prevent clickjacking
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY')
  next()
})

// Rate limiters
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 200 : 1000,
  standardHeaders: true,
  legacyHeaders: false
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 10 : 50
})

const propertyCreationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProduction ? 5 : 20
})

// Apply rate limiting
app.use('/api', generalLimiter)
app.use('/api/auth', authLimiter)
app.use('/api/properties', propertyCreationLimiter)

// Compression
app.use(compression({
  level: 6,
  threshold: 100 * 1024
}))

// CORS
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true)

    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://localhost:5174',
      process.env.CLIENT_URL,
      process.env.ADMIN_URL
    ].filter(Boolean)

    if (allowedOrigins.includes(origin) || isDevelopment) {
      callback(null, true)
    } else {
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true
}

app.use(cors(corsOptions))

// Body parsers
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({
  extended: true,
  limit: '10mb',
  parameterLimit: 100
}))

// Cookies
app.use(cookieParser())

// NoSQL + XSS sanitize
app.use((req, res, next) => {
  sanitizeObject(req.body)
  sanitizeObject(req.query)
  next()
})

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return

  Object.keys(obj).forEach(key => {
    if (typeof obj[key] === 'object') {
      sanitizeObject(obj[key])
    } else if (typeof obj[key] === 'string') {
      obj[key] = obj[key]
        .replace(/\$/g, '')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
    }
  })
}

// Prevent parameter pollution
app.use(hpp({
  whitelist: ['price', 'bedrooms', 'bathrooms', 'area', 'rating', 'page', 'limit']
}))

// Request metadata
app.use((req, res, next) => {
  req.id = Date.now().toString(36) + Math.random().toString(36).substring(2)
  req.requestTime = new Date().toISOString()
  res.setHeader('X-Request-ID', req.id)
  next()
})

// Logging
morgan.token('id', req => req.id)
if (isDevelopment) {
  app.use(morgan('dev'))
} else {
  app.use(morgan(':id :method :url :status - :response-time ms'))
}

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/public', express.static(path.join(__dirname, 'public')))

// API root
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Real Estate API',
    environment: process.env.NODE_ENV,
    timestamp: req.requestTime
  })
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    node: process.version
  })
})

// Mount routes
app.use('/api', routes)

/**
 * ✅ NODE 22 SAFE API 404 HANDLER
 * ❌ NO wildcard (*)
 */
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found`,
    timestamp: req.requestTime
  })
})

// Global error handler
app.use(errorHandler)

// Graceful shutdown
process.on('SIGINT', () => process.exit(0))
process.on('SIGTERM', () => process.exit(0))
process.on('unhandledRejection', () => process.exit(1))
process.on('uncaughtException', () => process.exit(1))

module.exports = app
