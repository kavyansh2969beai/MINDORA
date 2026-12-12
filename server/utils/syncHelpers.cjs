function extractId(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === "object" && value._id !== undefined) {
    return value._id ? value._id.toString() : null;
  }

  const str = value.toString();
  return str === "[object Object]" ? null : str;
}

function toMySQLDate(value, fallback = null) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return date;
}

module.exports = {
  extractId,
  toMySQLDate,
};
