const { pool } = require("../config/mysql.cjs");

async function getExistingColumns(tableName) {
  const [rows] = await pool.query(
    `
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
    `,
    [tableName]
  );

  return new Set(rows.map((row) => row.COLUMN_NAME));
}

async function getExistingForeignKeys(tableName) {
  const [rows] = await pool.query(
    `
      SELECT CONSTRAINT_NAME
      FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    `,
    [tableName]
  );

  return new Set(rows.map((row) => row.CONSTRAINT_NAME));
}

async function ensureColumn(tableName, columnName, definition) {
  const columns = await getExistingColumns(tableName);

  if (!columns.has(columnName)) {
    await pool.query(
      `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`
    );
    console.log(`MySQL schema updated: added ${tableName}.${columnName}`);
  }
}

async function ensureMySQLSchema() {
  // Ensure core tables exist if running on a fresh database.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      mongo_user_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      username varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
      email varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      profile_picture mediumtext COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      bio varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT '',
      total_xp int DEFAULT 0,
      level int DEFAULT 1,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_user_id),
      UNIQUE KEY email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id bigint NOT NULL AUTO_INCREMENT,
      mongo_task_id varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_id varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      title varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      description varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT '',
      due_date datetime(3) NOT NULL,
      completed tinyint(1) NOT NULL DEFAULT 0,
      created_at datetime(3) NOT NULL,
      updated_at datetime(3) NOT NULL,
      is_deleted tinyint(1) NOT NULL DEFAULT 0,
      deleted_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY mongo_task_id (mongo_task_id),
      KEY idx_tasks_user_id (user_id),
      KEY idx_tasks_due_date (due_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS projects (
      mongo_project_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      title varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      description varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      category varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'Other',
      technologies json DEFAULT NULL,
      start_date datetime(3) DEFAULT NULL,
      deadline datetime(3) DEFAULT NULL,
      status enum('Planning','In Progress','Completed') COLLATE utf8mb4_unicode_ci DEFAULT 'Planning',
      progress int DEFAULT 0,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_project_id),
      KEY idx_projects_user (user_id),
      KEY idx_projects_status (status),
      CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS resources (
      mongo_resource_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      uploader_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      title varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
      description varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      subject varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
      category enum('Notes','Assignments','Presentations','Question Papers','Books','Other') COLLATE utf8mb4_unicode_ci NOT NULL,
      file_name varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
      original_file_name varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
      file_type varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      file_size bigint DEFAULT NULL,
      file_path varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
      downloads int DEFAULT 0,
      downloaded_by json DEFAULT NULL,
      rewarded_for_first_five_downloads tinyint(1) NOT NULL DEFAULT 0,
      recently_viewed_by json DEFAULT NULL,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_resource_id),
      KEY idx_resources_uploader (uploader_id),
      KEY idx_resources_category (category),
      KEY idx_resources_subject (subject),
      CONSTRAINT fk_resources_user FOREIGN KEY (uploader_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      mongo_note_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      title varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      content mediumtext COLLATE utf8mb4_unicode_ci,
      html_content mediumtext COLLATE utf8mb4_unicode_ci,
      subject varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'General',
      folder varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'General',
      paper_style enum('lined','grid','dotted','plain') COLLATE utf8mb4_unicode_ci DEFAULT 'lined',
      page_color varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT '#ffffff',
      font_family varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'Inter',
      font_size varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT '16px',
      text_color varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT '#1e293b',
      show_margin_line tinyint(1) DEFAULT 1,
      is_quick_note tinyint(1) DEFAULT 0,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_note_id),
      KEY idx_notes_user (user_id),
      KEY idx_notes_folder (folder),
      CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS friend_requests (
      mongo_request_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      sender_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      recipient_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_one char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_two char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      status enum('pending','accepted','rejected') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_request_id),
      UNIQUE KEY unique_friendship (user_one,user_two),
      KEY idx_friend_sender (sender_id),
      KEY idx_friend_recipient (recipient_id),
      KEY idx_friend_status (status),
      CONSTRAINT fk_friend_recipient FOREIGN KEY (recipient_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE,
      CONSTRAINT fk_friend_sender FOREIGN KEY (sender_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chats (
      mongo_chat_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_one_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      user_two_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      stopped_by json DEFAULT NULL,
      last_message text COLLATE utf8mb4_unicode_ci,
      last_message_sender char(24) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      last_message_at datetime(3) DEFAULT NULL,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_chat_id),
      UNIQUE KEY unique_chat_users (user_one_id,user_two_id),
      KEY idx_chat_user_one (user_one_id),
      KEY idx_chat_user_two (user_two_id),
      KEY idx_chat_last_message (last_message_at),
      KEY fk_chat_last_sender (last_message_sender),
      CONSTRAINT fk_chat_last_sender FOREIGN KEY (last_message_sender) REFERENCES users (mongo_user_id) ON DELETE SET NULL,
      CONSTRAINT fk_chat_user_one FOREIGN KEY (user_one_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE,
      CONSTRAINT fk_chat_user_two FOREIGN KEY (user_two_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      mongo_message_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      mongo_chat_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      sender_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      receiver_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      content text COLLATE utf8mb4_unicode_ci,
      attachment_name varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      attachment_stored_name varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      attachment_path varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      attachment_type varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      attachment_size bigint DEFAULT 0,
      read_by json DEFAULT NULL,
      deleted_for json DEFAULT NULL,
      is_deleted_for_everyone tinyint(1) DEFAULT 0,
      deleted_at datetime(3) DEFAULT NULL,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_message_id),
      KEY idx_chat_id (mongo_chat_id),
      KEY idx_chat_sender (sender_id),
      KEY idx_chat_receiver (receiver_id),
      KEY idx_chat_created (created_at),
      CONSTRAINT fk_chat_receiver FOREIGN KEY (receiver_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE,
      CONSTRAINT fk_chat_sender FOREIGN KEY (sender_id) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS communities (
      mongo_community_id char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      created_by char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
      name varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
      description varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      category varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
      admins json DEFAULT NULL,
      members json DEFAULT NULL,
      member_count int DEFAULT 0,
      post_count int DEFAULT 0,
      created_at datetime(3) DEFAULT NULL,
      updated_at datetime(3) DEFAULT NULL,
      PRIMARY KEY (mongo_community_id),
      KEY idx_communities_category (category),
      KEY idx_communities_creator (created_by),
      CONSTRAINT fk_communities_creator FOREIGN KEY (created_by) REFERENCES users (mongo_user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Apply additive column migrations on existing databases.
  await ensureColumn(
    "users",
    "profile_picture",
    "mediumtext COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER email"
  );

  await ensureColumn(
    "tasks",
    "description",
    "varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT '' AFTER title"
  );

  await ensureColumn(
    "communities",
    "admins",
    "json DEFAULT NULL AFTER category"
  );

  await ensureColumn(
    "communities",
    "members",
    "json DEFAULT NULL AFTER admins"
  );

  // Add foreign key from chat_messages.mongo_chat_id -> chats.mongo_chat_id if absent.
  const chatMsgFKs = await getExistingForeignKeys("chat_messages");
  if (!chatMsgFKs.has("fk_chat_messages_chat")) {
    // Clean any orphan messages before adding foreign key.
    await pool.query(`
      DELETE m FROM chat_messages m
      LEFT JOIN chats c ON m.mongo_chat_id = c.mongo_chat_id
      WHERE c.mongo_chat_id IS NULL
    `);
    try {
      await pool.query(`
        ALTER TABLE chat_messages
        ADD CONSTRAINT fk_chat_messages_chat
        FOREIGN KEY (mongo_chat_id) REFERENCES chats (mongo_chat_id) ON DELETE CASCADE
      `);
      console.log("MySQL schema updated: added fk_chat_messages_chat");
    } catch (error) {
      console.warn(
        "Skipped adding fk_chat_messages_chat:",
        error.message
      );
    }
  }
}

module.exports = {
  ensureMySQLSchema,
};
