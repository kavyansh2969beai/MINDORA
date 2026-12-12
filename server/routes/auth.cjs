const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User.cjs");
const { syncUserToMySQL } = require("../utils/userSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");


const router = express.Router();

const MAX_PROFILE_PICTURE_SIZE = 1.5 * 1024 * 1024;

// ==========================================
// REGISTER
// ==========================================

router.post("/register", async (req, res) => {
  try {
    let {
      username,
      email,
      password,
      profilePicture = "",
    } = req.body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Please provide a username, email and password.",
      });
    }

    username = username.trim();
    email = email.trim().toLowerCase();

    if (username.length < 3 || username.length > 25) {
      return res.status(400).json({
        message: "Username must be between 3 and 25 characters.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        message: "Password must be between 8 and 72 characters.",
      });
    }

    // ========================================
    // OPTIONAL PROFILE PICTURE VALIDATION
    // ========================================

    if (typeof profilePicture !== "string") {
      return res.status(400).json({
        message: "Invalid profile picture.",
      });
    }

    profilePicture = profilePicture.trim();

    if (profilePicture) {
      const imageMatch = profilePicture.match(
        /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/
      );

      if (!imageMatch) {
        return res.status(400).json({
          message: "Please upload a valid JPEG, PNG or WebP image.",
        });
      }

      const imageBuffer = Buffer.from(imageMatch[2], "base64");

      if (
        imageBuffer.length === 0 ||
        imageBuffer.length > MAX_PROFILE_PICTURE_SIZE
      ) {
        return res.status(400).json({
          message: "Profile picture must be smaller than 1.5 MB.",
        });
      }
    }

    // ========================================
    // CHECK EXISTING ACCOUNT
    // ========================================

    const existingUser = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Username or email is already registered.",
      });
    }

    // ========================================
    // CREATE ACCOUNT
    // ========================================

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      username,
      email,
      passwordHash,
      profilePicture,
    });

    await executeWithSyncQueue({
      label: `syncUserToMySQL (register ${user._id})`,
      fn: () => syncUserToMySQL(user),
      queueJob: {
        type: "user:upsert",
        entityId: user._id.toString(),
      },
    });

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(201).json({
      message: "Account created successfully!",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profilePicture: user.profilePicture,
        bio: user.bio,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Username or email is already registered.",
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      message: "Unable to create account.",
    });
  }
});

// ==========================================
// LOGIN
// ==========================================

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Please provide your email and password.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profilePicture: user.profilePicture,
        bio: user.bio,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Unable to log in.",
    });
  }
});

module.exports = router;