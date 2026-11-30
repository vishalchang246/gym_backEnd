const express = require("express");
const router = express.Router();

const Member = require("../Models/members");

const nodemailer = require("nodemailer");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

// SHA256 hashing
const sha = (value) => {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
};

// Secure hash comparison
const safeCompare = (a, b) => {
  const bufferA = Buffer.from(a, "hex");
  const bufferB = Buffer.from(b, "hex");

  return (
    bufferA.length === bufferB.length &&
    crypto.timingSafeEqual(bufferA, bufferB)
  );
};

// Gmail transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ==================================
// 1. SEND OTP
// ==================================

router.post("/forgot-password/send-otp", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const member = await Member.findOne({ email }).select(
      "+otpHash +otpExpires +otpAttempts",
    );

    // Generic response for unknown email
    if (!member) {
      return res.json({
        message: "If this email is registered, an OTP has been sent.",
      });
    }

    // Generate six-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();

    member.otpHash = sha(otp);
    member.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    member.otpAttempts = 0;

    await member.save();

    // Send OTP email
    await transporter.sendMail({
      from: `"Gym Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Your Gym Password Reset OTP",
      html: `
        <div style="font-family:Arial,sans-serif;">
          <h2>Password Reset</h2>
          <p>Your password reset OTP is:</p>
          <h1 style="letter-spacing:5px;">${otp}</h1>
          <p>This OTP expires in 10 minutes.</p>
          <p>If you did not request this, ignore this email.</p>
        </div>
      `,
    });

    return res.json({
      message: "OTP sent successfully to your registered email.",
    });
  } catch (error) {
    console.error("SEND OTP ERROR:", error);

    return res.status(500).json({
      message: "Could not send OTP. Please try again.",
    });
  }
});

// ==================================
// 2. VERIFY OTP
// ==================================

router.post("/forgot-password/verify-otp", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required.",
      });
    }

    const member = await Member.findOne({ email }).select(
      "+otpHash +otpExpires +otpAttempts +resetTokenHash +resetTokenExpires",
    );

    if (
      !member ||
      !member.otpHash ||
      !member.otpExpires ||
      member.otpExpires <= new Date()
    ) {
      return res.status(400).json({
        message: "OTP expired or invalid. Please request a new OTP.",
      });
    }

    if ((member.otpAttempts || 0) >= 5) {
      return res.status(429).json({
        message: "Too many attempts. Request a new OTP.",
      });
    }

    // Validate OTP format
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "OTP must contain exactly 6 digits.",
      });
    }

    // Check OTP
    if (!safeCompare(sha(otp), member.otpHash)) {
      member.otpAttempts = (member.otpAttempts || 0) + 1;
      await member.save();

      return res.status(400).json({
        message: "Incorrect OTP.",
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");

    member.resetTokenHash = sha(resetToken);
    member.resetTokenExpires = new Date(Date.now() + 10 * 60 * 1000);

    // Clear OTP
    member.otpHash = undefined;
    member.otpExpires = undefined;
    member.otpAttempts = 0;

    await member.save();

    return res.json({
      message: "OTP verified successfully.",
      resetToken,
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);

    return res.status(500).json({
      message: "OTP verification failed.",
    });
  }
});

// ==================================
// 3. RESET PASSWORD
// ==================================

router.post("/forgot-password/reset-password", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();

    const { resetToken, newPassword } = req.body;

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({
        message: "Email, reset token and new password are required.",
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters.",
      });
    }

    const member = await Member.findOne({ email }).select(
      "+resetTokenHash +resetTokenExpires",
    );

    if (
      !member ||
      !member.resetTokenHash ||
      !member.resetTokenExpires ||
      member.resetTokenExpires <= new Date() ||
      !safeCompare(sha(resetToken), member.resetTokenHash)
    ) {
      return res.status(400).json({
        message: "Reset session expired. Please start again.",
      });
    }

    // Hash new password
    member.password = await bcrypt.hash(newPassword, 10);

    // Clear reset token
    member.resetTokenHash = undefined;
    member.resetTokenExpires = undefined;

    await member.save();

    return res.json({
      message: "Password reset successful. You can now log in.",
    });
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);

    return res.status(500).json({
      message: "Password reset failed. Please try again.",
    });
  }
});

module.exports = router;
