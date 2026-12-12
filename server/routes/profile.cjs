const express = require("express");
const fs = require("fs");
const path = require("path");

const Note = require("../models/Note.cjs");
const Project = require("../models/Project.cjs");
const Task = require("../models/Task.cjs");
const Resource = require("../models/Resource.cjs");
const Conversation = require("../models/Conversation.cjs");
const User = require("../models/User.cjs");
const {
  syncUserToMySQL,
  deleteUserFromMySQL,
} = require("../utils/userSync.cjs");
const { syncResourceToMySQL } = require("../utils/resourceSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

const authMiddleware = require("../middleware/authMiddleware.cjs");

const router = express.Router();

router.use(authMiddleware);

// ==========================================
// UPLOAD DIRECTORY
// ==========================================

const uploadDirectory = path.resolve(
  __dirname,
  "../storage/uploads/resources"
);

// ==========================================
// GET PROFILE
// ==========================================

router.get("/", async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "username email profilePicture bio totalXP level xpHistory createdAt updatedAt"
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.json({ user });

  } catch (error) {
    console.error("Fetch profile error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch profile.",
    });
  }
});

// ==========================================
// UPDATE PROFILE
// ==========================================

router.patch("/", async (req, res) => {
  try {
    const { username, bio, profilePicture } = req.body;

    const updates = {};

    // VALIDATE USERNAME

    if (username !== undefined) {
      if (
        typeof username !== "string" ||
        username.trim().length < 3 ||
        username.trim().length > 25
      ) {
        return res.status(400).json({
          message: "Username must be between 3 and 25 characters.",
        });
      }

      const cleanUsername = username.trim();

      const existingUser = await User.findOne({
        username: cleanUsername,
        _id: { $ne: req.userId },
      });

      if (existingUser) {
        return res.status(409).json({
          message: "This username is already taken.",
        });
      }

      updates.username = cleanUsername;
    }

    // VALIDATE BIO

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 200) {
        return res.status(400).json({
          message: "Bio must not exceed 200 characters.",
        });
      }

      updates.bio = bio.trim();
    }

    // VALIDATE PROFILE PICTURE

    if (profilePicture !== undefined) {
      if (typeof profilePicture !== "string") {
        return res.status(400).json({
          message: "Invalid profile picture.",
        });
      }

      const picture = profilePicture.trim();

      if (picture) {
        if (picture.startsWith("data:")) {
          const imagePattern =
            /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

          if (!imagePattern.test(picture)) {
            return res.status(400).json({
              message:
                "Invalid image format. Please select a JPG, PNG or WEBP image.",
            });
          }

          const base64Data = picture.split(",")[1];
          const imageSize = Buffer.from(
            base64Data,
            "base64"
          ).length;

          const MAX_IMAGE_SIZE = 1.5 * 1024 * 1024;

          if (imageSize > MAX_IMAGE_SIZE) {
            return res.status(400).json({
              message:
                "Profile picture must be smaller than 1.5 MB after compression.",
            });
          }

        } else {
          try {
            const parsedUrl = new URL(picture);

            if (
              !["http:", "https:"].includes(parsedUrl.protocol)
            ) {
              throw new Error("Invalid protocol");
            }

          } catch {
            return res.status(400).json({
              message:
                "Please provide a valid image URL or upload a valid image.",
            });
          }
        }
      }

      updates.profilePicture = picture;
    }

    // CHECK EMPTY UPDATES

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid profile updates provided.",
      });
    }

    // SAVE PROFILE

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      updates,
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select(
      "username email profilePicture bio totalXP level xpHistory createdAt updatedAt"
    );

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const { synced } = await executeWithSyncQueue({
      label: `syncUserToMySQL (profile update ${updatedUser._id})`,
      fn: () => syncUserToMySQL(updatedUser),
      queueJob: {
        type: "user:upsert",
        entityId: updatedUser._id.toString(),
      },
    });

    return res.json({
      message: "Profile updated successfully!",
      user: updatedUser,
      syncStatus: synced ? "synced" : "pending",
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

    console.error("Update profile error:", error.message);

    return res.status(500).json({
      message: "Unable to update profile.",
    });
  }
});

