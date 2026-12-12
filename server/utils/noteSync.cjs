const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// =====================================
// GET NOTE VALUES
// =====================================

function getNoteValues(note) {
  const now = new Date();
  const userId = extractId(note.user);

  return [
    extractId(note._id),
    userId,

    note.title,
    note.content || "",
    note.htmlContent || "",

    note.subject || "General",
    note.folder || "General",

    note.paperStyle || "lined",
    note.pageColor || "#ffffff",

    note.fontFamily || "Inter",
    note.fontSize || "16px",
    note.textColor || "#1e293b",

    Boolean(note.showMarginLine),
    Boolean(note.isQuickNote),

    toMySQLDate(note.createdAt, now),
    toMySQLDate(note.updatedAt, now),
  ];
}

// =====================================
// SYNC ONE NOTE TO MYSQL
// =====================================

async function syncNoteToMySQL(note) {
  if (!note) return false;

  const noteId = extractId(note._id);
  const userId = extractId(note.user);

  if (!noteId || !userId) {
    throw new Error("Note ID or user ID is missing.");
  }

  const sql = `
    INSERT INTO notes (
      mongo_note_id,
      user_id,
      title,
      content,
      html_content,
      subject,
      folder,
      paper_style,
      page_color,
      font_family,
      font_size,
      text_color,
      show_margin_line,
      is_quick_note,
      created_at,
      updated_at
    )

    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE

      user_id = VALUES(user_id),
      title = VALUES(title),
      content = VALUES(content),
      html_content = VALUES(html_content),
      subject = VALUES(subject),
      folder = VALUES(folder),
      paper_style = VALUES(paper_style),
      page_color = VALUES(page_color),
      font_family = VALUES(font_family),
      font_size = VALUES(font_size),
      text_color = VALUES(text_color),
      show_margin_line = VALUES(show_margin_line),
      is_quick_note = VALUES(is_quick_note),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at)
  `;

  await pool.execute(sql, getNoteValues(note));

  return true;
}

// =====================================
// DELETE NOTE FROM MYSQL
// =====================================

async function deleteNoteFromMySQL(noteId, userId = null) {
  const cleanNoteId = extractId(noteId);
  const cleanUserId = extractId(userId);

  if (!cleanNoteId) return false;

  if (cleanUserId) {
    await pool.execute(
      `
        DELETE FROM notes
        WHERE mongo_note_id = ?
        AND user_id = ?
      `,
      [cleanNoteId, cleanUserId]
    );
  } else {
    await pool.execute(
      `
        DELETE FROM notes
        WHERE mongo_note_id = ?
      `,
      [cleanNoteId]
    );
  }

  return true;
}

// =====================================
// SYNC ALL NOTES FROM MONGODB
// =====================================

async function syncAllNotesToMySQL() {
  const Note = require("../models/Note.cjs");

  console.log("Starting MongoDB → MySQL note synchronization...");

  const cursor = Note.find({}).cursor();

  let syncedCount = 0;
  const activeNoteIds = [];

  try {
    for await (const note of cursor) {
      await syncNoteToMySQL(note);
      activeNoteIds.push(note._id.toString());
      syncedCount++;
    }

    if (activeNoteIds.length > 0) {
      const placeholders = activeNoteIds.map(() => "?").join(", ");
      await pool.query(
        `DELETE FROM notes WHERE mongo_note_id NOT IN (${placeholders})`,
        activeNoteIds
      );
    } else {
      await pool.query("DELETE FROM notes");
    }

    console.log(
      `Note synchronization completed. ${syncedCount} notes synchronized.`
    );

    return syncedCount;
  } catch (error) {
    console.error("Note synchronization failed:", error.message);

    throw error;
  } finally {
    await cursor.close();
  }
}

// =====================================
// EXPORT FUNCTIONS
// =====================================

module.exports = {
  syncNoteToMySQL,
  deleteNoteFromMySQL,
  syncAllNotesToMySQL,
};
