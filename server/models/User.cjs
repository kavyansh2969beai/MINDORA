const mongoose = require("mongoose");

const xpHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },

    points: {
      type: Number,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    // Connects XP rewards to the resource that generated them.
    // This allows us to reverse those rewards when a resource is deleted.
    referenceId: {
      type: String,
      default: null,
    },

    date: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 25,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    profilePicture: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      default: "",
      maxlength: 200,
    },

    totalXP: {
      type: Number,
      default: 0,
      min: 0,
    },

    level: {
      type: Number,
      default: 1,
      min: 1,
    },

    xpHistory: {
      type: [xpHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);