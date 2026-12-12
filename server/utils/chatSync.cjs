const { pool } = require("../config/mysql.cjs");
const Chat = require("../models/Chat.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// SYNC ONE CHAT TO MYSQL
// ==========================================

const syncChatToMySQL = async (chat) => {
  if (!chat) return;

  const chatId = extractId(chat._id);
  const userOneId = extractId(chat.userOne);
  const userTwoId = extractId(chat.userTwo);
  const lastMessageSenderId = extractId(chat.lastMessageSender);

  if (!chatId || !userOneId || !userTwoId) {
    throw new Error("Chat ID or participant IDs are missing.");
  }

  const stoppedBy = (chat.stoppedBy || [])
    .map((user) => extractId(user))
    .filter(Boolean);

  const sql = `
    INSERT INTO chats (
      mongo_chat_id,
      user_one_id,
      user_two_id,
      stopped_by,
      last_message,
      last_message_sender,
      last_message_at,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      mongo_chat_id = VALUES(mongo_chat_id),
      user_one_id = VALUES(user_one_id),
      user_two_id = VALUES(user_two_id),
      stopped_by = VALUES(stopped_by),
      last_message = VALUES(last_message),
      last_message_sender = VALUES(last_message_sender),
      last_message_at = VALUES(last_message_at),
      updated_at = VALUES(updated_at)
  `;

  const now = new Date();
  const values = [
    chatId,
    userOneId,
    userTwoId,
    JSON.stringify(stoppedBy),
    chat.lastMessage || "",
    lastMessageSenderId,
    toMySQLDate(chat.lastMessageAt, null),
    toMySQLDate(chat.createdAt, now),
    toMySQLDate(chat.updatedAt, now),
  ];

  await pool.execute(sql, values);
};

// ==========================================
// DELETE CHAT FROM MYSQL
// ==========================================

const deleteChatFromMySQL = async (chatId) => {
  if (!chatId) return;

  const id = extractId(chatId);
  if (!id) return;

  // Delete messages first to avoid orphan records.
  await pool.execute(
    "DELETE FROM chat_messages WHERE mongo_chat_id = ?",
    [id]
  );

  await pool.execute(
    "DELETE FROM chats WHERE mongo_chat_id = ?",
    [id]
  );
};

// ==========================================
// SYNC ALL CHATS FROM MONGODB
// ==========================================

const syncAllChatsToMySQL = async () => {
  const chats = await Chat.find({}).lean();
  const activeChatIds = chats.map((chat) => chat._id.toString());

  if (activeChatIds.length > 0) {
    const placeholders = activeChatIds.map(() => "?").join(", ");
    await pool.query(
      `DELETE FROM chat_messages WHERE mongo_chat_id NOT IN (${placeholders})`,
      activeChatIds
    );
    await pool.query(
      `DELETE FROM chats WHERE mongo_chat_id NOT IN (${placeholders})`,
      activeChatIds
    );
  } else {
    await pool.query("DELETE FROM chat_messages");
    await pool.query("DELETE FROM chats");
  }

  for (const chat of chats) {
    await syncChatToMySQL(chat);
  }

  console.log(`Chats synced to MySQL: ${chats.length}`);
  return chats.length;
};

// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
  syncChatToMySQL,
  deleteChatFromMySQL,
  syncAllChatsToMySQL,
};
