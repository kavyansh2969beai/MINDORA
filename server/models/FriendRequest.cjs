const mongoose = require("mongoose");

const friendRequestSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Sorted IDs prevent duplicate relationships
    // regardless of who sends the request.
    userOne: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    userTwo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

// Only one relationship record between two users.
friendRequestSchema.index(
  {
    userOne: 1,
    userTwo: 1,
  },
  {
    unique: true,
  }
);

// Find incoming requests quickly.
friendRequestSchema.index({
  recipient: 1,
  status: 1,
});

// Find outgoing requests quickly.
friendRequestSchema.index({
  sender: 1,
  status: 1,
});

module.exports = mongoose.model(
  "FriendRequest",
  friendRequestSchema
);