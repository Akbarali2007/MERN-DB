import jwt from "jsonwebtoken";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 5;
const requestLog = new Map();

function sanitizeText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, "").trim();
}

export function contactRateLimiter(req, res, next) {
  const ip =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.ip ||
    "unknown";
  const now = Date.now();
  const history = (requestLog.get(ip) || []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS
  );

  if (history.length >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      success: false,
      message: "Too many messages sent. Please try again after a minute.",
    });
  }

  history.push(now);
  requestLog.set(ip, history);
  req.clientIp = ip;
  return next();
}

export function validateContactPayload(req, res, next) {
  const fullName = sanitizeText(req.body?.fullName);
  const email = sanitizeText(req.body?.email).toLowerCase();
  const subjectOrOrder = sanitizeText(req.body?.subjectOrOrder);
  const message = sanitizeText(req.body?.message);

  const errors = {};

  if (!fullName || fullName.length < 2) {
    errors.fullName = "Please enter a valid full name.";
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (subjectOrOrder.length > 150) {
    errors.subjectOrOrder = "Subject or order number is too long.";
  }

  if (!message || message.length < 5) {
    errors.message = "Please enter a message (at least 5 characters).";
  } else if (message.length > 2000) {
    errors.message = "Message cannot exceed 2000 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please fix the highlighted form fields.",
      errors,
    });
  }

  req.sanitizedContact = {
    fullName,
    email,
    subjectOrOrder,
    message,
  };

  return next();
}

export function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const adminKey = req.headers["x-admin-key"] || bearerToken;

  if (process.env.ADMIN_API_KEY && adminKey === process.env.ADMIN_API_KEY) {
    return next();
  }

  const cookieToken = req.cookies?.token || bearerToken;
  if (cookieToken && process.env.JWT_SECRET_KEY) {
    try {
      const decoded = jwt.verify(cookieToken, process.env.JWT_SECRET_KEY);
      if (decoded?.role === "admin") {
        req.user = decoded;
        return next();
      }
    } catch {
      // Fall through to 401 response
    }
  }

  return res.status(401).json({
    success: false,
    message: "Unauthorized access.",
  });
}