const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// CONVERT MONGODB PROJECT TO MYSQL FORMAT
// ==========================================

function getProjectValues(project) {
  const now = new Date();
  return [
    extractId(project._id),
    extractId(project.user),
    project.title,
    project.description || "",
    project.category || "Other",
    JSON.stringify(project.technologies || []),
    toMySQLDate(project.startDate, null),
    toMySQLDate(project.deadline, null),
    project.status || "Planning",
    project.progress || 0,
    toMySQLDate(project.createdAt, now),
    toMySQLDate(project.updatedAt, now),
  ];
}

// ==========================================
// INSERT OR UPDATE MYSQL PROJECT
// ==========================================

async function syncProjectToMySQL(project) {
  if (!project) return false;

  const projectId = extractId(project._id);
  const userId = extractId(project.user);

  if (!projectId || !userId) {
    throw new Error("Project ID or user ID is missing.");
  }

  const sql = `
    INSERT INTO projects (
      mongo_project_id,
      user_id,
      title,
      description,
      category,
      technologies,
      start_date,
      deadline,
      status,
      progress,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      user_id = VALUES(user_id),
      title = VALUES(title),
      description = VALUES(description),
      category = VALUES(category),
      technologies = VALUES(technologies),
      start_date = VALUES(start_date),
      deadline = VALUES(deadline),
      status = VALUES(status),
      progress = VALUES(progress),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at)
  `;

  await pool.execute(sql, getProjectValues(project));

  return true;
}

// ==========================================
// DELETE MYSQL PROJECT
// ==========================================

async function deleteProjectFromMySQL(projectId, userId = null) {
  const cleanProjectId = extractId(projectId);
  const cleanUserId = extractId(userId);

  if (!cleanProjectId) return false;

  if (cleanUserId) {
    await pool.execute(
      `
        DELETE FROM projects
        WHERE mongo_project_id = ?
        AND user_id = ?
      `,
      [cleanProjectId, cleanUserId]
    );
  } else {
    await pool.execute(
      `
        DELETE FROM projects
        WHERE mongo_project_id = ?
      `,
      [cleanProjectId]
    );
  }

  return true;
}

// ==========================================
// INITIAL / RECOVERY SYNCHRONIZATION
// ==========================================

async function syncAllProjectsToMySQL() {
  const Project = require("../models/Project.cjs");

  console.log("Starting MongoDB → MySQL project synchronization...");

  const cursor = Project.find({}).cursor();

  let syncedCount = 0;
  const activeProjectIds = [];

  try {
    for await (const project of cursor) {
      await syncProjectToMySQL(project);
      activeProjectIds.push(project._id.toString());
      syncedCount++;
    }

    if (activeProjectIds.length > 0) {
      const placeholders = activeProjectIds.map(() => "?").join(", ");
      await pool.query(
        `DELETE FROM projects WHERE mongo_project_id NOT IN (${placeholders})`,
        activeProjectIds
      );
    } else {
      await pool.query("DELETE FROM projects");
    }

    console.log(
      `Project synchronization completed. ${syncedCount} projects synchronized.`
    );

    return syncedCount;
  } catch (error) {
    console.error("Project synchronization failed:", error.message);

    throw error;
  } finally {
    await cursor.close();
  }
}

module.exports = {
  syncProjectToMySQL,
  deleteProjectFromMySQL,
  syncAllProjectsToMySQL,
};
