import jwt from "jsonwebtoken";

// Token verify karne ke liye (Cookies se, aur fallback ke taur par Authorization header se)
export const verifyToken = (req, res, next) => {
  try {
    const bearerHeader = req.headers?.authorization || "";
    const bearerToken = bearerHeader.startsWith("Bearer ")
      ? bearerHeader.slice(7).trim()
      : "";
    const token = req.cookies?.token || bearerToken;

    if (!token) {
      return res.status(401).json({
        status: false,
        message: "Access Denied. No token provided.",
      });
    }

    const decodedToken = jwt.verify(token, process.env.JWT_SECRET_KEY);
    req.user = decodedToken;
    return next();
  } catch (error) {
    return res.status(403).json({
      status: false,
      message: "Invalid or expired token!",
    });
  }
};

// Sirf Admin ke liye
export const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user && req.user.role === "admin") {
      return next();
    }

    return res.status(403).json({
      status: false,
      message: "Access Denied. Admins only!",
    });
  });
};