const fs = require("fs");
const path = require("path");

const QUEUE_FILE = path.resolve(
  __dirname,
  "../storage/mysql-sync-queue.json"
);

const JOB_PRIORITY = {
  "user:upsert": 1,
  "friend_request:upsert": 2,
  "task:upsert": 3,
  "project:upsert": 3,
  "resource:upsert": 3,
  "note:upsert": 3,
  "community:upsert": 3,
  "chat:upsert": 4,
  "chat_message:upsert": 5,
  "chat_messages:sync_chat": 5,
  "chat_message:delete": 6,
  "chat:delete": 7,
  "friend_request:delete": 7,
  "friend_request:delete_pair": 7,
  "task:delete": 7,
  "project:delete": 7,
  "resource:delete": 7,
  "note:delete": 7,
  "community:delete": 7,
  "user:delete": 8,
};

let queue = [];
let loaded = false;
let processing = false;
let workerTimer = null;
let writeChain = Promise.resolve();

function ensureQueueLoaded() {
  if (loaded) return;
  loaded = true;

  try {
    if (fs.existsSync(QUEUE_FILE)) {
      const raw = fs.readFileSync(QUEUE_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        queue = parsed;
      }
    }
  } catch (error) {
    console.error(
      "Failed to load MySQL sync queue from disk:",
      error.message
    );
    queue = [];
  }
}

function persistQueue() {
  const snapshot = JSON.stringify(queue, null, 2);

  writeChain = writeChain
    .then(async () => {
      await fs.promises.mkdir(path.dirname(QUEUE_FILE), {
        recursive: true,
      });
      await fs.promises.writeFile(QUEUE_FILE, snapshot, "utf8");
    })
    .catch((error) => {
      console.error(
        "Failed to persist MySQL sync queue:",
        error.message
      );
    });

  return writeChain;
}

function buildJobKey(job) {
  if (job.key) return job.key;
  return `${job.type}:${job.entityId || ""}`;
}

async function enqueueSyncJob(job) {
  ensureQueueLoaded();

  const key = buildJobKey(job);
  const now = new Date().toISOString();

  // Supersede conflicting operations for the same entity.
  const [entity, op] = String(job.type).split(":");
  if (job.entityId) {
    const oppositeOp = op === "delete" ? "upsert" : "delete";
    const oppositeKey = `${entity}:${oppositeOp}:${job.entityId}`;
    queue = queue.filter((item) => item.key !== oppositeKey);
  }

  const existingIndex = queue.findIndex((item) => item.key === key);

  const entry = {
    key,
    type: job.type,
    entityId: job.entityId || null,
    payload: job.payload || {},
    attempts:
      existingIndex >= 0 ? queue[existingIndex].attempts : 0,
    lastError: job.lastError || null,
    createdAt:
      existingIndex >= 0 ? queue[existingIndex].createdAt : now,
    updatedAt: now,
  };

  if (existingIndex >= 0) {
    queue[existingIndex] = entry;
  } else {
    queue.push(entry);
  }

  await persistQueue();
  return entry;
}

async function removeSyncJob(key) {
  ensureQueueLoaded();
  const prevLen = queue.length;
  queue = queue.filter((item) => item.key !== key);
  if (queue.length !== prevLen) {
    await persistQueue();
  }
}

