const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const User = require("../models/User.cjs");
const FriendRequest = require("../models/FriendRequest.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");
const createNotification = require("../utils/createNotification.cjs");

const {
  syncFriendRequestToMySQL,
  deleteFriendRequestFromMySQL,
} = require("../utils/friendRequestSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

router.use(authMiddleware);

// ==========================================
// SAFE MYSQL SYNCHRONIZATION
// ==========================================

const syncFriendRequestSafely = async (request, operation) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncFriendRequestToMySQL (${operation} ${request._id})`,
    fn: () => syncFriendRequestToMySQL(request),
    queueJob: {
      type: "friend_request:upsert",
      entityId: request._id.toString(),
    },
  });

  return synced;
};

const deleteFriendRequestSafely = async (requestId) => {
  const { synced } = await executeWithSyncQueue({
    label: `deleteFriendRequestFromMySQL (${requestId})`,
    fn: () => deleteFriendRequestFromMySQL(requestId),
    queueJob: {
      type: "friend_request:delete",
      entityId: requestId.toString(),
    },
  });

  return synced;
};

// ==========================================
// HELPER: SORT USER IDS
// ==========================================

const getSortedIds = (id1, id2) => {
  return [id1.toString(), id2.toString()].sort();
};

// ==========================================
// HELPER: VALIDATE OBJECT ID
// ==========================================

const isValidId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

// ==========================================
// SEARCH STUDENTS BY USERNAME
// GET /api/friends/search?username=
// ==========================================

router.get("/search", async (req, res) => {
  try {
    const username = req.query.username?.trim();

    if (!username || username.length < 2) {
      return res.status(400).json({
        message: "Enter at least 2 characters to search.",
      });
    }

    const escapedUsername = username.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const users = await User.find({
      _id: { $ne: req.userId },
      username: {
        $regex: escapedUsername,
        $options: "i",
      },
    })
      .select("_id username profilePicture bio")
      .limit(10)
      .lean();

    res.status(200).json(users);
  } catch (error) {
    console.error("Student search:", error.message);

    res.status(500).json({
      message: "Failed to search students.",
    });
  }
});

// ==========================================
// SEND FRIEND REQUEST
// POST /api/friends/request/:userId
// ==========================================

router.post("/request/:userId", async (req, res) => {
  try {
    const targetId = req.params.userId;

    if (!isValidId(targetId)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    if (targetId === req.userId.toString()) {
      return res.status(400).json({
        message: "You cannot send a request to yourself.",
      });
    }

    const sender = await User.findById(req.userId)
      .select("_id username");

    const recipient = await User.findById(targetId)
      .select("_id username");

    if (!recipient) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    const [userOne, userTwo] = getSortedIds(
      req.userId,
      targetId
    );

    let relationship = await FriendRequest.findOne({
      userOne,
      userTwo,
    });

    if (relationship) {
      if (relationship.status === "accepted") {
        return res.status(409).json({
          message: "You are already friends.",
        });
      }

      if (relationship.status === "pending") {
        if (
          relationship.sender.toString() ===
          req.userId.toString()
        ) {
          return res.status(409).json({
            message: "Friend request already sent.",
          });
        }

        return res.status(409).json({
          message:
            "This student has already sent you a request. Check your incoming requests.",
        });
      }

      // Allow a new request after a previous rejection.
      relationship.sender = req.userId;
      relationship.recipient = targetId;
      relationship.status = "pending";

      await relationship.save();
    } else {
      relationship = await FriendRequest.create({
        sender: req.userId,
        recipient: targetId,
        userOne,
        userTwo,
        status: "pending",
      });
    }

    // ========================================
    // SYNC FRIEND REQUEST TO MYSQL
    // ========================================

    await syncFriendRequestSafely(
      relationship,
      "sending request"
    );

    // ========================================
    // CREATE FRIEND REQUEST NOTIFICATION
    // ========================================

    const io = req.app.get("io");

    await createNotification({
      io,
      user: targetId,
      category: "friend",
      event: "friend_request_received",
      title: `${sender?.username || "Someone"} sent you a friend request`,
      message: "You have a new friend request.",
      relatedId: relationship._id,
      target: "/chats",
      actor: req.userId,
    });

    console.log(
      "Friend request notification created for:",
      targetId
    );

    res.status(201).json({
      message: "Friend request sent successfully.",
      request: relationship,
    });
  } catch (error) {
    console.error("Send friend request:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "A relationship already exists between these users.",
      });
    }

    res.status(500).json({
      message: "Failed to send friend request.",
    });
  }
});

// ==========================================
// GET RECEIVED FRIEND REQUESTS
// GET /api/friends/requests/received
// ==========================================

router.get("/requests/received", async (req, res) => {
  try {
    const requests = await FriendRequest.find({
      recipient: req.userId,
      status: "pending",
    })
      .populate("sender", "username profilePicture bio")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Received requests:", error.message);

    res.status(500).json({
      message: "Failed to fetch received requests.",
    });
  }
});

// ==========================================
// GET SENT FRIEND REQUESTS
// GET /api/friends/requests/sent
// ==========================================

router.get("/requests/sent", async (req, res) => {
  try {
    const requests = await FriendRequest.find({
      sender: req.userId,
      status: "pending",
    })
      .populate("recipient", "username profilePicture bio")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Sent requests:", error.message);

    res.status(500).json({
      message: "Failed to fetch sent requests.",
    });
  }
});

// ==========================================
// ACCEPT FRIEND REQUEST
// PATCH /api/friends/requests/:requestId/accept
// ==========================================

router.patch(
  "/requests/:requestId/accept",
  async (req, res) => {
    try {
      const { requestId } = req.params;

      if (!isValidId(requestId)) {
        return res.status(400).json({
          message: "Invalid request ID.",
        });
      }

      const request = await FriendRequest.findOneAndUpdate(
        {
          _id: requestId,
          recipient: req.userId,
          status: "pending",
        },
        {
          status: "accepted",
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      ).populate(
        "sender",
        "username profilePicture bio"
      );

      if (!request) {
        return res.status(404).json({
          message: "Friend request not found or already processed.",
        });
      }

      // ========================================
      // SYNC ACCEPTED REQUEST TO MYSQL
      // ========================================

      await syncFriendRequestSafely(
        request,
        "accepting request"
      );

      // ========================================
      // CREATE FRIEND REQUEST ACCEPTED NOTIFICATION
      // ========================================

      const io = req.app.get("io");

      const acceptingUser = await User.findById(req.userId)
        .select("username");

      await createNotification({
        io,
        user: request.sender._id,
        category: "friend",
        event: "friend_request_accepted",
        title: `${acceptingUser?.username || "Someone"} accepted your friend request`,
        message: "You are now friends!",
        relatedId: request._id,
        target: "/chats",
        actor: req.userId,
      });

      console.log(
        "Friend acceptance notification created for:",
        request.sender._id
      );

      res.status(200).json({
        message: "Friend request accepted.",
        request,
      });
    } catch (error) {
      console.error("Accept request:", error.message);

      res.status(500).json({
        message: "Failed to accept friend request.",
      });
    }
  }
);

// ==========================================
// REJECT FRIEND REQUEST
// PATCH /api/friends/requests/:requestId/reject
// ==========================================

router.patch(
  "/requests/:requestId/reject",
  async (req, res) => {
    try {
      const { requestId } = req.params;

      if (!isValidId(requestId)) {
        return res.status(400).json({
          message: "Invalid request ID.",
        });
      }

      const request = await FriendRequest.findOneAndUpdate(
        {
          _id: requestId,
          recipient: req.userId,
          status: "pending",
        },
        {
          status: "rejected",
        },
        {
          returnDocument: "after",
        }
      );

      if (!request) {
        return res.status(404).json({
          message: "Friend request not found or already processed.",
        });
      }

      // ========================================
      // SYNC REJECTED REQUEST TO MYSQL
      // ========================================

      await syncFriendRequestSafely(
        request,
        "rejecting request"
      );

      res.status(200).json({
        message: "Friend request rejected.",
      });
    } catch (error) {
      console.error("Reject request:", error.message);

      res.status(500).json({
        message: "Failed to reject friend request.",
      });
    }
  }
);

// ==========================================
// CANCEL SENT FRIEND REQUEST
// DELETE /api/friends/requests/:requestId
// ==========================================

router.delete(
  "/requests/:requestId",
  async (req, res) => {
    try {
      const { requestId } = req.params;

      if (!isValidId(requestId)) {
        return res.status(400).json({
          message: "Invalid request ID.",
        });
      }

      const request = await FriendRequest.findOneAndDelete({
        _id: requestId,
        sender: req.userId,
        status: "pending",
      });

      if (!request) {
        return res.status(404).json({
          message: "Pending friend request not found.",
        });
      }

      await deleteFriendRequestSafely(request._id);

      res.status(200).json({
        message: "Friend request cancelled.",
      });
    } catch (error) {
      console.error("Cancel request:", error.message);

      res.status(500).json({
        message: "Failed to cancel friend request.",
      });
    }
  }
);

// ==========================================
// GET FRIENDS LIST
// GET /api/friends
// ==========================================

router.get("/", async (req, res) => {
  try {
    const relationships = await FriendRequest.find({
      $or: [
        { sender: req.userId },
        { recipient: req.userId },
      ],
      status: "accepted",
    }).lean();

    const friendIds = relationships.map((relationship) =>
      relationship.sender.toString() ===
      req.userId.toString()
        ? relationship.recipient
        : relationship.sender
    );

    const friends = await User.find({
      _id: { $in: friendIds },
    })
      .select("_id username profilePicture bio")
      .sort({ username: 1 })
      .lean();

    res.status(200).json(friends);
  } catch (error) {
    console.error("Fetch friends:", error.message);

    res.status(500).json({
      message: "Failed to fetch friends.",
    });
  }
});

// ==========================================
// REMOVE FRIEND
// DELETE /api/friends/:userId
// ==========================================

router.delete("/:userId", async (req, res) => {
  try {
    const targetId = req.params.userId;

    if (!isValidId(targetId)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    const [userOne, userTwo] = getSortedIds(
      req.userId,
      targetId
    );

    const relationship = await FriendRequest.findOneAndDelete({
      userOne,
      userTwo,
      status: "accepted",
    });

    if (!relationship) {
      return res.status(404).json({
        message: "Friendship not found.",
      });
    }

    // ========================================
    // DELETE FRIENDSHIP FROM MYSQL
    // ========================================

    await deleteFriendRequestSafely(
      relationship._id
    );

    res.status(200).json({
      message: "Friend removed successfully.",
    });
  } catch (error) {
    console.error("Remove friend:", error.message);

    res.status(500).json({
      message: "Failed to remove friend.",
    });
  }
});

module.exports = router;