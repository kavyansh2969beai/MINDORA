const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// CONVERT MONGODB TASK TO MYSQL FORMAT
// ==========================================

function getTaskValues(task) {
  const now = new Date();
  return [
    extractId(task._id),
    extractId(task.user),
    task.title,
    typeof task.description === "string" ? task.description : "",
    toMySQLDate(task.dueDate, now),
    Boolean(task.completed),
    toMySQLDate(task.createdAt, now),
    toMySQLDate(task.updatedAt, now),
  ];
}

// ==========================================
// INSERT OR UPDATE MYSQL TASK
// ==========================================

async function syncTaskToMySQL(task) {
  if (!task) return false;

  const taskId = extractId(task._id);
  const userId = extractId(task.user);

  if (!taskId || !userId) {
    throw new Error("Task ID or user ID is missing.");
  }

  const sql = `
    INSERT INTO tasks (
      mongo_task_id,
      user_id,
      title,
      description,
      due_date,
      completed,
      created_at,
      updated_at,
      is_deleted,
      deleted_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, NULL)

    ON DUPLICATE KEY UPDATE
      user_id = VALUES(user_id),
      title = VALUES(title),
      description = VALUES(description),
      due_date = VALUES(due_date),
      completed = VALUES(completed),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at),
      is_deleted = FALSE,
      deleted_at = NULL
  `;

  await pool.execute(sql, getTaskValues(task));

  return true;
}

// ==========================================
// MARK MYSQL TASK AS DELETED
// ==========================================

async function markTaskDeletedInMySQL(taskId, userId = null, taskSnapshot = null) {
  const cleanTaskId = extractId(taskId);
  const cleanUserId = extractId(userId);

  if (!cleanTaskId) return false;

  const whereClause = cleanUserId
    ? "WHERE mongo_task_id = ? AND user_id = ?"
    : "WHERE mongo_task_id = ?";
  const params = cleanUserId ? [cleanTaskId, cleanUserId] : [cleanTaskId];

  const [result] = await pool.execute(
    `
      UPDATE tasks
      SET
        is_deleted = TRUE,
        deleted_at = COALESCE(deleted_at, CURRENT_TIMESTAMP(3)),
        updated_at = CURRENT_TIMESTAMP(3)
      ${whereClause}
    `,
    params
  );

  if (result.affectedRows === 0 && taskSnapshot) {
    const now = new Date();
    await pool.execute(
      `
        INSERT INTO tasks (
          mongo_task_id,
          user_id,
          title,
          description,
          due_date,
          completed,
          created_at,
          updated_at,
          is_deleted,
          deleted_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP(3))
        ON DUPLICATE KEY UPDATE
          is_deleted = TRUE,
          deleted_at = COALESCE(deleted_at, CURRENT_TIMESTAMP(3)),
          updated_at = CURRENT_TIMESTAMP(3)
      `,
      [
        cleanTaskId,
        extractId(taskSnapshot.user) || cleanUserId,
        taskSnapshot.title || "",
        typeof taskSnapshot.description === "string"
          ? taskSnapshot.description
          : "",
        toMySQLDate(taskSnapshot.dueDate, now),
        Boolean(taskSnapshot.completed),
        toMySQLDate(taskSnapshot.createdAt, now),
        now,
      ]
    );
  }

  return true;
}

// ==========================================
// INITIAL / RECOVERY SYNCHRONIZATION
// ==========================================

async function syncAllTasksToMySQL() {
  const Task = require("../models/Task.cjs");

  console.log("Starting MongoDB → MySQL task synchronization...");

  const cursor = Task.find({}).cursor();

  let syncedCount = 0;
  const activeTaskIds = [];

  try {
    for await (const task of cursor) {
      await syncTaskToMySQL(task);
      activeTaskIds.push(task._id.toString());
      syncedCount++;
    }

    // Mark tasks that no longer exist in MongoDB as soft-deleted in MySQL.
    if (activeTaskIds.length > 0) {
      const placeholders = activeTaskIds.map(() => "?").join(", ");
      await pool.query(
        `
          UPDATE tasks
          SET
            is_deleted = TRUE,
            deleted_at = COALESCE(deleted_at, CURRENT_TIMESTAMP(3))
          WHERE is_deleted = FALSE
            AND mongo_task_id NOT IN (${placeholders})
        `,
        activeTaskIds
      );
    } else {
      await pool.query(`
        UPDATE tasks
        SET
          is_deleted = TRUE,
          deleted_at = COALESCE(deleted_at, CURRENT_TIMESTAMP(3))
        WHERE is_deleted = FALSE
      `);
    }

    console.log(
      `Task synchronization completed. ${syncedCount} tasks synchronized.`
    );

    return syncedCount;
  } catch (error) {
    console.error("Task synchronization failed:", error.message);

    throw error;
  } finally {
    await cursor.close();
  }
}

module.exports = {
  syncTaskToMySQL,
  markTaskDeletedInMySQL,
  syncAllTasksToMySQL,
};
