const express = require("express");
const mongoose = require("mongoose");

const Note = require("../models/Note.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

const {
  syncNoteToMySQL,
  deleteNoteFromMySQL,
} = require("../utils/noteSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

const router = express.Router();

router.use(authMiddleware);

// =====================================
// ESCAPE REGEX
// =====================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// =====================================
// SAFE MYSQL SYNCHRONIZATION
// =====================================

const syncNoteSafely = async (note, operation) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncNoteToMySQL (${operation} ${note._id})`,
    fn: () => syncNoteToMySQL(note),
    queueJob: {
      type: "note:upsert",
      entityId: note._id.toString(),
      payload: {
        userId: note.user?._id
          ? note.user._id.toString()
          : note.user?.toString(),
      },
    },
  });

  return synced;
};

// =====================================
// GET ALL NOTES
// GET /api/notes
// =====================================

router.get("/", async (req, res) => {
  try {
    const { search, folder, subject } = req.query;

    const filter = {
      user: req.userId,
    };

    if (search && search.trim()) {
      const searchRegex = new RegExp(
        escapeRegex(search.trim()),
        "i"
      );

      filter.$or = [
        { title: searchRegex },
        { content: searchRegex },
        { htmlContent: searchRegex },
      ];
    }

    if (folder && folder !== "All") {
      filter.folder = folder;

    } else if (subject && subject !== "All") {
      filter.subject = subject;
    }

    const notes = await Note.find(filter).sort({
      updatedAt: -1,
    });

    return res.status(200).json(notes);

  } catch (error) {
    console.error("Fetch notes error:", error);

    return res.status(500).json({
      message: "Failed to fetch notes.",
    });
  }
});

// =====================================
// CREATE NOTE
// POST /api/notes
// =====================================

router.post("/", async (req, res) => {
  try {
    const {
      title,
      content,
      htmlContent,
      subject,
      folder,
      paperStyle,
      pageColor,
      fontFamily,
      fontSize,
      textColor,
      showMarginLine,
      isQuickNote,
    } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim()
    ) {
      return res.status(400).json({
        message: "Note title is required.",
      });
    }

    const selectedFolder =
      folder || subject || "General";

    // Create note in MongoDB.
    const note = await Note.create({
      user: req.userId,

      title: title.trim(),

      content: content || "",
      htmlContent: htmlContent || "",

      subject: subject || selectedFolder,
      folder: selectedFolder,

      paperStyle: paperStyle || "lined",
      pageColor: pageColor || "#ffffff",

      fontFamily: fontFamily || "Inter",
      fontSize: fontSize || "16px",
      textColor: textColor || "#1e293b",

      showMarginLine:
        showMarginLine !== undefined
          ? showMarginLine
          : true,

      isQuickNote: isQuickNote || false,
    });

    // Synchronize with MySQL.
    await syncNoteSafely(note, "create");

    return res.status(201).json(note);

  } catch (error) {
    console.error("Create note error:", error);

    return res.status(500).json({
      message: "Failed to create note.",
    });
  }
});

// =====================================
// UPDATE NOTE
// PATCH /api/notes/:id
// =====================================

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid note ID.",
      });
    }

    const note = await Note.findOne({
      _id: id,
      user: req.userId,
    });

    if (!note) {
      return res.status(404).json({
        message: "Note not found.",
      });
    }

    const {
      title,
      content,
      htmlContent,
      subject,
      folder,
      paperStyle,
      pageColor,
      fontFamily,
      fontSize,
      textColor,
      showMarginLine,
      isQuickNote,
    } = req.body;

    // =====================================
    // UPDATE NOTE FIELDS
    // =====================================

    if (title !== undefined) {
      if (
        typeof title !== "string" ||
        !title.trim()
      ) {
        return res.status(400).json({
          message: "Note title cannot be empty.",
        });
      }

      note.title = title.trim();
    }

    if (content !== undefined) {
      note.content = content;
    }

    if (htmlContent !== undefined) {
      note.htmlContent = htmlContent;
    }

    if (folder !== undefined) {
      note.folder = folder;

      note.subject =
        subject !== undefined
          ? subject
          : folder;

    } else if (subject !== undefined) {
      note.subject = subject;
      note.folder = subject;
    }

    if (paperStyle !== undefined) {
      note.paperStyle = paperStyle;
    }

    if (pageColor !== undefined) {
      note.pageColor = pageColor;
    }

    if (fontFamily !== undefined) {
      note.fontFamily = fontFamily;
    }

    if (fontSize !== undefined) {
      note.fontSize = fontSize;
    }

    if (textColor !== undefined) {
      note.textColor = textColor;
    }

    if (showMarginLine !== undefined) {
      note.showMarginLine = showMarginLine;
    }

    if (isQuickNote !== undefined) {
      note.isQuickNote = isQuickNote;
    }

    // Save updated note in MongoDB.
    await note.save();

    // Synchronize updated note with MySQL.
    await syncNoteSafely(note, "update");

    return res.status(200).json(note);

  } catch (error) {
    console.error("Update note error:", error);

    return res.status(500).json({
      message: "Failed to update note.",
    });
  }
});

// =====================================
// DELETE NOTE
// DELETE /api/notes/:id
// =====================================

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid note ID.",
      });
    }

    const note = await Note.findOne({
      _id: id,
      user: req.userId,
    });

    if (!note) {
      return res.status(404).json({
        message: "Note not found.",
      });
    }

    // Delete from MongoDB first (primary database).
    await note.deleteOne();

    // Delete from MySQL (queue retry if temporarily unavailable).
    const { synced } = await executeWithSyncQueue({
      label: `deleteNoteFromMySQL (${note._id})`,
      fn: () => deleteNoteFromMySQL(note._id, req.userId),
      queueJob: {
        type: "note:delete",
        entityId: note._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    return res.status(200).json({
      message: "Note deleted successfully.",
      syncStatus: synced ? "synced" : "pending",
    });

  } catch (error) {
    console.error("Delete note error:", error);

    return res.status(500).json({
      message: "Failed to delete note.",
    });
  }
});

module.exports = router;