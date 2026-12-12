const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    // User who receives or owns this activity.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Category of activity.
    type: {
      type: String,
      enum: [
        "chat",
        "friend",
        "note",
        "project",
        "community",
      ],
      required: true,
    },

    // Specific activity event.
    action: {
      type: String,
      required: true,
    },

    // Short heading displayed on dashboard.
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // Additional activity information.
    description: {
      type: String,
      default: "",
      trim: true,
    },

    // Related document ID (message, note, project, etc.).
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    // Page where the activity should navigate.
    target: {
      type: String,
      default: "",
    },

    // User who performed the activity.
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Notification read status.
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Efficiently retrieve a user's newest activities.
activitySchema.index({
  user: 1,
  createdAt: -1,
});

// Efficiently retrieve unread activities.
activitySchema.index({
  user: 1,
  isRead: 1,
  createdAt: -1,
});

module.exports = mongoose.model("Activity", activitySchema);