const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
  {
    fullname: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    gender: {
      type: String,
      required: true,
    },

    selectedPlan: {
      type: String,
      default: "",
    },

    // OTP fields
    otpHash: {
      type: String,
      default: undefined,
      select: false,
    },

    otpExpires: {
      type: Date,
      default: undefined,
      select: false,
    },

    otpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    // Password reset fields
    resetTokenHash: {
      type: String,
      default: undefined,
      select: false,
    },

    resetTokenExpires: {
      type: Date,
      default: undefined,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Member", memberSchema);
