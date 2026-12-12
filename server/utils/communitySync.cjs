const { pool } = require("../config/mysql.cjs");
const Community = require("../models/Community.cjs");
const { extractId, toMySQLDate } = require("./syncHelpers.cjs");

// ==========================================
// SYNC ONE COMMUNITY TO MYSQL
// ==========================================

const syncCommunityToMySQL = async (community) => {
  if (!community) return;

  const communityId = extractId(community._id);
  const creatorId = extractId(community.createdBy);

  if (!communityId || !creatorId) {
    throw new Error("Community ID or creator ID is missing.");
  }

  const admins = (community.admins || [])
    .map((id) => extractId(id))
    .filter(Boolean);
  const members = (community.members || [])
    .map((id) => extractId(id))
    .filter(Boolean);

  const memberCount = members.length;
  const postCount = community.posts?.length || 0;

  const query = `
    INSERT INTO communities (
      mongo_community_id,
      created_by,
      name,
      description,
      category,
      admins,
      members,
      member_count,
      post_count,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      created_by = VALUES(created_by),
      name = VALUES(name),
      description = VALUES(description),
      category = VALUES(category),
      admins = VALUES(admins),
      members = VALUES(members),
      member_count = VALUES(member_count),
      post_count = VALUES(post_count),
      created_at = VALUES(created_at),
      updated_at = VALUES(updated_at)
  `;

  const now = new Date();
  const values = [
    communityId,
    creatorId,
    community.name,
    community.description || null,
    community.category,
    JSON.stringify(admins),
    JSON.stringify(members),
    memberCount,
    postCount,
    toMySQLDate(community.createdAt, now),
    toMySQLDate(community.updatedAt, now),
  ];

  await pool.execute(query, values);
};

// ==========================================
// DELETE COMMUNITY FROM MYSQL
// ==========================================

const deleteCommunityFromMySQL = async (communityId) => {
  const cleanId = extractId(communityId);
  if (!cleanId) return;

  await pool.execute(
    `DELETE FROM communities WHERE mongo_community_id = ?`,
    [cleanId]
  );
};

// ==========================================
// SYNC ALL COMMUNITIES TO MYSQL
// ==========================================

const syncAllCommunitiesToMySQL = async () => {
  console.log("Starting MongoDB → MySQL community synchronization...");

  const communities = await Community.find({}).lean();
  const activeIds = communities.map((community) => community._id.toString());

  if (activeIds.length > 0) {
    const placeholders = activeIds.map(() => "?").join(", ");
    await pool.query(
      `DELETE FROM communities WHERE mongo_community_id NOT IN (${placeholders})`,
      activeIds
    );
  } else {
    await pool.query("DELETE FROM communities");
  }

  let successful = 0;
  let failed = 0;

  for (const community of communities) {
    try {
      await syncCommunityToMySQL(community);
      successful++;
    } catch (error) {
      failed++;

      console.error(
        `Community sync failed (${community._id}):`,
        error.message
      );
    }
  }

  console.log(
    `Community synchronization completed. ${successful} successful, ${failed} failed.`
  );

  return { successful, failed };
};

// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
  syncCommunityToMySQL,
  deleteCommunityFromMySQL,
  syncAllCommunitiesToMySQL,
};