// ==========================================
// DELETE ACCOUNT
// ==========================================

router.delete("/", async (req, res) => {
  try {
    const userId = req.userId;

    // CHECK USER EXISTS

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User account not found.",
      });
    }

    // ======================================
    // FIND RESOURCES UPLOADED BY THIS USER
    // ======================================

    const uploadedResources = await Resource.find({
      uploader: userId,
    }).select("_id filePath");

    // ======================================
    // DELETE UPLOADED RESOURCE FILES
    // ======================================

    for (const resource of uploadedResources) {
      if (!resource.filePath) continue;

      const filePath = path.resolve(resource.filePath);

      // Make sure the file belongs to the resource
      // upload directory before deleting it.
      const relativePath = path.relative(
        uploadDirectory,
        filePath
      );

      const isInsideUploadDirectory =
        relativePath !== "" &&
        !relativePath.startsWith("..") &&
        !path.isAbsolute(relativePath);

      if (!isInsideUploadDirectory) {
        console.error(
          "Skipped resource file outside upload directory:",
          filePath
        );

        continue;
      }

      try {
        await fs.promises.unlink(filePath);

      } catch (fileError) {
        if (fileError.code !== "ENOENT") {
          console.error(
            "Resource file deletion error:",
            fileError.message
          );
        }
      }
    }

    // ======================================
    // DELETE USER'S RESOURCES
    // ======================================

    await Resource.deleteMany({
      uploader: userId,
    });

    // ======================================
    // REMOVE USER FROM OTHER DOWNLOAD LISTS
    // ======================================

    // Remove this user's download records.
    // Decrease the download count for affected resources.

    const affectedResources = await Resource.find({
      downloadedBy: userId,
    }).select("_id");

    await Resource.updateMany(
      {
        downloadedBy: userId,
        downloads: { $gt: 0 },
      },
      {
        $pull: {
          downloadedBy: userId,
        },
        $inc: {
          downloads: -1,
        },
      }
    );

    // Also clean up any inconsistent records where
    // the user appears in downloadedBy but downloads is zero.

    await Resource.updateMany(
      {
        downloadedBy: userId,
        downloads: 0,
      },
      {
        $pull: {
          downloadedBy: userId,
        },
      }
    );

    // ======================================
    // DELETE USER'S NOTES
    // ======================================

    await Note.deleteMany({
      user: userId,
    });

    // ======================================
    // DELETE USER'S PROJECTS
    // ======================================

    await Project.deleteMany({
      user: userId,
    });

    // ======================================
    // DELETE USER'S TASKS
    // ======================================

    await Task.deleteMany({
      user: userId,
    });

    // ======================================
    // DELETE USER'S AI CONVERSATIONS
    // ======================================

    await Conversation.deleteMany({
      userId: userId,
    });

    // ======================================
    // DELETE USER ACCOUNT
    // ======================================

    await User.findByIdAndDelete(userId);

    // ======================================
    // SYNCHRONIZE ACCOUNT DELETION TO MYSQL
    // ======================================

    const { synced } = await executeWithSyncQueue({
      label: `deleteUserFromMySQL (${userId})`,
      fn: () => deleteUserFromMySQL(userId),
      queueJob: {
        type: "user:delete",
        entityId: userId.toString(),
      },
    });

    // Re-sync affected resources belonging to other users.
    if (affectedResources.length > 0) {
      const updatedResources = await Resource.find({
        _id: { $in: affectedResources.map((item) => item._id) },
      });

      for (const resDoc of updatedResources) {
        await executeWithSyncQueue({
          label: `syncResourceToMySQL (account delete cleanup ${resDoc._id})`,
          fn: () => syncResourceToMySQL(resDoc),
          queueJob: {
            type: "resource:upsert",
            entityId: resDoc._id.toString(),
            payload: { userId: resDoc.uploader.toString() },
          },
        });
      }
    }

    // ======================================
    // SUCCESS RESPONSE
    // ======================================

    return res.json({
      success: true,
      message:
        "Your Mindora account and associated data have been deleted successfully.",
      syncStatus: synced ? "synced" : "pending",
    });

  } catch (error) {
    console.error("Delete account error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete your account. Please try again.",
    });
  }
});

module.exports = router;
