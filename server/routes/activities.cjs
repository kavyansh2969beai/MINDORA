const express = require("express");
const mongoose = require("mongoose");

const Activity = require("../models/Activity.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

const router = express.Router();

router.use(authMiddleware);

// ==========================================
// GET ACTIVITIES
// GET /api/activities
// ==========================================

router.get("/", async (req, res) => {
  try {
    const requestedLimit = Number.parseInt(req.query.limit, 10);

    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 50)
      : 6;

    const activities = await Activity.find({
      user: req.userId,
    })
      .populate("actor", "username profilePicture")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const unreadCount = await Activity.countDocuments({
      user: req.userId,
      isRead: false,
    });

    res.status(200).json({
      activities,
      unreadCount,
    });
  } catch (error) {
    console.error("Fetch activities error:", error.message);

    res.status(500).json({
      message: "Failed to fetch activities.",
    });
  }
});

// ==========================================
// MARK ONE ACTIVITY AS READ
// PATCH /api/activities/:id/read
// ==========================================

router.patch("/:id/read", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid activity ID.",
      });
    }

    const activity = await Activity.findOneAndUpdate(
      {
        _id: id,
        user: req.userId,
      },
      {
        isRead: true,
      },
      {
        new: true,
      }
    );

    if (!activity) {
      return res.status(404).json({
        message: "Activity not found.",
      });
    }

    res.status(200).json({
      message: "Activity marked as read.",
      activity,
    });
  } catch (error) {
    console.error("Mark activity as read:", error.message);

    res.status(500).json({
      message: "Failed to update activity.",
    });
  }
});

// ==========================================
// MARK ALL ACTIVITIES AS READ
// PATCH /api/activities/read-all
// ==========================================

router.patch("/read-all", async (req, res) => {
  try {
    const result = await Activity.updateMany(
      {
        user: req.userId,
        isRead: false,
      },
      {
        isRead: true,
      }
    );

    res.status(200).json({
      message: "All activities marked as read.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all activities as read:", error.message);

    res.status(500).json({
      message: "Failed to update activities.",
    });
  }
});

module.exports = router;