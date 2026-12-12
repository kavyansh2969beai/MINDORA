const { pool } = require("../config/mysql.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// PREPARE RESOURCE VALUES
// ==========================================

function getResourceValues(resource) {
  const now = new Date();
  return [
    extractId(resource._id),
    extractId(resource.uploader),

    resource.title,
    resource.description || "",
    resource.subject,

    resource.category,

    resource.fileName,
    resource.originalFileName,
    resource.fileType || "",
    resource.fileSize || 0,
    resource.filePath,

    resource.downloads || 0,

    JSON.stringify(
      (resource.downloadedBy || [])
        .map((id) => extractId(id))
        .filter(Boolean)
    ),

    Boolean(resource.rewardedForFirstFiveDownloads),

    JSON.stringify(
      (resource.recentlyViewedBy || [])
        .map((visit) => ({
          user: extractId(visit.user),
          viewedAt: visit.viewedAt || now,
        }))
        .filter((visit) => Boolean(visit.user))
    ),

    toMySQLDate(resource.createdAt, now),
    toMySQLDate(resource.updatedAt, now),
  ];
}

// ==========================================
// CREATE / UPDATE RESOURCE IN MYSQL
// ==========================================

async function syncResourceToMySQL(resource) {
  if (!resource) return false;

  const resourceId = extractId(resource._id);
  const uploaderId = extractId(resource.uploader);

  if (!resourceId || !uploaderId) {
    throw new Error("Resource ID or uploader ID is missing.");
  }

  const sql = `
    INSERT INTO resources (
      mongo_resource_id,
      uploader_id,
      title,
      description,
      subject,
      category,
      file_name,
      original_file_name,
      file_type,
      file_size,
      file_path,
      downloads,
      downloaded_by,
      rewarded_for_first_five_downloads,
      recently_viewed_by,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      uploader_id = VALUES(uploader_id),
      title = VALUES(title),
      description = VALUES(description),
      subject = VALUES(subject),
      category = VALUES(category),
      file_name = VALUES(file_name),
      original_file_name = VALUES(original_file_name),
      file_type = VALUES(file_type),
      file_size = VALUES(file_size),
      file_path = VALUES(file_path),
      downloads = VALUES(downloads),
      downloaded_by = VALUES(downloaded_by),
      rewarded_for_first_five_downloads =
        VALUES(rewarded_for_first_five_downloads),
      recently_viewed_by = VALUES(recently_viewed_by),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at)
  `;

  await pool.execute(sql, getResourceValues(resource));

  return true;
}

// ==========================================
// DELETE RESOURCE FROM MYSQL
// ==========================================

async function deleteResourceFromMySQL(resourceId, userId = null) {
  const cleanResourceId = extractId(resourceId);
  const cleanUserId = extractId(userId);

  if (!cleanResourceId) return false;

  if (cleanUserId) {
    await pool.execute(
      `
        DELETE FROM resources
        WHERE mongo_resource_id = ?
        AND uploader_id = ?
      `,
      [cleanResourceId, cleanUserId]
    );
  } else {
    await pool.execute(
      `
        DELETE FROM resources
        WHERE mongo_resource_id = ?
      `,
      [cleanResourceId]
    );
  }

  return true;
}

// ==========================================
// INITIAL RESOURCE SYNCHRONIZATION
// ==========================================

async function syncAllResourcesToMySQL() {
  const Resource = require("../models/Resource.cjs");

  console.log("Starting MongoDB → MySQL resource synchronization...");

  const cursor = Resource.find({}).cursor();

  let syncedCount = 0;
  const activeResourceIds = [];

  try {
    for await (const resource of cursor) {
      await syncResourceToMySQL(resource);
      activeResourceIds.push(resource._id.toString());
      syncedCount++;
    }

    if (activeResourceIds.length > 0) {
      const placeholders = activeResourceIds.map(() => "?").join(", ");
      await pool.query(
        `DELETE FROM resources WHERE mongo_resource_id NOT IN (${placeholders})`,
        activeResourceIds
      );
    } else {
      await pool.query("DELETE FROM resources");
    }

    console.log(
      `Resource synchronization completed. ${syncedCount} resources synchronized.`
    );

    return syncedCount;
  } catch (error) {
    console.error("Resource synchronization failed:", error.message);

    throw error;
  } finally {
    await cursor.close();
  }
}

module.exports = {
  syncResourceToMySQL,
  deleteResourceFromMySQL,
  syncAllResourcesToMySQL,
};
