const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { promisify } = require("util");

const libre = require("libreoffice-convert");

const Resource = require("../models/Resource.cjs");
const User = require("../models/User.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

const {
  syncResourceToMySQL,
  deleteResourceFromMySQL,
} = require("../utils/resourceSync.cjs");
const { syncUserToMySQL } = require("../utils/userSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

const router = express.Router();

router.use(authMiddleware);

// =====================================
// DIRECTORIES
// =====================================

const uploadDirectory = path.join(
  __dirname,
  "../storage/uploads/resources"
);

const previewDirectory = path.join(
  __dirname,
  "../storage/uploads/resource-previews"
);

fs.mkdirSync(uploadDirectory, { recursive: true });
fs.mkdirSync(previewDirectory, { recursive: true });

// =====================================
// LIBREOFFICE CONVERSION
// =====================================

// Convert LibreOffice callback-based function into a Promise.
const convertToPdf = promisify(libre.convert);

// Office document extensions.
const officeExtensions = [
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
];

// Image extensions.
const imageExtensions = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
];

// =====================================
// ALLOWED FILE TYPES
// =====================================

const allowedTypes = {
  "application/pdf": [".pdf"],

  "application/msword": [".doc"],

  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    [".docx"],

  "application/vnd.ms-powerpoint": [".ppt"],

  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    [".pptx"],

  "image/jpeg": [".jpg", ".jpeg"],

  "image/png": [".png"],

  "image/webp": [".webp"],
};

// =====================================
// MULTER STORAGE
// =====================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName = `${crypto.randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

// =====================================
// FILE VALIDATION
// =====================================

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  const validExtensions = allowedTypes[file.mimetype];

  if (!validExtensions || !validExtensions.includes(extension)) {
    return cb(
      new Error(
        "Unsupported file type. Please upload PDF, DOC, DOCX, PPT, PPTX or an image."
      )
    );
  }

  cb(null, true);
};

// =====================================
// MULTER CONFIGURATION
// =====================================

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

// =====================================
// XP LEVEL SYSTEM
// =====================================

const getLevel = (xp) => {
  if (xp >= 2000) return 6;
  if (xp >= 1000) return 5;
  if (xp >= 600) return 4;
  if (xp >= 300) return 3;
  if (xp >= 100) return 2;

  return 1;
};

// =====================================
// AWARD XP
// =====================================

const awardXP = async (userId, entries, resourceId) => {
  const totalPoints = entries.reduce(
    (total, entry) => total + entry.points,
    0
  );

  await User.findByIdAndUpdate(userId, {
    $inc: {
      totalXP: totalPoints,
    },

    $push: {
      xpHistory: {
        $each: entries.map((entry) => ({
          action: entry.action,
          points: entry.points,
          description: entry.description,
          referenceId: String(resourceId),
          date: new Date(),
        })),
      },
    },
  });

  const user = await User.findById(userId);

  if (user) {
    user.level = getLevel(user.totalXP);
    await user.save();

    await executeWithSyncQueue({
      label: `syncUserToMySQL (awardXP ${user._id})`,
      fn: () => syncUserToMySQL(user),
      queueJob: {
        type: "user:upsert",
        entityId: user._id.toString(),
      },
    });
  }
};

// =====================================
// REVERSE XP WHEN RESOURCE IS DELETED
// =====================================

const reverseResourceXP = async (userId, resourceId) => {
  const user = await User.findById(userId);

  if (!user) return 0;

  const resourceReference = String(resourceId);

  const relatedEntries = user.xpHistory.filter(
    (entry) => entry.referenceId === resourceReference
  );

  const pointsToRemove = relatedEntries.reduce(
    (total, entry) => total + entry.points,
    0
  );

  if (pointsToRemove === 0) return 0;

  user.totalXP = Math.max(
    0,
    user.totalXP - pointsToRemove
  );

  user.xpHistory = user.xpHistory.filter(
    (entry) => entry.referenceId !== resourceReference
  );

  user.level = getLevel(user.totalXP);

  await user.save();

  await executeWithSyncQueue({
    label: `syncUserToMySQL (reverseXP ${user._id})`,
    fn: () => syncUserToMySQL(user),
    queueJob: {
      type: "user:upsert",
      entityId: user._id.toString(),
    },
  });

  return pointsToRemove;
};

