const mongoose = require("mongoose");

// ==========================================
// COMMENT SCHEMA
// ==========================================

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// ATTACHMENT SCHEMA
// ==========================================

const attachmentSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
    },

    originalName: {
      type: String,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    size: {
      type: Number,
      required: true,
    },

    url: {
      type: String,
      required: true,
    },
  },
  {
    _id: false,
  }
);

// ==========================================
// POST SCHEMA
// ==========================================

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },

    attachment: {
      type: attachmentSchema,
      default: null,
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    comments: {
      type: [commentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// COMMUNITY SCHEMA
// ==========================================

const communitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 50,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    category: {
  type: String,
  required: true,
  enum: [
    "AI & Machine Learning",
    "Programming & Development",
    "Data Structures & Algorithms",
    "Web Development",
    "Database Management",
    "Study & Exam Preparation",
    "Other",
  ],
},

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    admins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    posts: {
      type: [postSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// INDEXES
// ==========================================

communitySchema.index({ name: 1 });
communitySchema.index({ category: 1 });
communitySchema.index({ createdAt: -1 });

// ==========================================
// EXPORT MODEL
// ==========================================

module.exports = mongoose.model("Community", communitySchema);