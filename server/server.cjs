const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const http = require("http");
const path = require("path");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

// Load environment variables
dotenv.config({ path: path.join(__dirname, ".env") });

// Models
const Chat = require("./models/Chat.cjs");
const FriendRequest = require("./models/FriendRequest.cjs");
const User = require("./models/User.cjs");
const Task = require("./models/Task.cjs");
const Project = require("./models/Project.cjs");

// Notification helper
const createNotification = require("./utils/createNotification.cjs");

//SQL connecctions
const { ensureMySQLSchema } = require("./utils/mysqlSchema.cjs");
const {
  processSyncQueue,
  startSyncRetryWorker,
  executeWithSyncQueue,
  getPendingSyncCount,
} = require("./utils/syncQueue.cjs");
const { syncAllTasksToMySQL } = require("./utils/taskSync.cjs");
const { syncAllProjectsToMySQL } = require("./utils/projectSync.cjs");
const { syncAllUsersToMySQL } = require("./utils/userSync.cjs");
const { syncAllResourcesToMySQL } = require("./utils/resourceSync.cjs");
const { syncAllNotesToMySQL } = require("./utils/noteSync.cjs");
const {
  syncAllFriendRequestsToMySQL,
} = require("./utils/friendRequestSync.cjs");
const {
  syncChatToMySQL,
  syncAllChatsToMySQL,
} = require("./utils/chatSync.cjs");
const {
  syncMessageToMySQL,
  syncAllChatMessagesToMySQL,
} = require("./utils/chatMessageSync.cjs");
const { syncAllCommunitiesToMySQL } = require("./utils/communitySync.cjs");
// ==========================================
// MYSQL CONNECTION
// ==========================================

const {
  pool,
  testMySQLConnection,
} = require("./config/mysql.cjs");

const app = express();
const server = http.createServer(app);

// ==========================================
// SOCKET.IO CONFIGURATION
// ==========================================

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

// Make Socket.IO accessible inside Express routes
app.set("io", io);

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json({ limit: "10mb" }));

// ==========================================
// API ROUTES
// ==========================================

const authRoutes = require("./routes/auth.cjs");
app.use("/api/auth", authRoutes);

const friendRoutes = require("./routes/friends.cjs");
app.use("/api/friends", friendRoutes);

const chatRoutes = require("./routes/chats.cjs");
app.use("/api/chats", chatRoutes);

const profileRoutes = require("./routes/profile.cjs");
app.use("/api/profile", profileRoutes);

const taskRoutes = require("./routes/tasks.cjs");
app.use("/api/tasks", taskRoutes);

const projectRoutes = require("./routes/projects.cjs");
app.use("/api/projects", projectRoutes);

const noteRoutes = require("./routes/notes.cjs");
app.use("/api/notes", noteRoutes);

const resourceRoutes = require("./routes/resources.cjs");
app.use("/api/resources", resourceRoutes);

const leaderboardRoutes = require("./routes/leaderboard.cjs");
app.use("/api/leaderboard", leaderboardRoutes);

const activityRoutes = require("./routes/activities.cjs");
app.use("/api/activities", activityRoutes);

const notificationRoutes = require("./routes/notifications.cjs");
app.use("/api/notifications", notificationRoutes);

// AI Assistant conversations
const conversationRoutes = require("./routes/conversations.cjs");
app.use("/api/conversations", conversationRoutes);

// Communities
const communityRoutes = require("./routes/communities.cjs");
app.use("/api/communities", communityRoutes);

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
  res.json({
    message: "Mindora backend is running!",
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", async (req, res) => {
  const mongoConnected =
    mongoose.connection.readyState === 1;

  let mysqlConnected = false;

  try {
    await pool.query("SELECT 1");
    mysqlConnected = true;
  } catch (error) {
    console.error("MySQL health check failed:", error.message);
  }

  const bothConnected = mongoConnected && mysqlConnected;

  res.status(bothConnected ? 200 : 503).json({
    status: bothConnected ? "OK" : "DEGRADED",

    databases: {
      mongodb: mongoConnected ? "Connected" : "Disconnected",
      mysql: mysqlConnected ? "Connected" : "Disconnected",
    },

    pendingSyncJobs: getPendingSyncCount(),

    aiConfigured: Boolean(process.env.GROQ_API_KEY),
  });
});

// ==========================================
// SOCKET.IO AUTHENTICATION
// ==========================================

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication token required."));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.userId) {
      return next(new Error("Invalid authentication token."));
    }

    socket.data.userId = decoded.userId.toString();

    next();
  } catch (error) {
    next(new Error("Invalid or expired authentication token."));
  }
});

// ==========================================
// CHECK FRIENDSHIP
// ==========================================