// =====================================
// SAFE RESOURCE RESPONSE
// =====================================

const safeResource = (resource) => {
  const data = resource.toObject
    ? resource.toObject()
    : { ...resource };

  delete data.filePath;
  delete data.recentlyViewedBy;

  return data;
};

// =====================================
// MYSQL SYNC HELPER
// =====================================

const syncResourceSafely = async (resource, operation) => {
  const { synced } = await executeWithSyncQueue({
    label: `syncResourceToMySQL (${operation} ${resource._id})`,
    fn: () => syncResourceToMySQL(resource),
    queueJob: {
      type: "resource:upsert",
      entityId: resource._id.toString(),
      payload: {
        userId: resource.uploader?._id
          ? resource.uploader._id.toString()
          : resource.uploader?.toString(),
      },
    },
  });

  return synced;
};

// =====================================
// PREVIEW FILE HELPERS
// =====================================

// Get the cached PDF preview path for a resource.
const getPreviewPath = (resourceId) => {
  return path.join(
    previewDirectory,
    `${resourceId}.pdf`
  );
};

// Check whether a file is a valid PDF.
const isValidPdf = (buffer) => {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString() === "%PDF-"
  );
};

// =====================================
// GENERATE PDF PREVIEW
// =====================================

const generatePdfPreview = async (resource) => {
  const previewPath = getPreviewPath(resource._id);

  // Reuse an existing converted preview.
  if (fs.existsSync(previewPath)) {
    const existingPreview = await fs.promises.readFile(previewPath);

    if (isValidPdf(existingPreview)) {
      return previewPath;
    }

    // Remove invalid cached preview.
    await fs.promises.unlink(previewPath);
  }

  // Read the original file.
  const originalBuffer = await fs.promises.readFile(
    resource.filePath
  );

  // Convert the original Office document to PDF.
  const pdfBuffer = await convertToPdf(
    originalBuffer,
    ".pdf",
    undefined
  );

  // Validate generated PDF.
  if (!isValidPdf(pdfBuffer)) {
    throw new Error(
      "The converted file is not a valid PDF."
    );
  }

  // Write to a temporary file first.
  const temporaryPath = path.join(
    previewDirectory,
    `${crypto.randomUUID()}.tmp`
  );

  try {
    await fs.promises.writeFile(
      temporaryPath,
      pdfBuffer
    );

    // Check again in case another request generated it.
    if (fs.existsSync(previewPath)) {
      await fs.promises.unlink(temporaryPath);

      return previewPath;
    }

    await fs.promises.rename(
      temporaryPath,
      previewPath
    );

    return previewPath;

  } catch (error) {
    // Clean up temporary file if conversion storage fails.
    if (fs.existsSync(temporaryPath)) {
      await fs.promises.unlink(temporaryPath).catch(() => {});
    }

    // Another simultaneous request may have created the PDF.
    if (fs.existsSync(previewPath)) {
      return previewPath;
    }

    throw error;
  }
};

// =====================================
// GET ALL / RECENTLY VIEWED RESOURCES
// =====================================

router.get("/", async (req, res) => {
  try {
    // Recently viewed resources for the logged-in user.
    if (req.query.recentlyViewed === "true") {
      const userId = String(req.userId);

      const resources = await Resource.find({
        "recentlyViewedBy.user": req.userId,
      })
        .populate("uploader", "username profilePicture")
        .lean();

      const recentlyViewedResources = resources
        .map((resource) => {
          const userVisit = (resource.recentlyViewedBy || []).find(
            (visit) => String(visit.user) === userId
          );

          if (!userVisit) return null;

          delete resource.filePath;
          delete resource.recentlyViewedBy;

          return {
            ...resource,
            lastViewedAt: userVisit.viewedAt,
          };
        })
        .filter(Boolean)
        .sort(
          (a, b) =>
            new Date(b.lastViewedAt) - new Date(a.lastViewedAt)
        );

      return res.json(recentlyViewedResources);
    }

    // Normal resource listing.
    const resources = await Resource.find()
      .populate("uploader", "username profilePicture")
      .sort({ createdAt: -1 })
      .lean();

    const safeResources = resources.map((resource) => {
      delete resource.filePath;
      delete resource.recentlyViewedBy;

      return resource;
    });

    return res.json(safeResources);

  } catch (error) {
    console.error("Fetch resources error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch resources.",
    });
  }
});

