const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const router = express.Router();

const Chat = require("../models/Chat.cjs");
const FriendRequest = require("../models/FriendRequest.cjs");
const User = require("../models/User.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

// MySQL synchronization
const {
  syncChatToMySQL,
  deleteChatFromMySQL,
} = require("../utils/chatSync.cjs");

const {
  syncMessageToMySQL,
  syncChatMessagesToMySQL,
} = require("../utils/chatMessageSync.cjs");
const {
  deleteFriendRequestByUsersFromMySQL,
} = require("../utils/friendRequestSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

router.use(authMiddleware);

// ==========================================
// MYSQL SYNC HELPERS
// ==========================================

const safeSyncChat = async (chat) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncChatToMySQL (${chat._id})`,
    fn: () => syncChatToMySQL(chat),
    queueJob: {
      type: "chat:upsert",
      entityId: chat._id.toString(),
    },
  });

  return synced;
};

const safeSyncMessage = async (chat, message) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncMessageToMySQL (${message._id})`,
    fn: () => syncMessageToMySQL(chat, message),
    queueJob: {
      type: "chat_message:upsert",
      entityId: message._id.toString(),
      payload: { chatId: chat._id.toString() },
    },
  });

  return synced;
};

const safeSyncChatMessages = async (chat) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncChatMessagesToMySQL (${chat._id})`,
    fn: () => syncChatMessagesToMySQL(chat),
    queueJob: {
      type: "chat_messages:sync_chat",
      entityId: chat._id.toString(),
    },
  });

  return synced;
};

const safeDeleteChat = async (chatId) => {
  const { synced } = await executeWithSyncQueue({
    label: `deleteChatFromMySQL (${chatId})`,
    fn: () => deleteChatFromMySQL(chatId),
    queueJob: {
      type: "chat:delete",
      entityId: chatId.toString(),
    },
  });

  return synced;
};

// ==========================================
// FILE STORAGE CONFIGURATION
// ==========================================

const uploadDirectory = path.join(
  __dirname,
  "../uploads/chat-files"
);

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true,
  });
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const allowedFileTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain",
};

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (req, file, callback) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const uniqueName = crypto.randomUUID() + extension;

    callback(null, uniqueName);
  },
});

const upload = multer({
  storage,

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const expectedMime = allowedFileTypes[extension];

    if (!expectedMime || file.mimetype !== expectedMime) {
      return callback(
        new Error("This file type is not supported.")
      );
    }

    callback(null, true);
  },
});

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const isValidId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const getSortedIds = (id1, id2) => {
  return [id1.toString(), id2.toString()].sort();
};

const getId = (value) => {
  if (!value) return null;

  if (value._id) {
    return value._id.toString();
  }

  return value.toString();
};

const isChatParticipant = (chat, userId) => {
  const currentUserId = userId.toString();

  return (
    getId(chat.userOne) === currentUserId ||
    getId(chat.userTwo) === currentUserId
  );
};

const hasStoppedChat = (chat, userId) => {
  const currentUserId = userId.toString();

  return (chat.stoppedBy || []).some(
    (id) => id.toString() === currentUserId
  );
};

const checkFriendship = async (chat) => {
  const [userOne, userTwo] = getSortedIds(
    getId(chat.userOne),
    getId(chat.userTwo)
  );

  return FriendRequest.findOne({
    userOne,
    userTwo,
    status: "accepted",
  });
};

const formatChatForList = (chat, currentUserId) => {
  const otherUser =
    getId(chat.userOne) === currentUserId
      ? chat.userTwo
      : chat.userOne;

  return {
    _id: chat._id,
    otherUser,
    lastMessage: chat.lastMessage,
    lastMessageSender: chat.lastMessageSender,
    lastMessageAt: chat.lastMessageAt,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
  };
};

const getSafeFilePath = (storedName) => {
  if (
    typeof storedName !== "string" ||
    path.basename(storedName) !== storedName
  ) {
    return null;
  }

  const filePath = path.resolve(
    uploadDirectory,
    storedName
  );

  if (!filePath.startsWith(uploadDirectory + path.sep)) {
    return null;
  }

  return filePath;
};

const deleteUploadedFile = (filePath) => {
  if (!filePath) return;

  fs.unlink(filePath, (error) => {
    if (error && error.code !== "ENOENT") {
      console.error("File cleanup error:", error);
    }
  });
};

const getAttachmentResponse = (message, chatId) => {
  if (
    message.isDeletedForEveryone ||
    !message.attachment?.storedName
  ) {
    return null;
  }

  return {
    originalName: message.attachment.originalName,
    mimeType: message.attachment.mimeType,
    size: message.attachment.size,

    previewUrl: `/api/chats/${chatId}/attachments/${message._id}/preview`,

    downloadUrl: `/api/chats/${chatId}/attachments/${message._id}/download`,
  };
};

// ==========================================
// UPDATE LAST MESSAGE AFTER DELETION
// ==========================================

const updateLastMessage = (chat) => {
  const remainingMessages = chat.messages
    .filter((message) => !message.isDeletedForEveryone)
    .sort(
      (a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );

  const latestMessage = remainingMessages[0];

  if (!latestMessage) {
    chat.lastMessage = "";
    chat.lastMessageSender = null;
    chat.lastMessageAt = null;
    return;
  }

  if (latestMessage.attachment?.originalName) {
    chat.lastMessage =
      `📎 ${latestMessage.attachment.originalName}`;
  } else {
    chat.lastMessage = latestMessage.content || "";
  }

  chat.lastMessageSender = latestMessage.sender;
  chat.lastMessageAt = latestMessage.createdAt;
};

// ==========================================
// OPEN OR CREATE CHAT
// POST /api/chats/:userId
// ==========================================

router.post("/:userId", async (req, res) => {
  try {
    const targetId = req.params.userId;
    const currentUserId = req.userId.toString();

    if (!isValidId(targetId)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    if (targetId === currentUserId) {
      return res.status(400).json({
        message: "You cannot chat with yourself.",
      });
    }

    const recipient = await User.findById(targetId).select("_id");

    if (!recipient) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    const [userOne, userTwo] = getSortedIds(
      currentUserId,
      targetId
    );

    const friendship = await FriendRequest.findOne({
      userOne,
      userTwo,
      status: "accepted",
    });

    if (!friendship) {
      return res.status(403).json({
        message: "You can only chat with accepted friends.",
      });
    }

    let chat = await Chat.findOne({
      userOne,
      userTwo,
    });

    if (chat) {
      if (hasStoppedChat(chat, currentUserId)) {
        return res.status(403).json({
          message: "This chat is stopped. Resume it to continue.",
          stopped: true,
          chatId: chat._id,
        });
      }

      await safeSyncChat(chat);

      return res.status(200).json({
        message: "Chat opened successfully.",
        chat,
      });
    }

    try {
      chat = await Chat.create({
        userOne,
        userTwo,
        messages: [],
        stoppedBy: [],
        lastMessage: "",
        lastMessageSender: null,
        lastMessageAt: null,
      });
    } catch (error) {
      if (error.code === 11000) {
        chat = await Chat.findOne({
          userOne,
          userTwo,
        });

        if (
          chat &&
          hasStoppedChat(chat, currentUserId)
        ) {
          return res.status(403).json({
            message: "This chat is stopped. Resume it to continue.",
            stopped: true,
            chatId: chat._id,
          });
        }
      } else {
        throw error;
      }
    }

    if (chat) {
      await safeSyncChat(chat);
    }

    return res.status(201).json({
      message: "Chat created successfully.",
      chat,
    });
  } catch (error) {
    console.error("Open chat:", error);

    return res.status(500).json({
      message: "Failed to open chat.",
    });
  }
});

// ==========================================
// GET ACTIVE USER CHATS
// GET /api/chats
// ==========================================

router.get("/", async (req, res) => {
  try {
    const currentUserId = req.userId.toString();

    const chats = await Chat.find({
      $and: [
        {
          $or: [
            { userOne: req.userId },
            { userTwo: req.userId },
          ],
        },
        {
          stoppedBy: { $nin: [req.userId] },
        },
      ],
    })
      .populate("userOne", "username profilePicture")
      .populate("userTwo", "username profilePicture")
      .populate("lastMessageSender", "username")
      .sort({ lastMessageAt: -1 });

    const formattedChats = chats.map((chat) =>
      formatChatForList(chat, currentUserId)
    );

    return res.status(200).json(formattedChats);
  } catch (error) {
    console.error("Fetch chats:", error);

    return res.status(500).json({
      message: "Failed to fetch chats.",
    });
  }
});

// ==========================================
// GET STOPPED CHATS
// ==========================================

router.get("/stopped", async (req, res) => {
  try {
    const currentUserId = req.userId.toString();

    const chats = await Chat.find({
      $and: [
        {
          $or: [
            { userOne: req.userId },
            { userTwo: req.userId },
          ],
        },
        {
          stoppedBy: req.userId,
        },
      ],
    })
      .populate("userOne", "username profilePicture")
      .populate("userTwo", "username profilePicture")
      .populate("lastMessageSender", "username")
      .sort({ updatedAt: -1 });

    const formattedChats = chats.map((chat) =>
      formatChatForList(chat, currentUserId)
    );

    return res.status(200).json(formattedChats);
  } catch (error) {
    console.error("Fetch stopped chats:", error);

    return res.status(500).json({
      message: "Failed to fetch stopped chats.",
    });
  }
});

// ==========================================
// STOP CHAT
// ==========================================

router.patch("/:chatId/stop", async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    if (!isChatParticipant(chat, req.userId)) {
      return res.status(403).json({
        message: "You are not a participant in this chat.",
      });
    }

    if (hasStoppedChat(chat, req.userId)) {
      return res.status(200).json({
        message: "This chat is already stopped.",
        stopped: true,
        chatId: chat._id,
      });
    }

    chat.stoppedBy.addToSet(req.userId);

    await chat.save();

    await safeSyncChat(chat);

    return res.status(200).json({
      message: "Chat stopped successfully.",
      stopped: true,
      chatId: chat._id,
    });
  } catch (error) {
    console.error("Stop chat:", error);

    return res.status(500).json({
      message: "Failed to stop chat.",
    });
  }
});

// ==========================================
// RESUME CHAT
// ==========================================

router.patch("/:chatId/resume", async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    if (!isChatParticipant(chat, req.userId)) {
      return res.status(403).json({
        message: "You are not a participant in this chat.",
      });
    }

    if (!hasStoppedChat(chat, req.userId)) {
      return res.status(200).json({
        message: "This chat is already active.",
        stopped: false,
        chatId: chat._id,
      });
    }

    chat.stoppedBy.pull(req.userId);

    await chat.save();

    await safeSyncChat(chat);

    return res.status(200).json({
      message: "Chat resumed successfully.",
      stopped: false,
      chatId: chat._id,
    });
  } catch (error) {
    console.error("Resume chat:", error);

    return res.status(500).json({
      message: "Failed to resume chat.",
    });
  }
});

// ==========================================
// GET SINGLE CHAT AND MESSAGE HISTORY
// ==========================================

router.get("/:chatId", async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findById(chatId)
      .populate("userOne", "username profilePicture")
      .populate("userTwo", "username profilePicture")
      .populate("messages.sender", "username profilePicture")
      .populate("messages.readBy", "username");

    if (!chat) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    if (!isChatParticipant(chat, req.userId)) {
      return res.status(403).json({
        message: "You are not a participant in this chat.",
      });
    }

    if (hasStoppedChat(chat, req.userId)) {
      return res.status(403).json({
        message: "This chat is stopped. Resume it to continue.",
        stopped: true,
      });
    }

    const currentUserId = req.userId.toString();

    const chatData = chat.toObject();

    chatData.messages = chatData.messages
      .filter((message) => {
        return !message.deletedFor?.some(
          (id) => getId(id) === currentUserId
        );
      })
      .map((message) => ({
        ...message,
        attachment: getAttachmentResponse(message, chatId),
      }));

    return res.status(200).json(chatData);
  } catch (error) {
    console.error("Fetch chat:", error);

    return res.status(500).json({
      message: "Failed to fetch conversation.",
    });
  }
});

// ==========================================
// SEND TEXT MESSAGE
// ==========================================

router.post("/:chatId/messages", async (req, res) => {
  try {
    const { chatId } = req.params;
    const { content } = req.body;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    if (
      typeof content !== "string" ||
      !content.trim()
    ) {
      return res.status(400).json({
        message: "Please enter a message.",
      });
    }

    if (content.trim().length > 5000) {
      return res.status(400).json({
        message: "Message cannot exceed 5000 characters.",
      });
    }

    const chat = await Chat.findById(chatId);

    if (!chat || !isChatParticipant(chat, req.userId)) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    if (hasStoppedChat(chat, req.userId)) {
      return res.status(403).json({
        message: "Resume this chat before sending messages.",
        stopped: true,
      });
    }

    const friendship = await checkFriendship(chat);

    if (!friendship) {
      return res.status(403).json({
        message: "You are no longer friends with this student.",
      });
    }

    const messageContent = content.trim();

    chat.messages.push({
      sender: req.userId,
      content: messageContent,
      readBy: [req.userId],
    });

    chat.lastMessage = messageContent;
    chat.lastMessageSender = req.userId;
    chat.lastMessageAt = new Date();

    await chat.save();

    const savedMessage =
      chat.messages[chat.messages.length - 1];

    // Sync parent first, then the message.
    await safeSyncChat(chat);
    await safeSyncMessage(chat, savedMessage);

    return res.status(201).json({
      message: "Message sent successfully.",
      chatId: chat._id,
      newMessage: savedMessage,
    });
  } catch (error) {
    console.error("Send message:", error);

    return res.status(500).json({
      message: "Failed to send message.",
    });
  }
});

// ==========================================
// UPLOAD FILE ATTACHMENT
// ==========================================

router.post(
  "/:chatId/messages/attachment",

  (req, res, next) => {
    upload.single("file")(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        if (req.file?.path) {
          deleteUploadedFile(req.file.path);
        }

        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            message: "File size cannot exceed 10 MB.",
          });
        }

        return res.status(400).json({
          message: error.message,
        });
      }

      if (error) {
        if (req.file?.path) {
          deleteUploadedFile(req.file.path);
        }

        return res.status(400).json({
          message: error.message,
        });
      }

      next();
    });
  },

  async (req, res) => {
    let uploadedPath = null;

    try {
      const { chatId } = req.params;

      if (!isValidId(chatId)) {
        if (req.file) {
          deleteUploadedFile(req.file.path);
        }

        return res.status(400).json({
          message: "Invalid chat ID.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Please select a file.",
        });
      }

      uploadedPath = req.file.path;

      const chat = await Chat.findById(chatId);

      if (!chat || !isChatParticipant(chat, req.userId)) {
        deleteUploadedFile(uploadedPath);

        return res.status(404).json({
          message: "Chat not found.",
        });
      }

      if (hasStoppedChat(chat, req.userId)) {
        deleteUploadedFile(uploadedPath);

        return res.status(403).json({
          message: "Resume this chat before sending attachments.",
          stopped: true,
        });
      }

      const friendship = await checkFriendship(chat);

      if (!friendship) {
        deleteUploadedFile(uploadedPath);

        return res.status(403).json({
          message: "You are no longer friends with this student.",
        });
      }

      const originalName = path
        .basename(req.file.originalname)
        .replace(/[\r\n]/g, "")
        .slice(0, 200);

      chat.messages.push({
        sender: req.userId,
        content: "",

        attachment: {
          originalName,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
          filePath: req.file.filename,
        },

        readBy: [req.userId],
      });

      chat.lastMessage = `📎 ${originalName}`;
      chat.lastMessageSender = req.userId;
      chat.lastMessageAt = new Date();

      await chat.save();

      const savedMessage =
        chat.messages[chat.messages.length - 1];

      await safeSyncChat(chat);
      await safeSyncMessage(chat, savedMessage);

      const sender = await User.findById(req.userId).select(
        "username profilePicture"
      );

      const messageData = {
        _id: savedMessage._id,
        chatId: chat._id,

        sender: {
          _id: req.userId,
          username: sender?.username || "Unknown",
          profilePicture: sender?.profilePicture || "",
        },

        content: "",

        attachment: {
          originalName,
          mimeType: req.file.mimetype,
          size: req.file.size,

          previewUrl: `/api/chats/${chatId}/attachments/${savedMessage._id}/preview`,

          downloadUrl: `/api/chats/${chatId}/attachments/${savedMessage._id}/download`,
        },

        readBy: savedMessage.readBy,
        createdAt: savedMessage.createdAt,
      };

      uploadedPath = null;

      const io = req.app.get("io");

      if (io) {
        io.to(`chat:${chatId}`).emit(
          "receive_message",
          messageData
        );
      }

      return res.status(201).json({
        message: "File uploaded successfully.",
        chatId: chat._id,
        newMessage: messageData,
      });
    } catch (error) {
      console.error("Upload attachment:", error);

      if (uploadedPath) {
        deleteUploadedFile(uploadedPath);
      }

      return res.status(500).json({
        message: "Failed to upload attachment.",
      });
    }
  }
);

// ==========================================
// PREVIEW ATTACHMENT
// ==========================================

router.get(
  "/:chatId/attachments/:messageId/preview",
  async (req, res) => {
    try {
      const { chatId, messageId } = req.params;

      if (!isValidId(chatId) || !isValidId(messageId)) {
        return res.status(400).json({
          message: "Invalid chat or message ID.",
        });
      }

      const chat = await Chat.findById(chatId);

      if (!chat || !isChatParticipant(chat, req.userId)) {
        return res.status(404).json({
          message: "Chat not found.",
        });
      }

      const message = chat.messages.id(messageId);

      if (
        !message ||
        message.isDeletedForEveryone ||
        !message.attachment?.storedName
      ) {
        return res.status(404).json({
          message: "Attachment not found.",
        });
      }

      const mimeType = message.attachment.mimeType;

      const canPreview =
        mimeType.startsWith("image/") ||
        mimeType === "application/pdf";

      if (!canPreview) {
        return res.status(415).json({
          message: "Preview is not available for this file type.",
        });
      }

      const filePath = getSafeFilePath(
        message.attachment.storedName
      );

      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).json({
          message: "File not found on server.",
        });
      }

      res.setHeader("Content-Type", mimeType);
      res.setHeader("Content-Disposition", "inline");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");

      return res.sendFile(filePath);
    } catch (error) {
      console.error("Preview attachment:", error);

      return res.status(500).json({
        message: "Failed to preview attachment.",
      });
    }
  }
);

// ==========================================
// DOWNLOAD ATTACHMENT
// ==========================================

router.get(
  "/:chatId/attachments/:messageId/download",
  async (req, res) => {
    try {
      const { chatId, messageId } = req.params;

      if (!isValidId(chatId) || !isValidId(messageId)) {
        return res.status(400).json({
          message: "Invalid chat or message ID.",
        });
      }

      const chat = await Chat.findById(chatId);

      if (!chat || !isChatParticipant(chat, req.userId)) {
        return res.status(404).json({
          message: "Chat not found.",
        });
      }

      const message = chat.messages.id(messageId);

      if (
        !message ||
        message.isDeletedForEveryone ||
        !message.attachment?.storedName
      ) {
        return res.status(404).json({
          message: "Attachment not found.",
        });
      }

      const filePath = getSafeFilePath(
        message.attachment.storedName
      );

      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).json({
          message: "File not found on server.",
        });
      }

      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");

      return res.download(
        filePath,
        message.attachment.originalName
      );
    } catch (error) {
      console.error("Download attachment:", error);

      return res.status(500).json({
        message: "Failed to download attachment.",
      });
    }
  }
);

// ==========================================
// DELETE MESSAGE
// ==========================================

router.delete(
  "/:chatId/messages/:messageId",
  async (req, res) => {
    try {
      const { chatId, messageId } = req.params;
      const { deleteFor } = req.body;

      const currentUserId = req.userId.toString();

      if (!isValidId(chatId) || !isValidId(messageId)) {
        return res.status(400).json({
          message: "Invalid chat or message ID.",
        });
      }

      if (!["me", "everyone"].includes(deleteFor)) {
        return res.status(400).json({
          message: "Invalid deletion option.",
        });
      }

      const chat = await Chat.findById(chatId);

      if (!chat || !isChatParticipant(chat, req.userId)) {
        return res.status(404).json({
          message: "Chat not found.",
        });
      }

      const message = chat.messages.id(messageId);

      if (!message) {
        return res.status(404).json({
          message: "Message not found.",
        });
      }

      if (message.isDeletedForEveryone) {
        return res.status(400).json({
          message: "This message has already been deleted.",
        });
      }

      // DELETE FOR ME
      if (deleteFor === "me") {
        const alreadyDeleted = message.deletedFor.some(
          (id) => id.toString() === currentUserId
        );

        if (alreadyDeleted) {
          return res.status(400).json({
            message: "Message already deleted for you.",
          });
        }

        message.deletedFor.push(req.userId);

        await chat.save();

        await safeSyncMessage(chat, message);

        const io = req.app.get("io");

        const eventData = {
          chatId,
          messageId,
          deleteFor: "me",
          deletedFor: [currentUserId],
        };

        if (io) {
          io.to(`chat:${chatId}`).emit(
            "message_deleted",
            eventData
          );
        }

        return res.status(200).json({
          message: "Message deleted for you.",
          ...eventData,
        });
      }

      // DELETE FOR EVERYONE
      const senderId = getId(message.sender);

      if (senderId !== currentUserId) {
        return res.status(403).json({
          message:
            "Only the sender can delete this message for everyone.",
        });
      }

      const storedName = message.attachment?.storedName;

      const filePath = storedName
        ? getSafeFilePath(storedName)
        : null;

      message.content = "";
      message.isDeletedForEveryone = true;
      message.deletedAt = new Date();

      message.attachment = {
        originalName: "",
        storedName: "",
        mimeType: "",
        size: 0,
        filePath: "",
      };

      updateLastMessage(chat);

      await chat.save();

      await safeSyncChat(chat);
      await safeSyncMessage(chat, message);

      if (filePath) {
        deleteUploadedFile(filePath);
      }

      const eventData = {
        chatId,
        messageId,
        deleteFor: "everyone",
        isDeletedForEveryone: true,
        deletedAt: message.deletedAt,
      };

      const io = req.app.get("io");

      if (io) {
        io.to(`chat:${chatId}`).emit(
          "message_deleted",
          eventData
        );
      }

      return res.status(200).json({
        message: "Message deleted for everyone.",
        ...eventData,
      });
    } catch (error) {
      console.error("Delete message:", error);

      return res.status(500).json({
        message: "Failed to delete message.",
      });
    }
  }
);

// ==========================================
// MARK MESSAGES AS READ
// ==========================================

router.patch("/:chatId/read", async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findById(chatId);

    if (!chat || !isChatParticipant(chat, req.userId)) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    if (hasStoppedChat(chat, req.userId)) {
      return res.status(403).json({
        message: "Resume this chat before updating read status.",
        stopped: true,
      });
    }

    let updatedCount = 0;

    chat.messages.forEach((message) => {
      const alreadyRead = message.readBy.some(
        (id) => id.toString() === req.userId.toString()
      );

      const isOwnMessage =
        message.sender.toString() === req.userId.toString();

      if (!alreadyRead && !isOwnMessage) {
        message.readBy.push(req.userId);
        updatedCount++;
      }
    });

    if (updatedCount > 0) {
      await chat.save();

      await safeSyncChatMessages(chat);
    }

    return res.status(200).json({
      message: "Messages marked as read.",
      updatedCount,
    });
  } catch (error) {
    console.error("Mark messages read:", error);

    return res.status(500).json({
      message: "Failed to update read status.",
    });
  }
});

// ==========================================
// REMOVE FRIEND AND DELETE ENTIRE CONVERSATION
// ==========================================

router.delete(
  "/:chatId/remove-friend",
  async (req, res) => {
    try {
      const { chatId } = req.params;
      const currentUserId = req.userId.toString();

      if (!isValidId(chatId)) {
        return res.status(400).json({
          message: "Invalid chat ID.",
        });
      }

      const chat = await Chat.findById(chatId);

      if (!chat) {
        return res.status(404).json({
          message: "Conversation not found.",
        });
      }

      if (!isChatParticipant(chat, req.userId)) {
        return res.status(403).json({
          message:
            "You are not a participant in this conversation.",
        });
      }

      const otherUserId =
        getId(chat.userOne) === currentUserId
          ? getId(chat.userTwo)
          : getId(chat.userOne);

      if (!otherUserId) {
        return res.status(400).json({
          message: "Unable to identify the other participant.",
        });
      }

      const [userOne, userTwo] = getSortedIds(
        currentUserId,
        otherUserId
      );

      const storedFiles = chat.messages
        .map((message) => message.attachment?.storedName)
        .filter(Boolean);

      await FriendRequest.deleteMany({
        userOne,
        userTwo,
      });

      await Chat.findByIdAndDelete(chatId);

      // Delete corresponding SQL chat, messages, and friend request.
      await safeDeleteChat(chatId);

      await executeWithSyncQueue({
        label: `deleteFriendRequestByUsersFromMySQL (${userOne}:${userTwo})`,
        fn: () => deleteFriendRequestByUsersFromMySQL(userOne, userTwo),
        queueJob: {
          type: "friend_request:delete_pair",
          entityId: `${userOne}:${userTwo}`,
          payload: { userOne, userTwo },
        },
      });

      storedFiles.forEach((storedName) => {
        const filePath = getSafeFilePath(storedName);

        if (filePath) {
          deleteUploadedFile(filePath);
        }
      });

      const io = req.app.get("io");

      if (io) {
        io.to(`chat:${chatId}`).emit("chat_deleted", {
          chatId,
          reason: "friend_removed",
          removedBy: currentUserId,
          friendId: otherUserId,
        });
      }

      return res.status(200).json({
        message:
          "Friend removed and conversation permanently deleted.",
        chatId,
        friendId: otherUserId,
      });
    } catch (error) {
      console.error("Remove friend and delete conversation:", error);

      return res.status(500).json({
        message:
          "Failed to remove friend and delete conversation.",
      });
    }
  }
);

// ==========================================
// DELETE ENTIRE CHAT
// ==========================================

router.delete("/:chatId", async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!isValidId(chatId)) {
      return res.status(400).json({
        message: "Invalid chat ID.",
      });
    }

    const chat = await Chat.findById(chatId);

    if (!chat || !isChatParticipant(chat, req.userId)) {
      return res.status(404).json({
        message: "Chat not found.",
      });
    }

    const storedFiles = chat.messages
      .map((message) => message.attachment?.storedName)
      .filter(Boolean);

    await Chat.findByIdAndDelete(chatId);

    // Delete corresponding SQL chat and messages.
    await safeDeleteChat(chatId);

    storedFiles.forEach((storedName) => {
      const filePath = getSafeFilePath(storedName);

      if (filePath) {
        deleteUploadedFile(filePath);
      }
    });

    const io = req.app.get("io");

    if (io) {
      io.to(`chat:${chatId}`).emit("chat_deleted", {
        chatId,
        reason: "chat_deleted",
      });
    }

    return res.status(200).json({
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    console.error("Delete chat:", error);

    return res.status(500).json({
      message: "Failed to delete conversation.",
    });
  }
});

// ==========================================
// MULTER ERROR HANDLER
// ==========================================

router.use((error, req, res, next) => {
  console.error("Chat route error:", error);

  if (res.headersSent) {
    return next(error);
  }

  return res.status(400).json({
    message: error.message || "Invalid request.",
  });
});

module.exports = router;