async function runJob(job) {
  const User = require("../models/User.cjs");
  const Task = require("../models/Task.cjs");
  const Project = require("../models/Project.cjs");
  const Resource = require("../models/Resource.cjs");
  const Note = require("../models/Note.cjs");
  const FriendRequest = require("../models/FriendRequest.cjs");
  const Chat = require("../models/Chat.cjs");
  const Community = require("../models/Community.cjs");

  const {
    syncUserToMySQL,
    deleteUserFromMySQL,
  } = require("./userSync.cjs");
  const {
    syncTaskToMySQL,
    markTaskDeletedInMySQL,
  } = require("./taskSync.cjs");
  const {
    syncProjectToMySQL,
    deleteProjectFromMySQL,
  } = require("./projectSync.cjs");
  const {
    syncResourceToMySQL,
    deleteResourceFromMySQL,
  } = require("./resourceSync.cjs");
  const {
    syncNoteToMySQL,
    deleteNoteFromMySQL,
  } = require("./noteSync.cjs");
  const {
    syncFriendRequestToMySQL,
    deleteFriendRequestFromMySQL,
    deleteFriendRequestByUsersFromMySQL,
  } = require("./friendRequestSync.cjs");
  const {
    syncChatToMySQL,
    deleteChatFromMySQL,
  } = require("./chatSync.cjs");
  const {
    syncMessageToMySQL,
    syncChatMessagesToMySQL,
    deleteMessageFromMySQL,
  } = require("./chatMessageSync.cjs");
  const {
    syncCommunityToMySQL,
    deleteCommunityFromMySQL,
  } = require("./communitySync.cjs");

  const { type, entityId, payload = {} } = job;

  switch (type) {
    case "user:upsert": {
      const user = await User.findById(entityId);
      if (user) {
        await syncUserToMySQL(user);
      }
      return;
    }

    case "user:delete": {
      await deleteUserFromMySQL(entityId);
      return;
    }

    case "task:upsert": {
      const task = await Task.findById(entityId);
      if (task) {
        await syncTaskToMySQL(task);
      } else {
        await markTaskDeletedInMySQL(entityId, payload.userId);
      }
      return;
    }

    case "task:delete": {
      await markTaskDeletedInMySQL(
        entityId,
        payload.userId,
        payload.taskSnapshot || null
      );
      return;
    }

    case "project:upsert": {
      const project = await Project.findById(entityId);
      if (project) {
        await syncProjectToMySQL(project);
      } else if (payload.userId) {
        await deleteProjectFromMySQL(entityId, payload.userId);
      }
      return;
    }

    case "project:delete": {
      await deleteProjectFromMySQL(entityId, payload.userId);
      return;
    }

    case "resource:upsert": {
      const resource = await Resource.findById(entityId);
      if (resource) {
        await syncResourceToMySQL(resource);
      } else if (payload.userId) {
        await deleteResourceFromMySQL(entityId, payload.userId);
      }
      return;
    }

    case "resource:delete": {
      await deleteResourceFromMySQL(entityId, payload.userId);
      return;
    }

    case "note:upsert": {
      const note = await Note.findById(entityId);
      if (note) {
        await syncNoteToMySQL(note);
      } else if (payload.userId) {
        await deleteNoteFromMySQL(entityId, payload.userId);
      }
      return;
    }

    case "note:delete": {
      await deleteNoteFromMySQL(entityId, payload.userId);
      return;
    }

    case "friend_request:upsert": {
      const reqDoc = await FriendRequest.findById(entityId);
      if (reqDoc) {
        await syncFriendRequestToMySQL(reqDoc);
      } else {
        await deleteFriendRequestFromMySQL(entityId);
      }
      return;
    }

    case "friend_request:delete": {
      await deleteFriendRequestFromMySQL(entityId);
      return;
    }

    case "friend_request:delete_pair": {
      await deleteFriendRequestByUsersFromMySQL(
        payload.userOne,
        payload.userTwo
      );
      return;
    }

    case "chat:upsert": {
      const chat = await Chat.findById(entityId);
      if (chat) {
        await syncChatToMySQL(chat);
      } else {
        await deleteChatFromMySQL(entityId);
      }
      return;
    }

    case "chat:delete": {
      await deleteChatFromMySQL(entityId);
      return;
    }

    case "chat_message:upsert": {
      const chat = await Chat.findById(payload.chatId);
      if (!chat) {
        await deleteMessageFromMySQL(entityId);
        return;
      }
      const message = chat.messages.id(entityId);
      if (message) {
        await syncChatToMySQL(chat);
        await syncMessageToMySQL(chat, message);
      } else {
        await deleteMessageFromMySQL(entityId);
      }
      return;
    }

    case "chat_messages:sync_chat": {
      const chat = await Chat.findById(entityId);
      if (chat) {
        await syncChatToMySQL(chat);
        await syncChatMessagesToMySQL(chat);
      }
      return;
    }

    case "chat_message:delete": {
      await deleteMessageFromMySQL(entityId);
      return;
    }

    case "community:upsert": {
      const community = await Community.findById(entityId);
      if (community) {
        await syncCommunityToMySQL(community);
      } else {
        await deleteCommunityFromMySQL(entityId);
      }
      return;
    }

    case "community:delete": {
      await deleteCommunityFromMySQL(entityId);
      return;
    }

    default:
      console.warn(`Unknown MySQL sync job type: ${type}`);
  }
}

async function processSyncQueue() {
  ensureQueueLoaded();

  if (processing || queue.length === 0) {
    return { processed: 0, remaining: queue.length };
  }

  processing = true;
  let processed = 0;

  try {
    const ordered = [...queue].sort(
      (a, b) =>
        (JOB_PRIORITY[a.type] || 99) - (JOB_PRIORITY[b.type] || 99)
    );

    for (const job of ordered) {
      try {
        await runJob(job);
        await removeSyncJob(job.key);
        processed++;
      } catch (error) {
        const idx = queue.findIndex((item) => item.key === job.key);
        if (idx >= 0) {
          queue[idx].attempts += 1;
          queue[idx].lastError = error.message;
          queue[idx].updatedAt = new Date().toISOString();
          await persistQueue();
        }
        console.error(
          `MySQL sync retry failed [${job.type} ${job.entityId || ""}]:`,
          error.message
        );
      }
    }

    return { processed, remaining: queue.length };
  } finally {
    processing = false;
  }
}

function startSyncRetryWorker(intervalMs = 15000) {
  ensureQueueLoaded();

  if (workerTimer) return;

  workerTimer = setInterval(() => {
    processSyncQueue().catch((error) => {
      console.error("MySQL sync worker error:", error.message);
    });
  }, intervalMs);

  workerTimer.unref();
}

function stopSyncRetryWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}

function getPendingSyncCount() {
  ensureQueueLoaded();
  return queue.length;
}

async function executeWithSyncQueue({ label, fn, queueJob }) {
  try {
    await fn();
    if (queueJob) {
      await removeSyncJob(buildJobKey(queueJob));
    }
    return { synced: true };
  } catch (error) {
    console.error(
      `[MySQL Sync Error] ${label}:`,
      error.code ? `${error.code} - ${error.message}` : error.message
    );

    if (queueJob) {
      await enqueueSyncJob({
        ...queueJob,
        lastError: error.message,
      });
    }

    return { synced: false, error };
  }
}

module.exports = {
  enqueueSyncJob,
  removeSyncJob,
  processSyncQueue,
  startSyncRetryWorker,
  stopSyncRetryWorker,
  getPendingSyncCount,
  executeWithSyncQueue,
};