// =====================================
// UPLOAD RESOURCE
// =====================================

router.post("/", (req, res) => {
  upload.single("file")(req, res, async (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a file to upload.",
      });
    }

    let resourceCreated = false;

    try {
      const {
        title,
        description,
        subject,
        category,
      } = req.body;

      const allowedCategories = [
        "Notes",
        "Assignments",
        "Presentations",
        "Question Papers",
        "Books",
        "Other",
      ];

      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 100 ||

        typeof subject !== "string" ||
        !subject.trim() ||

        (description !== undefined &&
          typeof description !== "string") ||

        typeof category !== "string" ||
        !allowedCategories.includes(category)
      ) {
        fs.unlinkSync(req.file.path);

        return res.status(400).json({
          message: "Please provide valid resource details.",
        });
      }

      if (description && description.trim().length > 500) {
        fs.unlinkSync(req.file.path);

        return res.status(400).json({
          message: "Description cannot exceed 500 characters.",
        });
      }

      // Create resource in MongoDB.
      const resource = await Resource.create({
        title: title.trim(),
        description: description?.trim() || "",
        subject: subject.trim(),
        category,

        fileName: req.file.filename,
        originalFileName: path.basename(req.file.originalname),
        fileType: req.file.mimetype,
        fileSize: req.file.size,
        filePath: req.file.path,

        uploader: req.userId,
      });

      resourceCreated = true;

      // Synchronize resource with MySQL.
      const syncSuccess = await syncResourceSafely(
        resource,
        "upload"
      );

      const syncStatus = syncSuccess
        ? "synced"
        : "pending";

      // Award upload XP.
      const rewards = [
        {
          action: "RESOURCE_UPLOAD",
          points: 20,
          description: `Uploaded ${resource.title}`,
        },
      ];

      if (resource.description.length >= 100) {
        rewards.push({
          action: "DETAILED_DESCRIPTION",
          points: 5,
          description: `Added a detailed description to ${resource.title}`,
        });
      }

      await awardXP(
        req.userId,
        rewards,
        resource._id
      );

      return res.status(201).json({
        message: "Resource uploaded successfully!",

        resource: safeResource(resource),

        xpEarned: rewards.reduce(
          (total, reward) => total + reward.points,
          0
        ),

        syncStatus,
      });

    } catch (error) {
      // Remove the file only if resource creation failed.
      if (
        !resourceCreated &&
        req.file &&
        fs.existsSync(req.file.path)
      ) {
        fs.unlinkSync(req.file.path);
      }

      console.error("Upload resource error:", error.message);

      return res.status(500).json({
        message: "Unable to upload resource.",
      });
    }
  });
});

// =====================================
// PREVIEW RESOURCE
// =====================================

