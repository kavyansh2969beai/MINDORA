const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,

  // TiDB Cloud requires secure TLS connections.
  ssl: process.env.MYSQL_ENABLE_SSL === "true"
    ? { rejectUnauthorized: true }
    : undefined,
});

async function testMySQLConnection() {
  let connection;

  try {
    connection = await pool.getConnection();

    const [rows] = await connection.query(
      "SELECT DATABASE() AS databaseName, CURRENT_USER() AS mysqlUser, VERSION() AS serverVersion"
    );

    console.log("MySQL connected successfully!", rows[0]);

    return true;
  } catch (error) {
    console.error("MySQL connection failed:", error.message);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

module.exports = {
  pool,
  testMySQLConnection,
};