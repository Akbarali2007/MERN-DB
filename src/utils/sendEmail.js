import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendVerificationOtpEmail({ to, name, otp }) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("SMTP email configuration is missing in environment variables.");
  }

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject: "Verify your email — Lumière",
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e1e24;">
        <h2>Email Verification Code</h2>
        <p>Hi ${name || "there"},</p>
        <p>Apna account verify karne ke liye yeh 6-digit code enter karein (1 minute tak valid hai):</p>
        <div style="font-size: 26px; font-weight: bold; letter-spacing: 6px; padding: 12px 18px; background: #fdf2f6; color: #a33658; display: inline-block; border-radius: 8px; margin: 10px 0;">
          ${otp}
        </div>
        <p>Agar aapne signup request nahi ki to is email ko ignore karein.</p>
      </div>
    `,
  });
}