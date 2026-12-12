const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // User who receives the notification.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Notification category.
    category: {
      type: String,
      enum: [
        "chat",
        "friend",
        "task",
        "project",
        "community",
        "system",
      ],
      required: true,
    },

    // Specific notification event.
    event: {
      type: String,
      required: true,
      trim: true,
    },

    // Notification heading.
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // Notification description.
    message: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    // Related document ID.
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    // Destination when notification is clicked.
    target: {
      type: String,
      default: "",
    },

    // User who triggered the notification, if applicable.
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Read status.
    isRead: {
      type: Boolean,
      default: false,
    },

    readAt: {
      type: Date,
      default: null,
    },

    // Prevent duplicate scheduled notifications.
    dedupeKey: {
      type: String,
      default: undefined,
    },

    // Additional structured information.
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Retrieve notifications newest first.
notificationSchema.index({
  user: 1,
  createdAt: -1,
});

// Efficient unread notification count.
notificationSchema.index({
  user: 1,
  isRead: 1,
});

// Prevent duplicate reminders for the same user.
notificationSchema.index(
  {
    user: 1,
    dedupeKey: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      dedupeKey: { $type: "string" },
    },
  }
);

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);