router.get("/:id/preview", async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found.",
      });
    }

    // Check original file.
    if (
      !resource.filePath ||
      !fs.existsSync(resource.filePath)
    ) {
      return res.status(404).json({
        message: "Resource file is missing from the server.",
      });
    }

    const extension = path.extname(
      resource.originalFileName
    ).toLowerCase();

    const isPdf = extension === ".pdf";

    const isImage = imageExtensions.includes(extension);

    const isOfficeDocument = officeExtensions.includes(extension);

    if (!isPdf && !isImage && !isOfficeDocument) {
      return res.status(415).json({
        message: "Preview is not supported for this file type.",
      });
    }

    // =====================================
    // DETERMINE PREVIEW FILE
    // =====================================

    let previewFilePath;
    let previewContentType;
    let previewFileName;

    if (isOfficeDocument) {
      // Generate or retrieve the converted PDF.
      previewFilePath = await generatePdfPreview(resource);

      previewContentType = "application/pdf";

      previewFileName = `${path.parse(
        resource.originalFileName
      ).name}.pdf`;

    } else {
      // PDF and images use their original files.
      previewFilePath = resource.filePath;

      previewContentType = isPdf
        ? "application/pdf"
        : resource.fileType;

      previewFileName = path.basename(
        resource.originalFileName
      );
    }

    // =====================================
    // RECORD RECENTLY VIEWED RESOURCE
    // =====================================

    const viewedAt = new Date();

    if (!Array.isArray(resource.recentlyViewedBy)) {
      resource.recentlyViewedBy = [];
    }

    const existingVisit = resource.recentlyViewedBy.find(
      (visit) => String(visit.user) === String(req.userId)
    );

    if (existingVisit) {
      existingVisit.viewedAt = viewedAt;
    } else {
      resource.recentlyViewedBy.push({
        user: req.userId,
        viewedAt,
      });
    }

    await resource.save();

    // =====================================
    // SYNCHRONIZE WITH MYSQL
    // =====================================

    await syncResourceSafely(
      resource,
      "preview"
    );

    // =====================================
    // SEND PREVIEW FILE
    // =====================================

    res.setHeader(
      "Content-Type",
      previewContentType
    );

    res.setHeader(
      "Content-Disposition",
      `inline; filename="${previewFileName.replace(/["\\]/g, "_")}"`
    );

    res.setHeader(
      "X-Content-Type-Options",
      "nosniff"
    );

    res.setHeader(
      "Cache-Control",
      "private, max-age=3600"
    );

    return res.sendFile(
      path.resolve(previewFilePath)
    );

  } catch (error) {
    console.error(
      "Preview resource error:",
      error.message
    );

    return res.status(500).json({
      message:
        "Unable to preview resource. Please try again or download the original file.",
    });
  }
});

// =====================================
// DOWNLOAD RESOURCE
// =====================================

router.get("/:id/download", async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found.",
      });
    }

    if (!fs.existsSync(resource.filePath)) {
      return res.status(404).json({
        message: "Resource file is missing from the server.",
      });
    }

    // The uploader cannot earn download credit
    // by downloading their own resource.
    const isUploader =
      String(resource.uploader) === String(req.userId);

    let updatedResource = null;

    if (!isUploader) {
      // Count only the first download from each student.
      updatedResource = await Resource.findOneAndUpdate(
        {
          _id: resource._id,
          downloadedBy: { $ne: req.userId },
        },

        {
          $addToSet: {
            downloadedBy: req.userId,
          },

          $inc: {
            downloads: 1,
          },
        },

        {
          new: true,
        }
      );
    }

    let resourceToSync = updatedResource;

    // =====================================
    // CHECK FIVE UNIQUE DOWNLOAD MILESTONE
    // =====================================

    if (
      updatedResource &&
      updatedResource.downloads >= 5 &&
      !updatedResource.rewardedForFirstFiveDownloads
    ) {
      const rewardClaimed = await Resource.findOneAndUpdate(
        {
          _id: resource._id,
          rewardedForFirstFiveDownloads: false,
          downloads: { $gte: 5 },
        },

        {
          $set: {
            rewardedForFirstFiveDownloads: true,
          },
        },

        {
          new: true,
        }
      );

      if (rewardClaimed) {
        resourceToSync = rewardClaimed;

        await awardXP(
          resource.uploader,

          [
            {
              action: "RESOURCE_DOWNLOAD_MILESTONE",
              points: 10,
              description: `Your resource "${resource.title}" reached five unique downloads.`,
            },
          ],

          resource._id
        );
      }
    }

    // =====================================
    // SYNCHRONIZE DOWNLOAD DATA WITH MYSQL
    // =====================================

    if (resourceToSync) {
      await syncResourceSafely(
        resourceToSync,
        "download"
      );
    }

    // =====================================
    // DOWNLOAD ORIGINAL FILE
    // =====================================

    // IMPORTANT:
    // Never send the converted PDF here.
    // Always download the original uploaded file.

    return res.download(
      resource.filePath,
      resource.originalFileName
    );

  } catch (error) {
    console.error("Download resource error:", error.message);

    return res.status(500).json({
      message: "Unable to download resource.",
    });
  }
});

