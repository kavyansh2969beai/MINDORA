const { pool } = require("../config/mysql.cjs");
const User = require("../models/User.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// SYNCHRONIZE ONE USER TO MYSQL
// ==========================================

async function syncUserToMySQL(user) {
  if (!user) return false;

  const userId = extractId(user._id);
  if (!userId) {
    throw new Error("User ID is missing.");
  }

  const now = new Date();
  const sql = `
    INSERT INTO users (
      mongo_user_id,
      username,
      email,
      profile_picture,
      bio,
      total_xp,
      level,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      username = VALUES(username),
      email = VALUES(email),
      profile_picture = VALUES(profile_picture),
      bio = VALUES(bio),
      total_xp = VALUES(total_xp),
      level = VALUES(level),
      updated_at = VALUES(updated_at)
  `;

  await pool.execute(sql, [
    userId,
    user.username,
    user.email,
    user.profilePicture || "",
    user.bio || "",
    user.totalXP || 0,
    user.level || 1,
    toMySQLDate(user.createdAt, now),
    toMySQLDate(user.updatedAt, now),
  ]);

  return true;
}

// ==========================================
// DELETE ONE USER FROM MYSQL
// ==========================================

async function deleteUserFromMySQL(userId) {
  const cleanUserId = extractId(userId);
  if (!cleanUserId) return false;

  // tasks does not have an ON DELETE CASCADE FK on users in legacy schemas.
  await pool.execute("DELETE FROM tasks WHERE user_id = ?", [cleanUserId]);
  await pool.execute("DELETE FROM users WHERE mongo_user_id = ?", [
    cleanUserId,
  ]);

  return true;
}

// ==========================================
// SYNCHRONIZE ALL EXISTING USERS
// ==========================================

async function syncAllUsersToMySQL() {
  console.log("Starting MongoDB → MySQL user synchronization...");

  const users = await User.find({})
    .select(
      "username email profilePicture bio totalXP level createdAt updatedAt"
    )
    .lean();

  const activeUserIds = users.map((user) => user._id.toString());

  // Reconcile users deleted in MongoDB before upserting (avoids email UNIQUE collisions).
  if (activeUserIds.length > 0) {
    const placeholders = activeUserIds.map(() => "?").join(", ");
    await pool.query(
      `DELETE FROM tasks WHERE user_id NOT IN (${placeholders})`,
      activeUserIds
    );
    await pool.query(
      `DELETE FROM users WHERE mongo_user_id NOT IN (${placeholders})`,
      activeUserIds
    );
  } else {
    await pool.query("DELETE FROM tasks");
    await pool.query("DELETE FROM users");
  }

  let syncedCount = 0;
  let failedCount = 0;

  for (const user of users) {
    try {
      await syncUserToMySQL(user);
      syncedCount++;
    } catch (error) {
      failedCount++;
      console.error(
        `User MySQL sync failed (${user._id}):`,
        error.message
      );
    }
  }

  console.log(
    `User synchronization completed. ${syncedCount} successful, ${failedCount} failed.`
  );

  return syncedCount;
}

module.exports = {
  syncUserToMySQL,
  deleteUserFromMySQL,
  syncAllUsersToMySQL,
};
