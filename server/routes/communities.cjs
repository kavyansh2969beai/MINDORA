const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const router = express.Router();

const Community = require("../models/Community.cjs");
const User = require("../models/User.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");
const createNotification = require("../utils/createNotification.cjs");

const {
  syncCommunityToMySQL,
  deleteCommunityFromMySQL,
} = require("../utils/communitySync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

router.use(authMiddleware);

// ==========================================
// FILE STORAGE CONFIGURATION
// ==========================================

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "community-posts"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedFiles = {
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
  ".gif": ["image/gif"],
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".ppt": ["application/vnd.ms-powerpoint"],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
};

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedMimes = allowedFiles[extension];

    if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
      return callback(
        new Error(
          "Unsupported file type. Upload an image, PDF, DOC, DOCX, PPT or PPTX."
        )
      );
    }

    callback(null, true);
  },
});

// ==========================================
// CONSTANTS
// ==========================================

const CATEGORIES = [
  "AI & Machine Learning",
  "Programming & Development",
  "Data Structures & Algorithms",
  "Web Development",
  "Database Management",
  "Study & Exam Preparation",
  "Other",
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const isMember = (community, userId) =>
  community.members.some(
    (member) => member.toString() === userId.toString()
  );

const isAdmin = (community, userId) =>
  community.admins.some(
    (admin) => admin.toString() === userId.toString()
  );

const isCreator = (community, userId) =>
  community.createdBy.toString() === userId.toString();

const getCommunity = async (communityId) => {
  if (!isValidId(communityId)) {
    return null;
  }

  return Community.findById(communityId);
};

// ==========================================
// MYSQL SYNC HELPERS
// ==========================================

const safeSyncCommunity = async (community) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncCommunityToMySQL (${community._id})`,
    fn: () => syncCommunityToMySQL(community),
    queueJob: {
      type: "community:upsert",
      entityId: community._id.toString(),
    },
  });

  return synced;
};

const safeDeleteCommunity = async (communityId) => {
  const { synced } = await executeWithSyncQueue({
    label: `deleteCommunityFromMySQL (${communityId})`,
    fn: () => deleteCommunityFromMySQL(communityId),
    queueJob: {
      type: "community:delete",
      entityId: communityId.toString(),
    },
  });

  return synced;
};

// ==========================================
// NOTIFICATION HELPER
// ==========================================

const sendCommunityNotification = async ({
  io,
  user,
  event,
  title,
  message,
  relatedId,
  target,
  actor,
  metadata = {},
}) => {
  return createNotification({
    io,
    user,
    category: "community",
    event,
    title,
    message,
    relatedId,
    target,
    actor,
    metadata,
  });
};

// ==========================================
// FILE HELPERS
// ==========================================

const saveAttachment = async (file, communityId, postId) => {
  if (!file) return null;

  const extension = path.extname(file.originalname).toLowerCase();

  const filename = `${crypto.randomUUID()}${extension}`;

  const filePath = path.join(uploadDirectory, filename);

  await fs.promises.writeFile(filePath, file.buffer);

  return {
    filename,
    originalName: path.basename(file.originalname),
    mimeType: file.mimetype,
    size: file.size,
    url: `/api/communities/${communityId}/posts/${postId}/attachment`,
  };
};

const deleteAttachmentFile = async (attachment) => {
  if (!attachment?.filename) return;

  const filename = path.basename(attachment.filename);

  const filePath = path.join(uploadDirectory, filename);

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Attachment cleanup:", error.message);
    }
  }
};

const deleteCommunityAttachments = async (community) => {
  for (const post of community.posts) {
    if (post.attachment) {
      await deleteAttachmentFile(post.attachment);
    }
  }
};

// ==========================================
// MULTER ERROR HANDLER
// ==========================================

const handleUpload = (req, res, next) => {
  upload.single("attachment")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          message: "File size cannot exceed 10 MB.",
        });
      }

      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(400).json({
      message: error.message || "File upload failed.",
    });
  });
};

// ==========================================
// CREATE COMMUNITY
// POST /api/communities
// ==========================================

router.post("/", async (req, res) => {
  try {
    const { name, description, category } = req.body;

    if (
      typeof name !== "string" ||
      name.trim().length < 3 ||
      name.trim().length > 50
    ) {
      return res.status(400).json({
        message: "Community name must contain 3 to 50 characters.",
      });
    }

    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 500
    ) {
      return res.status(400).json({
        message: "Description must contain 1 to 500 characters.",
      });
    }

    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({
        message: "Invalid community category.",
      });
    }

    const user = await User.findById(req.userId).select("_id");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const community = await Community.create({
      name: name.trim(),
      description: description.trim(),
      category,
      createdBy: req.userId,
      admins: [req.userId],
      members: [req.userId],
    });

    await safeSyncCommunity(community);

    await community.populate(
      "createdBy",
      "username profilePicture"
    );

    await sendCommunityNotification({
      io: req.app.get("io"),
      user: req.userId,
      event: "community_created",
      title: "Community created successfully",
      message: `Your community "${community.name}" is ready.`,
      relatedId: community._id,
      target: `/communities?communityId=${community._id}`,
      actor: req.userId,
      metadata: {
        communityId: community._id.toString(),
      },
    });

    res.status(201).json({
      message: "Community created successfully.",
      community,
    });
  } catch (error) {
    console.error("Create community:", error.message);

    res.status(500).json({
      message: "Failed to create community.",
    });
  }
});

// ==========================================
// GET ALL COMMUNITIES
// GET /api/communities
// ==========================================

router.get("/", async (req, res) => {
  try {
    const { search, name, category, sort } = req.query;

    const filter = {};

    if (category) {
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({
          message: "Invalid community category.",
        });
      }

      filter.category = category;
    }

    const searchTerm =
      typeof search === "string" ? search : name;

    if (
      typeof searchTerm === "string" &&
      searchTerm.trim()
    ) {
      const escapedSearch = searchTerm.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.name = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    let communities = await Community.find(filter)
      .populate("createdBy", "username profilePicture")
      .sort({ createdAt: sort === "oldest" ? 1 : -1 })
      .limit(100)
      .lean();

    communities = communities.map((community) => ({
      ...community,
      memberCount: community.members.length,
      postCount: community.posts.length,
      isMember: community.members.some(
        (member) => member.toString() === req.userId.toString()
      ),
      isAdmin: community.admins.some(
        (admin) => admin.toString() === req.userId.toString()
      ),
    }));

    if (sort === "popular") {
      communities.sort(
        (a, b) => b.memberCount - a.memberCount
      );
    }

    res.status(200).json(communities);
  } catch (error) {
    console.error("Fetch communities:", error.message);

    res.status(500).json({
      message: "Failed to fetch communities.",
    });
  }
});

// ==========================================
// CREATE POST WITH OPTIONAL ATTACHMENT
// POST /api/communities/:communityId/posts
// ==========================================

router.post(
  "/:communityId/posts",
  handleUpload,
  async (req, res) => {
    let savedAttachment = null;

    try {
      const { content } = req.body;

      if (
        typeof content !== "string" ||
        !content.trim() ||
        content.trim().length > 3000
      ) {
        return res.status(400).json({
          message: "Post must contain 1 to 3000 characters.",
        });
      }

      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found or invalid ID.",
        });
      }

      if (!isAdmin(community, req.userId)) {
        return res.status(403).json({
          message: "Only community admins can create posts.",
        });
      }

      community.posts.push({
        author: req.userId,
        content: content.trim(),
      });

      const post = community.posts[
        community.posts.length - 1
      ];

      if (req.file) {
        savedAttachment = await saveAttachment(
          req.file,
          community._id,
          post._id
        );

        post.attachment = savedAttachment;
      }

      await community.save();

      await safeSyncCommunity(community);

      const author = await User.findById(req.userId)
        .select("username");

      const postMessage =
        content.trim().length > 120
          ? `${content.trim().substring(0, 120)}...`
          : content.trim();

      const postRecipients = community.members.filter(
        (memberId) =>
          memberId.toString() !== req.userId.toString()
      );

      await Promise.all(
        postRecipients.map((memberId) =>
          sendCommunityNotification({
            io: req.app.get("io"),
            user: memberId,
            event: "new_post",
            title: `New post in ${community.name}`,
            message: `${author?.username || "An admin"}: ${postMessage}`,
            relatedId: post._id,
            target: `/communities?communityId=${community._id}&postId=${post._id}`,
            actor: req.userId,
            metadata: {
              communityId: community._id.toString(),
              postId: post._id.toString(),
            },
          })
        )
      );

      await community.populate(
        "posts.author",
        "username profilePicture"
      );

      res.status(201).json({
        message: "Post created successfully.",
        post: community.posts.id(post._id),
      });
    } catch (error) {
      if (savedAttachment) {
        await deleteAttachmentFile(savedAttachment);
      }

      console.error("Create post:", error.message);

      res.status(500).json({
        message: "Failed to create post.",
      });
    }
  }
);

// ==========================================
// ACCESS POST ATTACHMENT
// ==========================================

router.get(
  "/:communityId/posts/:postId/attachment",
  async (req, res) => {
    try {
      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found.",
        });
      }

      if (!isMember(community, req.userId)) {
        return res.status(403).json({
          message: "Join this community to access attachments.",
        });
      }

      const post = community.posts.id(req.params.postId);

      if (!post || !post.attachment) {
        return res.status(404).json({
          message: "Attachment not found.",
        });
      }

      const filename = path.basename(
        post.attachment.filename
      );

      const filePath = path.join(
        uploadDirectory,
        filename
      );

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          message: "Attachment file is missing.",
        });
      }

      const extension = path.extname(filename).toLowerCase();

      const isPreviewable =
        post.attachment.mimeType.startsWith("image/") ||
        extension === ".pdf";

      const disposition = isPreviewable
        ? "inline"
        : "attachment";

      res.setHeader(
        "Content-Type",
        post.attachment.mimeType
      );

      res.setHeader(
        "Content-Disposition",
        `${disposition}; filename*=UTF-8''${encodeURIComponent(
          post.attachment.originalName
        )}`
      );

      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");

      res.sendFile(filePath);
    } catch (error) {
      console.error("Access attachment:", error.message);

      res.status(500).json({
        message: "Unable to access attachment.",
      });
    }
  }
);

// ==========================================
// LIKE / UNLIKE POST
// ==========================================

router.post(
  "/:communityId/posts/:postId/like",
  async (req, res) => {
    try {
      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found or invalid ID.",
        });
      }

      if (!isMember(community, req.userId)) {
        return res.status(403).json({
          message: "Join this community to like posts.",
        });
      }

      const post = community.posts.id(req.params.postId);

      if (!post) {
        return res.status(404).json({
          message: "Post not found.",
        });
      }

      const alreadyLiked = post.likes.some(
        (id) => id.toString() === req.userId.toString()
      );

      if (alreadyLiked) {
        post.likes.pull(req.userId);
      } else {
        post.likes.addToSet(req.userId);
      }

      await community.save();

      // Sync updated likes to MySQL.
      await safeSyncCommunity(community);

      res.status(200).json({
        message: alreadyLiked
          ? "Post unliked successfully."
          : "Post liked successfully.",
        liked: !alreadyLiked,
        likeCount: post.likes.length,
      });
    } catch (error) {
      console.error("Like post:", error.message);

      res.status(500).json({
        message: "Failed to update post like.",
      });
    }
  }
);

// ==========================================
// ADD COMMENT
// ==========================================

router.post(
  "/:communityId/posts/:postId/comments",
  async (req, res) => {
    try {
      const { content } = req.body;

      if (
        typeof content !== "string" ||
        !content.trim() ||
        content.trim().length > 1000
      ) {
        return res.status(400).json({
          message: "Comment must contain 1 to 1000 characters.",
        });
      }

      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found or invalid ID.",
        });
      }

      if (!isMember(community, req.userId)) {
        return res.status(403).json({
          message: "Join this community to comment.",
        });
      }

      const post = community.posts.id(req.params.postId);

      if (!post) {
        return res.status(404).json({
          message: "Post not found.",
        });
      }

      post.comments.push({
        author: req.userId,
        content: content.trim(),
      });

      await community.save();

      // Sync updated comments to MySQL.
      await safeSyncCommunity(community);

      const comment =
        post.comments[post.comments.length - 1];

      if (post.author.toString() !== req.userId.toString()) {
        const commenter = await User.findById(req.userId)
          .select("username");

        const commentMessage =
          content.trim().length > 120
            ? `${content.trim().substring(0, 120)}...`
            : content.trim();

        await sendCommunityNotification({
          io: req.app.get("io"),
          user: post.author,
          event: "new_comment",
          title: `New comment in ${community.name}`,
          message: `${commenter?.username || "Someone"} commented: ${commentMessage}`,
          relatedId: post._id,
          target: `/communities?communityId=${community._id}&postId=${post._id}`,
          actor: req.userId,
          metadata: {
            communityId: community._id.toString(),
            postId: post._id.toString(),
          },
        });
      }

      await community.populate(
        "posts.comments.author",
        "username profilePicture"
      );

      res.status(201).json({
        message: "Comment added successfully.",
        comment: post.comments.id(comment._id),
      });
    } catch (error) {
      console.error("Add comment:", error.message);

      res.status(500).json({
        message: "Failed to add comment.",
      });
    }
  }
);

// ==========================================
// DELETE POST (ADMIN ONLY)
// ==========================================

router.delete(
  "/:communityId/posts/:postId",
  async (req, res) => {
    try {
      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found or invalid ID.",
        });
      }

      if (!isAdmin(community, req.userId)) {
        return res.status(403).json({
          message: "Only community admins can delete posts.",
        });
      }

      const post = community.posts.id(req.params.postId);

      if (!post) {
        return res.status(404).json({
          message: "Post not found.",
        });
      }

      const attachment = post.attachment;

      post.deleteOne();

      await community.save();

      await safeSyncCommunity(community);

      if (attachment) {
        await deleteAttachmentFile(attachment);
      }

      res.status(200).json({
        message: "Post deleted successfully.",
      });
    } catch (error) {
      console.error("Delete post:", error.message);

      res.status(500).json({
        message: "Failed to delete post.",
      });
    }
  }
);

// ==========================================
// REMOVE MEMBER (ADMIN ONLY)
// ==========================================

router.delete(
  "/:communityId/members/:memberId",
  async (req, res) => {
    try {
      const { memberId } = req.params;

      if (!isValidId(memberId)) {
        return res.status(400).json({
          message: "Invalid member ID.",
        });
      }

      const community = await getCommunity(
        req.params.communityId
      );

      if (!community) {
        return res.status(404).json({
          message: "Community not found or invalid ID.",
        });
      }

      if (!isAdmin(community, req.userId)) {
        return res.status(403).json({
          message: "Only community admins can remove members.",
        });
      }

      if (isCreator(community, memberId)) {
        return res.status(400).json({
          message: "The community creator cannot be removed.",
        });
      }

      if (!isMember(community, memberId)) {
        return res.status(404).json({
          message: "Member not found in this community.",
        });
      }

      if (
        isAdmin(community, memberId) &&
        !isCreator(community, req.userId)
      ) {
        return res.status(403).json({
          message: "Only the creator can remove another admin.",
        });
      }

      community.members.pull(memberId);
      community.admins.pull(memberId);

      await community.save();

      await safeSyncCommunity(community);

      res.status(200).json({
        message: "Member removed successfully.",
        memberCount: community.members.length,
      });
    } catch (error) {
      console.error("Remove member:", error.message);

      res.status(500).json({
        message: "Failed to remove member.",
      });
    }
  }
);

// ==========================================
// UPDATE COMMUNITY (ADMIN / CREATOR)
// PATCH /api/communities/:communityId
// ==========================================

router.patch("/:communityId", async (req, res) => {
  try {
    const community = await getCommunity(req.params.communityId);

    if (!community) {
      return res.status(404).json({
        message: "Community not found or invalid ID.",
      });
    }

    if (!isAdmin(community, req.userId)) {
      return res.status(403).json({
        message: "Only community admins can update community details.",
      });
    }

    const { name, description, category } = req.body;
    let hasUpdates = false;

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 3 ||
        name.trim().length > 50
      ) {
        return res.status(400).json({
          message: "Community name must contain 3 to 50 characters.",
        });
      }
      community.name = name.trim();
      hasUpdates = true;
    }

    if (description !== undefined) {
      if (
        typeof description !== "string" ||
        !description.trim() ||
        description.trim().length > 500
      ) {
        return res.status(400).json({
          message: "Description must contain 1 to 500 characters.",
        });
      }
      community.description = description.trim();
      hasUpdates = true;
    }

    if (category !== undefined) {
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({
          message: "Invalid community category.",
        });
      }
      community.category = category;
      hasUpdates = true;
    }

    if (!hasUpdates) {
      return res.status(400).json({
        message: "No valid community updates provided.",
      });
    }

    await community.save();

    const synced = await safeSyncCommunity(community);

    res.status(200).json({
      message: "Community updated successfully.",
      community,
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Update community:", error.message);

    res.status(500).json({
      message: "Failed to update community.",
    });
  }
});

// ==========================================
// DELETE COMMUNITY (CREATOR ONLY)
// ==========================================

router.delete("/:communityId", async (req, res) => {
  try {
    const community = await getCommunity(
      req.params.communityId
    );

    if (!community) {
      return res.status(404).json({
        message: "Community not found or invalid ID.",
      });
    }

    if (!isCreator(community, req.userId)) {
      return res.status(403).json({
        message: "Only the community creator can delete it.",
      });
    }

    await deleteCommunityAttachments(community);

    await Community.findByIdAndDelete(
      req.params.communityId
    );

    await safeDeleteCommunity(req.params.communityId);

    res.status(200).json({
      message: "Community deleted successfully.",
    });
  } catch (error) {
    console.error("Delete community:", error.message);

    res.status(500).json({
      message: "Failed to delete community.",
    });
  }
});

// ==========================================
// GET COMMUNITY DETAILS
// ==========================================

router.get("/:communityId", async (req, res) => {
  try {
    const community = await getCommunity(
      req.params.communityId
    );

    if (!community) {
      return res.status(404).json({
        message: "Community not found or invalid ID.",
      });
    }

    const memberStatus = isMember(community, req.userId);
    const adminStatus = isAdmin(community, req.userId);

    await community.populate([
      { path: "createdBy", select: "username profilePicture bio" },
      { path: "admins", select: "username profilePicture" },
      { path: "members", select: "username profilePicture bio" },
      { path: "posts.author", select: "username profilePicture" },
      {
        path: "posts.comments.author",
        select: "username profilePicture",
      },
    ]);

    const data = community.toObject();

    data.memberCount = community.members.length;
    data.postCount = community.posts.length;
    data.isMember = memberStatus;
    data.isAdmin = adminStatus;

    res.status(200).json({
      community: data,
    });
  } catch (error) {
    console.error("Community details:", error.message);

    res.status(500).json({
      message: "Failed to fetch community details.",
    });
  }
});

// ==========================================
// JOIN COMMUNITY
// ==========================================

router.post("/:communityId/join", async (req, res) => {
  try {
    const community = await getCommunity(
      req.params.communityId
    );

    if (!community) {
      return res.status(404).json({
        message: "Community not found or invalid ID.",
      });
    }

    if (isMember(community, req.userId)) {
      return res.status(409).json({
        message: "You are already a member.",
      });
    }

    community.members.addToSet(req.userId);

    await community.save();

    await safeSyncCommunity(community);

    const joiningUser = await User.findById(req.userId)
      .select("username");

    const adminRecipients = [
      ...new Set([
        ...community.admins.map((id) => id.toString()),
        community.createdBy.toString(),
      ]),
    ].filter(
      (adminId) => adminId !== req.userId.toString()
    );

    await Promise.all(
      adminRecipients.map((adminId) =>
        sendCommunityNotification({
          io: req.app.get("io"),
          user: adminId,
          event: "member_joined",
          title: "New community member",
          message: `${joiningUser?.username || "Someone"} joined ${community.name}.`,
          relatedId: community._id,
          target: `/communities?communityId=${community._id}`,
          actor: req.userId,
          metadata: {
            communityId: community._id.toString(),
          },
        })
      )
    );

    res.status(200).json({
      message: "You joined the community successfully.",
      memberCount: community.members.length,
      isMember: true,
    });
  } catch (error) {
    console.error("Join community:", error.message);

    res.status(500).json({
      message: "Failed to join community.",
    });
  }
});

// ==========================================
// LEAVE COMMUNITY
// ==========================================

router.post("/:communityId/leave", async (req, res) => {
  try {
    const community = await getCommunity(
      req.params.communityId
    );

    if (!community) {
      return res.status(404).json({
        message: "Community not found or invalid ID.",
      });
    }

    if (!isMember(community, req.userId)) {
      return res.status(400).json({
        message: "You are not a member of this community.",
      });
    }

    if (isCreator(community, req.userId)) {
      return res.status(400).json({
        message: "The creator cannot leave their own community.",
      });
    }

    community.members.pull(req.userId);
    community.admins.pull(req.userId);

    await community.save();

    await safeSyncCommunity(community);

    res.status(200).json({
      message: "You left the community successfully.",
      memberCount: community.members.length,
      isMember: false,
      isAdmin: false,
    });
  } catch (error) {
    console.error("Leave community:", error.message);

    res.status(500).json({
      message: "Failed to leave community.",
    });
  }
});

module.exports = router;