// =====================================
// UPDATE RESOURCE METADATA
// =====================================

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid resource ID.",
      });
    }

    const allowedCategories = [
      "Notes",
      "Assignments",
      "Presentations",
      "Question Papers",
      "Books",
      "Other",
    ];

    const updates = {};

    if (req.body.title !== undefined) {
      if (
        typeof req.body.title !== "string" ||
        !req.body.title.trim() ||
        req.body.title.trim().length > 100
      ) {
        return res.status(400).json({
          message: "Title must contain 1 to 100 characters.",
        });
      }
      updates.title = req.body.title.trim();
    }

    if (req.body.description !== undefined) {
      if (
        typeof req.body.description !== "string" ||
        req.body.description.trim().length > 500
      ) {
        return res.status(400).json({
          message: "Description cannot exceed 500 characters.",
        });
      }
      updates.description = req.body.description.trim();
    }

    if (req.body.subject !== undefined) {
      if (
        typeof req.body.subject !== "string" ||
        !req.body.subject.trim()
      ) {
        return res.status(400).json({
          message: "Subject cannot be empty.",
        });
      }
      updates.subject = req.body.subject.trim();
    }

    if (req.body.category !== undefined) {
      if (
        typeof req.body.category !== "string" ||
        !allowedCategories.includes(req.body.category)
      ) {
        return res.status(400).json({
          message: "Invalid resource category.",
        });
      }
      updates.category = req.body.category;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid resource updates provided.",
      });
    }

    const resource = await Resource.findOneAndUpdate(
      {
        _id: id,
        uploader: req.userId,
      },
      updates,
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found or you don't own it.",
      });
    }

    const syncSuccess = await syncResourceSafely(resource, "update");

    return res.json({
      message: "Resource updated successfully.",
      resource: safeResource(resource),
      syncStatus: syncSuccess ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Update resource error:", error.message);

    return res.status(500).json({
      message: "Unable to update resource.",
    });
  }
});

// =====================================
// DELETE RESOURCE
// =====================================

router.delete("/:id", async (req, res) => {
  try {
    const resource = await Resource.findOne({
      _id: req.params.id,
      uploader: req.userId,
    });

    if (!resource) {
      return res.status(404).json({
        message: "Resource not found or you don't own it.",
      });
    }

    // =====================================
    // DELETE FROM MONGODB FIRST
    // =====================================

    await resource.deleteOne();

    // =====================================
    // DELETE FROM MYSQL (QUEUE ON FAILURE)
    // =====================================

    const { synced } = await executeWithSyncQueue({
      label: `deleteResourceFromMySQL (${resource._id})`,
      fn: () => deleteResourceFromMySQL(resource._id, req.userId),
      queueJob: {
        type: "resource:delete",
        entityId: resource._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // =====================================
    // REMOVE ORIGINAL FILE
    // =====================================

    if (
      resource.filePath &&
      fs.existsSync(resource.filePath)
    ) {
      try {
        await fs.promises.unlink(resource.filePath);

      } catch (fileError) {
        console.error(
          "Original resource file deletion failed:",
          fileError.message
        );
      }
    }

    // =====================================
    // REMOVE CONVERTED PDF PREVIEW
    // =====================================

    const previewPath = getPreviewPath(resource._id);

    if (fs.existsSync(previewPath)) {
      try {
        await fs.promises.unlink(previewPath);

      } catch (fileError) {
        console.error(
          "Converted preview deletion failed:",
          fileError.message
        );
      }
    }

    // =====================================
    // REVERSE XP REWARDS
    // =====================================

    const xpRemoved = await reverseResourceXP(
      req.userId,
      resource._id
    );

    return res.json({
      message: "Resource deleted successfully.",
      xpRemoved,
      syncStatus: synced ? "synced" : "pending",
    });

  } catch (error) {
    console.error("Delete resource error:", error.message);

    return res.status(500).json({
      message: "Unable to delete resource.",
    });
  }
});

module.exports = router;