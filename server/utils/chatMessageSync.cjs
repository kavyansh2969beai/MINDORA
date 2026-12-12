const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// SYNC ONE MESSAGE TO MYSQL
// ==========================================

const syncMessageToMySQL = async (chat, message) => {
  if (!chat || !message) return;

  const messageId = extractId(message._id);
  const chatId = extractId(chat._id);
  const senderId = extractId(message.sender);
  const userOneId = extractId(chat.userOne);
  const userTwoId = extractId(chat.userTwo);

  if (!messageId || !chatId || !senderId || !userOneId || !userTwoId) {
    throw new Error("Missing chat participant or message sender ID.");
  }

  // Determine the receiver from the chat participants.
  const receiverId =
    senderId === userOneId ? userTwoId : userOneId;

  const attachment = message.attachment || {};

  const readBy = (message.readBy || [])
    .map((user) => extractId(user))
    .filter(Boolean);

  const deletedFor = (message.deletedFor || [])
    .map((user) => extractId(user))
    .filter(Boolean);

  const sql = `
    INSERT INTO chat_messages (
      mongo_message_id,
      mongo_chat_id,
      sender_id,
      receiver_id,
      content,
      attachment_name,
      attachment_stored_name,
      attachment_path,
      attachment_type,
      attachment_size,
      read_by,
      deleted_for,
      is_deleted_for_everyone,
      deleted_at,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      mongo_chat_id = VALUES(mongo_chat_id),
      sender_id = VALUES(sender_id),
      receiver_id = VALUES(receiver_id),
      content = VALUES(content),
      attachment_name = VALUES(attachment_name),
      attachment_stored_name = VALUES(attachment_stored_name),
      attachment_path = VALUES(attachment_path),
      attachment_type = VALUES(attachment_type),
      attachment_size = VALUES(attachment_size),
      read_by = VALUES(read_by),
      deleted_for = VALUES(deleted_for),
      is_deleted_for_everyone = VALUES(is_deleted_for_everyone),
      deleted_at = VALUES(deleted_at),
      updated_at = VALUES(updated_at)
  `;

  const now = new Date();
  const values = [
    messageId,
    chatId,
    senderId,
    receiverId,
    message.content || "",
    attachment.originalName || null,
    attachment.storedName || null,
    attachment.filePath || null,
    attachment.mimeType || null,
    attachment.size || 0,
    JSON.stringify(readBy),
    JSON.stringify(deletedFor),
    message.isDeletedForEveryone ? 1 : 0,
    toMySQLDate(message.deletedAt, null),
    toMySQLDate(message.createdAt, now),
    toMySQLDate(message.updatedAt, now),
  ];

  await pool.execute(sql, values);
};

// ==========================================
// SYNC ALL MESSAGES OF ONE CHAT
// ==========================================

const syncChatMessagesToMySQL = async (chat) => {
  if (!chat) return;

  for (const message of chat.messages || []) {
    await syncMessageToMySQL(chat, message);
  }
};

// ==========================================
// SYNC ALL CHAT MESSAGES
// ==========================================

const syncAllChatMessagesToMySQL = async () => {
  const Chat = require("../models/Chat.cjs");

  const chats = await Chat.find({})
    .select("userOne userTwo messages")
    .lean();

  let totalMessages = 0;
  const activeMessageIds = [];

  for (const chat of chats) {
    await syncChatMessagesToMySQL(chat);
    for (const msg of chat.messages || []) {
      activeMessageIds.push(msg._id.toString());
      totalMessages++;
    }
  }

  if (activeMessageIds.length > 0) {
    const placeholders = activeMessageIds.map(() => "?").join(", ");
    await pool.query(
      `DELETE FROM chat_messages WHERE mongo_message_id NOT IN (${placeholders})`,
      activeMessageIds
    );
  } else {
    await pool.query("DELETE FROM chat_messages");
  }

  console.log(`Chat messages synced to MySQL: ${totalMessages}`);
  return totalMessages;
};

// ==========================================
// DELETE ONE MESSAGE FROM MYSQL
// ==========================================

const deleteMessageFromMySQL = async (messageId) => {
  const cleanId = extractId(messageId);
  if (!cleanId) return;

  await pool.execute(
    "DELETE FROM chat_messages WHERE mongo_message_id = ?",
    [cleanId]
  );
};

// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
  syncMessageToMySQL,
  syncChatMessagesToMySQL,
  syncAllChatMessagesToMySQL,
  deleteMessageFromMySQL,
};
