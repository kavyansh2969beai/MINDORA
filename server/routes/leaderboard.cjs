const express = require("express");

const User = require("../models/User.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

const router = express.Router();

router.use(authMiddleware);

// GET LEADERBOARD
router.get("/", async (req, res) => {
  try {
    // Find the logged-in user
    const currentUser = await User.findById(req.userId)
      .select("username profilePicture totalXP level createdAt");

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Fetch top 10 students
    const topUsers = await User.find()
      .select("username profilePicture totalXP level createdAt")
      .sort({
        totalXP: -1,
        createdAt: 1,
        _id: 1,
      })
      .limit(10)
      .lean();

    // Calculate current user's rank
    const usersAhead = await User.countDocuments({
      $or: [
        {
          totalXP: { $gt: currentUser.totalXP },
        },
        {
          totalXP: currentUser.totalXP,
          createdAt: { $lt: currentUser.createdAt },
        },
        {
          totalXP: currentUser.totalXP,
          createdAt: currentUser.createdAt,
          _id: { $lt: currentUser._id },
        },
      ],
    });

    const currentUserRank = usersAhead + 1;

    res.json({
      leaderboard: topUsers.map((user, index) => ({
        rank: index + 1,
        id: user._id,
        username: user.username,
        profilePicture: user.profilePicture,
        totalXP: user.totalXP || 0,
        level: user.level || 1,
      })),

      currentUser: {
        id: currentUser._id,
        username: currentUser.username,
        totalXP: currentUser.totalXP || 0,
        level: currentUser.level || 1,
        rank: currentUserRank,
      },
    });
  } catch (error) {
    console.error("Leaderboard error:", error.message);

    res.status(500).json({
      message: "Unable to fetch leaderboard.",
    });
  }
});

module.exports = router;