async function checkFriendship(userId, chat) {
  const userOne = chat.userOne.toString();
  const userTwo = chat.userTwo.toString();

  const friendship = await FriendRequest.findOne({
    userOne,
    userTwo,
    status: "accepted",
  });

  return Boolean(friendship);
}

// ==========================================
// CHECK PERSONAL STOP STATUS
// ==========================================

function hasStoppedChat(chat, userId) {
  return (chat.stoppedBy || []).some(
    (id) => id.toString() === userId.toString()
  );
}

// ==========================================
// CHECK CHAT PARTICIPANT
// ==========================================

function isChatParticipant(chat, userId) {
  return (
    chat.userOne.toString() === userId.toString() ||
    chat.userTwo.toString() === userId.toString()
  );
}

// ==========================================
// SOCKET.IO CONNECTION
// ==========================================

io.on("connection", (socket) => {
  const userId = socket.data.userId;

  console.log("Authenticated user connected:", userId);

  // ========================================
  // JOIN PERSONAL NOTIFICATION ROOM
  // ========================================

  const personalRoom = `user:${userId}`;

  socket.join(personalRoom);

  console.log(`${userId} joined notification room`);

  // ========================================
  // JOIN PRIVATE CHAT ROOM
  // ========================================

  socket.on("join_chat", async (data, callback) => {
    try {
      const chatId = data?.chatId;

      if (!mongoose.isValidObjectId(chatId)) {
        throw new Error("Invalid chat ID.");
      }

      const chat = await Chat.findById(chatId);

      if (!chat) {
        throw new Error("Chat not found.");
      }

      if (!isChatParticipant(chat, userId)) {
        throw new Error(
          "You are not a participant in this chat."
        );
      }

      if (hasStoppedChat(chat, userId)) {
        throw new Error(
          "This chat is stopped. Resume it before opening."
        );
      }

      const isFriend = await checkFriendship(userId, chat);

      if (!isFriend) {
        throw new Error(
          "You must be friends to join this chat."
        );
      }

      const room = `chat:${chatId}`;

      socket.join(room);

      console.log(`${userId} joined room ${room}`);

      if (typeof callback === "function") {
        callback({
          success: true,
          message: "Joined chat successfully.",
          chatId,
        });
      }
    } catch (error) {
      if (typeof callback === "function") {
        callback({
          success: false,
          message: error.message,
        });
      }
    }
  });

  // ========================================
  // LEAVE PRIVATE CHAT ROOM
  // ========================================

  socket.on("leave_chat", (data, callback) => {
    const chatId = data?.chatId;

    if (!mongoose.isValidObjectId(chatId)) {
      if (typeof callback === "function") {
        callback({
          success: false,
          message: "Invalid chat ID.",
        });
      }

      return;
    }

    socket.leave(`chat:${chatId}`);

    if (typeof callback === "function") {
      callback({
        success: true,
        message: "Left chat successfully.",
      });
    }
  });

  // ========================================
  // SEND REAL-TIME TEXT MESSAGE
  // ========================================

  socket.on("send_message", async (data, callback) => {
    try {
      const { chatId, content } = data || {};

      if (!mongoose.isValidObjectId(chatId)) {
        throw new Error("Invalid chat ID.");
      }

      if (
        typeof content !== "string" ||
        !content.trim() ||
        content.trim().length > 5000
      ) {
        throw new Error(
          "Message must contain 1 to 5000 characters."
        );
      }

      const chat = await Chat.findById(chatId);

      if (!chat) {
        throw new Error("Chat not found.");
      }

      if (!isChatParticipant(chat, userId)) {
        throw new Error(
          "You cannot send messages in this chat."
        );
      }

      if (hasStoppedChat(chat, userId)) {
        throw new Error(
          "Resume this chat before sending messages."
        );
      }

      const isFriend = await checkFriendship(userId, chat);

      if (!isFriend) {
        throw new Error(
          "You must be friends to send messages."
        );
      }

      chat.messages.push({
        sender: userId,
        content: content.trim(),
        readBy: [userId],
      });

      chat.lastMessage = content.trim();
      chat.lastMessageSender = userId;
      chat.lastMessageAt = new Date();

      await chat.save();

      const sender = await User.findById(userId).select(
        "username profilePicture"
      );

      const savedMessage =
        chat.messages[chat.messages.length - 1];

      // Synchronize chat and message with MySQL (queue retry if temporarily unavailable).
      await executeWithSyncQueue({
        label: `syncChatToMySQL (socket send_message ${chat._id})`,
        fn: () => syncChatToMySQL(chat),
        queueJob: {
          type: "chat:upsert",
          entityId: chat._id.toString(),
        },
      });

      await executeWithSyncQueue({
        label: `syncMessageToMySQL (socket send_message ${savedMessage._id})`,
        fn: () => syncMessageToMySQL(chat, savedMessage),
        queueJob: {
          type: "chat_message:upsert",
          entityId: savedMessage._id.toString(),
          payload: { chatId: chat._id.toString() },
        },
      });

      const messageData = {
        _id: savedMessage._id,
        chatId: chat._id,

        sender: {
          _id: userId,
          username: sender?.username || "Unknown",
          profilePicture: sender?.profilePicture || "",
        },

        content: savedMessage.content,
        attachment: savedMessage.attachment,
        readBy: savedMessage.readBy,
        createdAt: savedMessage.createdAt,
      };

      io.to(`chat:${chatId}`).emit(
        "receive_message",
        messageData
      );

      // ========================================
      // CREATE RECIPIENT CHAT NOTIFICATION
      // ========================================

      const recipientId =
        chat.userOne.toString() === userId
          ? chat.userTwo.toString()
          : chat.userOne.toString();

      await createNotification({
        io,
        user: recipientId,
        category: "chat",
        event: "message_received",
        title: `New message from ${sender?.username || "Someone"}`,

        message:
          content.trim().length > 100
            ? `${content.trim().substring(0, 100)}...`
            : content.trim(),

        relatedId: savedMessage._id,
        target: "/chats",
        actor: userId,
      });

      console.log("Message sent in chat:", chatId);

      console.log(
        "Chat notification created for:",
        recipientId
      );

      if (typeof callback === "function") {
        callback({
          success: true,
          message: "Message sent successfully.",
          data: messageData,
        });
      }
    } catch (error) {
      console.error("Socket message error:", error);

      if (typeof callback === "function") {
        callback({
          success: false,
          message: error.message,
        });
      }
    }
  });

  // ========================================
  // DISCONNECT
  // ========================================

  socket.on("disconnect", () => {
    console.log("User disconnected:", userId);
  });
});

