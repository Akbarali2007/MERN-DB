import crypto from "crypto";
import dns from "dns/promises";

const BLOCKED_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "10minutemail.com",
  "guerrillamail.com",
  "yopmail.com",
  "throwaway.email",
  "sharklasers.com",
  "getnada.com",
  "trashmail.com",
]);

export function normalizeEmail(email = "") {
  return String(email).trim().toLowerCase();
}

export function isValidEmailFormat(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function isDisposableEmail(email = "") {
  const domain = email.split("@")[1] || "";
  return BLOCKED_DOMAINS.has(domain);
}

export async function domainHasMailServer(email = "") {
  const domain = email.split("@")[1];
  if (!domain) return false;

  try {
    const mxRecords = await dns.resolveMx(domain);
    return Array.isArray(mxRecords) && mxRecords.length > 0;
  } catch {
    return false;
  }
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

export function hashOtp(otp = "") {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}