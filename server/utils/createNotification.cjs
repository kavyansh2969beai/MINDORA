const Notification = require("../models/Notification.cjs");

const createNotification = async ({
  io,
  user,
  category,
  event,
  title,
  message = "",
  relatedId = null,
  target = "",
  actor = null,
  dedupeKey = null,
  metadata = {},
}) => {
  try {
    const notificationData = {
      user,
      category,
      event,
      title,
      message,
      relatedId,
      target,
      actor,
      metadata,
    };

    let notification;
    let isNewNotification = true;

    // ========================================
    // PREVENT DUPLICATE NOTIFICATIONS
    // ========================================

    if (dedupeKey) {
      const result = await Notification.updateOne(
        {
          user,
          dedupeKey,
        },
        {
          $setOnInsert: {
            ...notificationData,
            dedupeKey,
            isRead: false,
            readAt: null,
          },
        },
        {
          upsert: true,
        }
      );

      isNewNotification = result.upsertedCount > 0;

      notification = await Notification.findOne({
        user,
        dedupeKey,
      });
    } else {
      notification = await Notification.create(
        notificationData
      );
    }

    if (!notification) {
      throw new Error("Notification could not be retrieved.");
    }

    // Populate actor information.
    const populatedNotification = await Notification.findById(
      notification._id
    )
      .populate("actor", "username profilePicture")
      .lean();

    // ========================================
    // REAL-TIME DELIVERY
    // ========================================

    // Emit only when a new notification was created.
    if (io && isNewNotification) {
      io.to(`user:${user}`).emit(
        "new_notification",
        populatedNotification
      );
    }

    return populatedNotification;
  } catch (error) {
    console.error(
      "Create notification error:",
      error.message
    );

    return null;
  }
};

module.exports = createNotification;