// ==========================================
// TASK & PROJECT DEADLINE REMINDERS
// ==========================================

const TIME_ZONE = "Asia/Kolkata";

// Get a date in YYYY-MM-DD format using IST.
function getMindoraDateKey(date) {
  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return null;
  }

  if (
    value.getUTCHours() === 0 &&
    value.getUTCMinutes() === 0 &&
    value.getUTCSeconds() === 0 &&
    value.getUTCMilliseconds() === 0
  ) {
    return [
      value.getUTCFullYear(),
      String(value.getUTCMonth() + 1).padStart(2, "0"),
      String(value.getUTCDate()).padStart(2, "0"),
    ].join("-");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const dateParts = {};

  parts.forEach((part) => {
    dateParts[part.type] = part.value;
  });

  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

// Calculate difference between calendar dates.
function getDayDifference(targetDate, currentDate) {
  const target = new Date(`${targetDate}T00:00:00.000Z`);
  const current = new Date(`${currentDate}T00:00:00.000Z`);

  return Math.round(
    (target.getTime() - current.getTime()) /
      (24 * 60 * 60 * 1000)
  );
}

// Create reminder without generating duplicates.
async function sendDeadlineReminder({
  userId,
  category,
  event,
  title,
  message,
  relatedId,
  target,
  dueDateKey,
  metadata,
}) {
  await createNotification({
    io,
    user: userId,
    category,
    event,
    title,
    message,
    relatedId,
    target,
    dedupeKey: `${category}:${relatedId}:${event}:${dueDateKey}`,
    metadata,
  });
}

// Check all incomplete tasks and unfinished projects.
async function runDeadlineReminderCheck() {
  const today = getMindoraDateKey(new Date());

  if (!today) {
    return;
  }

  console.log(
    "Checking task and project deadlines for:",
    today
  );

  try {
    // ========================================
    // TASK REMINDERS
    // ========================================

    const tasks = await Task.find({
      completed: false,
    }).select("_id user title dueDate");

    for (const task of tasks) {
      const dueDateKey = getMindoraDateKey(task.dueDate);

      if (!dueDateKey) continue;

      const daysRemaining = getDayDifference(
        dueDateKey,
        today
      );

      let reminder = null;

      if (daysRemaining === 1) {
        reminder = {
          event: "task_due_tomorrow",
          title: "Task due tomorrow",
          message: `"${task.title}" is due tomorrow.`,
        };
      } else if (daysRemaining === 0) {
        reminder = {
          event: "task_due_today",
          title: "Task due today",
          message: `"${task.title}" is due today.`,
        };
      } else if (daysRemaining < 0) {
        reminder = {
          event: "task_overdue",
          title: "Task overdue",
          message: `"${task.title}" is overdue. Remember to review it.`,
        };
      }

      if (!reminder) continue;

      await sendDeadlineReminder({
        userId: task.user,
        category: "task",
        event: reminder.event,
        title: reminder.title,
        message: reminder.message,
        relatedId: task._id,
        target: `/dashboard?taskId=${task._id}`,
        dueDateKey,
        metadata: {
          taskId: task._id.toString(),
          dueDate: dueDateKey,
        },
      });
    }

    // ========================================
    // PROJECT DEADLINE REMINDERS
    // ========================================

    const projects = await Project.find({
      status: { $ne: "Completed" },
      deadline: { $ne: null },
    }).select("_id user title deadline status");

    for (const project of projects) {
      const deadlineKey = getMindoraDateKey(
        project.deadline
      );

      if (!deadlineKey) continue;

      const daysRemaining = getDayDifference(
        deadlineKey,
        today
      );

      let reminder = null;

      if (daysRemaining === 2) {
        reminder = {
          event: "project_deadline_in_2_days",
          title: "Project deadline approaching",
          message: `"${project.title}" has its deadline in 2 days.`,
        };
      } else if (daysRemaining === 1) {
        reminder = {
          event: "project_deadline_tomorrow",
          title: "Project deadline tomorrow",
          message: `"${project.title}" is due tomorrow.`,
        };
      } else if (daysRemaining === 0) {
        reminder = {
          event: "project_deadline_today",
          title: "Project deadline today",
          message: `"${project.title}" is due today.`,
        };
      } else if (daysRemaining < 0) {
        reminder = {
          event: "project_overdue",
          title: "Project overdue",
          message: `"${project.title}" has passed its deadline.`,
        };
      }

      if (!reminder) continue;

      await sendDeadlineReminder({
        userId: project.user,
        category: "project",
        event: reminder.event,
        title: reminder.title,
        message: reminder.message,
        relatedId: project._id,
        target: `/projects?projectId=${project._id}`,
        dueDateKey: deadlineKey,
        metadata: {
          projectId: project._id.toString(),
          deadline: deadlineKey,
        },
      });
    }

    console.log("Deadline reminder check completed.");
  } catch (error) {
    console.error(
      "Deadline reminder check failed:",
      error
    );
  }
}

// Prevent overlapping reminder checks.
let deadlineCheckRunning = false;

async function safeDeadlineReminderCheck() {
  if (deadlineCheckRunning) return;

  deadlineCheckRunning = true;

  try {
    await runDeadlineReminderCheck();
  } finally {
    deadlineCheckRunning = false;
  }
}

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect MongoDB
    await mongoose.connect(process.env.MONGO_URI);

console.log("MongoDB connected successfully!");

console.log("MongoDB diagnostic:", {
  database: mongoose.connection.name,
  host: mongoose.connection.host,
  readyState: mongoose.connection.readyState,
});

console.log("MongoDB document counts:", {
  users: await User.countDocuments(),
  tasks: await Task.countDocuments(),
  projects: await Project.countDocuments(),
});

    // Connect MySQL and ensure schema
    await testMySQLConnection();
    await ensureMySQLSchema();

    // Drain any queued retries from previous downtime before full sync.
    await processSyncQueue();

    // Synchronize users first because other tables depend on them.
    await syncAllUsersToMySQL();

    // Synchronize application data.
    await syncAllTasksToMySQL();
    await syncAllProjectsToMySQL();
    await syncAllResourcesToMySQL();
    await syncAllNotesToMySQL();
    await syncAllFriendRequestsToMySQL();
    await syncAllChatsToMySQL();
    await syncAllChatMessagesToMySQL();
    await syncAllCommunitiesToMySQL();

    // Start background retry worker for transient MySQL failures.
    startSyncRetryWorker();

    // Run the first reminder check immediately.
    safeDeadlineReminderCheck();

    // Check deadlines every 60 seconds.
    const deadlineReminderInterval = setInterval(() => {
      safeDeadlineReminderCheck();
    }, 60 * 1000);

    deadlineReminderInterval.unref();

    console.log(
      "Task and project deadline reminders are running."
    );

    server.listen(PORT, "0.0.0.0", () => {
      console.log(
        `Mindora backend running on 0.0.0.0:${PORT}`
      );

      console.log(
        `Groq AI: ${
          process.env.GROQ_API_KEY
            ? "Configured"
            : "API key missing"
        }`
      );

      console.log("Socket.IO real-time chat is ready!");
      console.log("Chat file-sharing integration is ready!");
      console.log("Communities API route registered!");
      console.log("Recent Activity API route registered!");
      console.log("Notifications API route registered!");
      console.log("Stop Chat / Resume Chat protection is ready!");
    });
  } catch (error) {
    console.error(
      "Failed to start Mindora backend:",
      error.message
    );

    process.exit(1);
  }
}

startServer();