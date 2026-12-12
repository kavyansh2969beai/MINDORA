const Activity = require("../models/Activity.cjs");

const createActivity = async ({
  io,
  user,
  type,
  action,
  title,
  description = "",
  relatedId = null,
  target = "",
  actor = null,
}) => {
  try {
    const activity = await Activity.create({
      user,
      type,
      action,
      title,
      description,
      relatedId,
      target,
      actor,
    });

    const populatedActivity = await Activity.findById(activity._id)
      .populate("actor", "username profilePicture")
      .lean();

    // Send the activity instantly to the recipient's connected devices.
    if (io) {
      io.to(`user:${user}`).emit("new_activity", populatedActivity);
    }

    return populatedActivity;
  } catch (error) {
    console.error("Create activity error:", error.message);
    return null;
  }
};

module.exports = createActivity;