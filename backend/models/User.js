import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const userSchema = new mongoose.Schema(
  {
    // Common fields
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    username: {
      type: String,
      trim: true,
      sparse: true, // ✅ allows multiple null/undefined without duplicate error
      unique: true,
    },

    phoneNumber: {
      type: String,
      sparse: true, // ✅ same fix here
      unique: true,
    },

    // Local auth fields
    password: { type: String, select: false }, // not required for Google users

    // Google OAuth fields
    googleId: { type: String },
    access_token: String,
    refresh_token: String,
    expiry_date: Number,

    // For password reset via OTP
    passwordResetOtp: String,
    passwordResetExpires: Date,

    // Auth provider
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
  },
  { timestamps: true }
);

// 🔑 Hash password before saving (only if modified)
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ✅ Compare entered password with hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// ✅ Generate a password reset OTP
userSchema.methods.generatePasswordResetOtp = function () {
  // 6-digit OTP
  const resetOtp = Math.floor(100000 + Math.random() * 900000).toString();

  // Store hashed OTP in DB
  this.passwordResetOtp = crypto
    .createHash("sha256")
    .update(resetOtp)
    .digest("hex");

  // Expiry: 10 mins
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  return resetOtp; // return plain OTP for sending via email
};

const User = mongoose.model("User", userSchema);
export default User;
