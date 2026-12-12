const mongoose = require('mongoose');

// ==========================================
// MESSAGE SCHEMA
// ==========================================

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    content: {
      type: String,
      trim: true,
      default: '',
      maxlength: 5000,
    },

    attachment: {
      originalName: {
        type: String,
        default: '',
      },
      storedName: {
        type: String,
        default: '',
      },
      mimeType: {
        type: String,
        default: '',
      },
      size: {
        type: Number,
        default: 0,
      },
      filePath: {
        type: String,
        default: '',
      },
    },

    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    deletedFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    isDeletedForEveryone: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// MESSAGE VALIDATION
// ==========================================

messageSchema.pre('validate', function () {
  // Deleted messages do not need content validation.
  if (this.isDeletedForEveryone) return;

  const hasContent = Boolean(this.content?.trim());
  const hasAttachment = Boolean(this.attachment?.filePath);

  if (!hasContent && !hasAttachment) {
    throw new Error(
      'A message must contain text or an attachment.'
    );
  }
});

// ==========================================
// CHAT SCHEMA
// ==========================================

const chatSchema = new mongoose.Schema(
  {
    userOne: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    userTwo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    messages: {
      type: [messageSchema],
      default: [],
    },

    // ======================================
    // STOP CHAT / RESUME CHAT
    // ======================================

    // Stores the participants who personally
    // stopped this conversation.
    //
    // If userOne stops the chat, userTwo can
    // still use their conversation normally.

    stoppedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    // ======================================
    // LAST MESSAGE INFORMATION
    // ======================================

    lastMessage: {
      type: String,
      default: '',
    },

    lastMessageSender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    lastMessageAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// INDEXES
// ==========================================

// Prevent duplicate conversations between
// the same two users.

chatSchema.index(
  {
    userOne: 1,
    userTwo: 1,
  },
  {
    unique: true,
  }
);

// Participant lookup indexes.
chatSchema.index({ userOne: 1 });
chatSchema.index({ userTwo: 1 });

// Sort conversations by latest message.
chatSchema.index({ lastMessageAt: -1 });

// Find conversations stopped by a participant.
chatSchema.index({ stoppedBy: 1 });

// ==========================================
// EXPORT MODEL
// ==========================================

module.exports = mongoose.model('Chat', chatSchema);