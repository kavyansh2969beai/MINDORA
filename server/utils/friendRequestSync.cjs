const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

function getFriendRequestValues(request) {
  const now = new Date();
  return [
    extractId(request._id),
    extractId(request.sender),
    extractId(request.recipient),
    extractId(request.userOne),
    extractId(request.userTwo),
    request.status,
    toMySQLDate(request.createdAt, now),
    toMySQLDate(request.updatedAt, now),
  ];
}

// =====================================
// SYNC ONE FRIEND REQUEST
// =====================================

async function syncFriendRequestToMySQL(request) {
  if (!request) return false;

  const requestId = extractId(request._id);
  const senderId = extractId(request.sender);
  const recipientId = extractId(request.recipient);
  const userOne = extractId(request.userOne);
  const userTwo = extractId(request.userTwo);

  if (!requestId || !senderId || !recipientId || !userOne || !userTwo) {
    throw new Error("Missing required friend request IDs.");
  }

  const sql = `
    INSERT INTO friend_requests (
      mongo_request_id,
      sender_id,
      recipient_id,
      user_one,
      user_two,
      status,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      mongo_request_id = VALUES(mongo_request_id),
      sender_id = VALUES(sender_id),
      recipient_id = VALUES(recipient_id),
      user_one = VALUES(user_one),
      user_two = VALUES(user_two),
      status = VALUES(status),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at)
  `;

  await pool.execute(sql, getFriendRequestValues(request));

  return true;
}

// =====================================
// DELETE FRIEND REQUEST
// =====================================

async function deleteFriendRequestFromMySQL(requestId) {
  const cleanId = extractId(requestId);
  if (!cleanId) return false;

  await pool.execute(
    "DELETE FROM friend_requests WHERE mongo_request_id = ?",
    [cleanId]
  );

  return true;
}

async function deleteFriendRequestByUsersFromMySQL(userOne, userTwo) {
  const cleanOne = extractId(userOne);
  const cleanTwo = extractId(userTwo);
  if (!cleanOne || !cleanTwo) return false;

  const [sortedOne, sortedTwo] = [cleanOne, cleanTwo].sort();

  await pool.execute(
    "DELETE FROM friend_requests WHERE user_one = ? AND user_two = ?",
    [sortedOne, sortedTwo]
  );

  return true;
}

// =====================================
// SYNC ALL FRIEND REQUESTS
// =====================================

async function syncAllFriendRequestsToMySQL() {
  const FriendRequest = require("../models/FriendRequest.cjs");

  console.log(
    "Starting MongoDB → MySQL friend request synchronization..."
  );

  const requests = await FriendRequest.find({}).lean();
  const activeIds = requests.map((reqDoc) => reqDoc._id.toString());

  // Reconcile deleted relationships first to avoid unique_friendship collisions.
  if (activeIds.length > 0) {
    const placeholders = activeIds.map(() => "?").join(", ");
    await pool.query(
      `DELETE FROM friend_requests WHERE mongo_request_id NOT IN (${placeholders})`,
      activeIds
    );
  } else {
    await pool.query("DELETE FROM friend_requests");
  }

  let syncedCount = 0;

  try {
    for (const request of requests) {
      await syncFriendRequestToMySQL(request);
      syncedCount++;
    }

    console.log(
      `Friend request synchronization completed. ${syncedCount} records synchronized.`
    );

    return syncedCount;
  } catch (error) {
    console.error(
      "Friend request synchronization failed:",
      error.message
    );

    throw error;
  }
}

module.exports = {
  syncFriendRequestToMySQL,
  deleteFriendRequestFromMySQL,
  deleteFriendRequestByUsersFromMySQL,
  syncAllFriendRequestsToMySQL,
};
