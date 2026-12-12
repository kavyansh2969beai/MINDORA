const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // Plain-text content for compatibility and searching.
    content: {
      type: String,
      default: "",
      maxlength: 100000,
    },

    // Rich-text HTML content for the notebook editor.
    htmlContent: {
      type: String,
      default: "",
      maxlength: 100000,
    },

    // Keep subject for compatibility with the existing API.
    subject: {
      type: String,
      default: "General",
      trim: true,
      maxlength: 50,
    },

    // Notebook folder.
    folder: {
      type: String,
      default: "General",
      trim: true,
      maxlength: 50,
    },

    // Paper appearance.
    paperStyle: {
      type: String,
      enum: ["lined", "grid", "dotted", "plain"],
      default: "lined",
    },

    pageColor: {
      type: String,
      default: "#ffffff",
    },

    // Editor typography.
    fontFamily: {
      type: String,
      default: "Inter",
      maxlength: 50,
    },

    fontSize: {
      type: String,
      default: "16px",
    },

    textColor: {
      type: String,
      default: "#1e293b",
    },

    showMarginLine: {
      type: Boolean,
      default: true,
    },

    isQuickNote: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Note", noteSchema);