import rateLimit from 'express-rate-limit';

const createRateLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, _next, options) => {
      const retryAfterSeconds = Math.ceil(options.windowMs / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(options.statusCode || 429).json({
        success: false,
        status: false,
        message,
        retryAfterSeconds,
      });
    },
  });

// 1. General API Rate Limiter (sab /api routes ke liye baseline)
export const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // Har IP ko 15 min mein max 300 requests
  message: 'Too many requests from this IP, please try again after 15 minutes.',
});

// 2. Strict Auth Limiter (Login, Register, Password Reset/Change ke liye)
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 15 min mein max 10 login/register attempts
  message:
    'Too many authentication attempts. Please try again in 15 minutes.',
});

// 3. Write / Upload Limiter (Create/Update/Delete operations ke liye)
export const writeLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 40, // 10 min mein max 40 write requests
  message: 'Too many write requests. Please slow down and try again shortly.',
});

// 4. Read Requests Limiter (GET routes ke liye)
export const readLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 15 min mein max 200 GET requests per IP
  message: 'Too many requests. Please try again after 15 minutes.',
});