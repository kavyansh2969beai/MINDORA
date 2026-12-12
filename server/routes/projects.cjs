const express = require("express");
const mongoose = require("mongoose");

const Project = require("../models/Project.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");
const createActivity = require("../utils/createActivity.cjs");
const createNotification = require("../utils/createNotification.cjs");

// MySQL synchronization
const {
  syncProjectToMySQL,
  deleteProjectFromMySQL,
} = require("../utils/projectSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

const router = express.Router();

// All project routes require authentication.
router.use(authMiddleware);

// ==========================================
// GET ALL PROJECTS
// ==========================================

router.get("/", async (req, res) => {
  try {
    const projects = await Project.find({
      user: req.userId,
    }).sort({ updatedAt: -1 });

    res.json(projects);
  } catch (error) {
    console.error("Fetch projects error:", error.message);

    res.status(500).json({
      message: "Unable to fetch projects.",
    });
  }
});

// ==========================================
// CREATE PROJECT
// ==========================================

router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      technologies,
      startDate,
      deadline,
      status,
      progress,
    } = req.body;

    // Validate title
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        message: "Project title is required.",
      });
    }

    // Validate start date
    if (
      startDate !== undefined &&
      Number.isNaN(Date.parse(startDate))
    ) {
      return res.status(400).json({
        message: "Invalid start date.",
      });
    }

    // Validate deadline
    if (
      deadline &&
      Number.isNaN(Date.parse(deadline))
    ) {
      return res.status(400).json({
        message: "Invalid project deadline.",
      });
    }

    // Validate technologies
    if (
      technologies !== undefined &&
      !Array.isArray(technologies)
    ) {
      return res.status(400).json({
        message: "Technologies must be an array.",
      });
    }

    // Create project in MongoDB
    const project = await Project.create({
      user: req.userId,
      title: title.trim(),
      description,
      category,
      technologies,
      startDate,
      deadline: deadline || null,
      status,
      progress,
    });

    // ======================================
    // SYNCHRONIZE PROJECT WITH MYSQL
    // ======================================

    const { synced } = await executeWithSyncQueue({
      label: `syncProjectToMySQL (create ${project._id})`,
      fn: () => syncProjectToMySQL(project),
      queueJob: {
        type: "project:upsert",
        entityId: project._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // ======================================
    // CREATE PROJECT ACTIVITY
    // ======================================

    await createActivity({
      io: req.app.get("io"),
      user: req.userId,
      type: "project",
      action: "project_created",
      title: "New project created",
      description: `You created the project "${project.title}".`,
      relatedId: project._id,
      target: `/projects?projectId=${project._id}`,
      actor: req.userId,
    });

    // ======================================
    // CREATE PROJECT NOTIFICATION
    // ======================================

    await createNotification({
      io: req.app.get("io"),
      user: req.userId,
      category: "project",
      event: "project_created",
      title: "New project created",
      message: `Your project "${project.title}" has been created successfully.`,
      relatedId: project._id,
      target: `/projects?projectId=${project._id}`,
      actor: req.userId,
      metadata: {
        projectId: project._id.toString(),
      },
    });

    // Successful response
    res.status(201).json({
      ...project.toObject(),
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Create project error:", error.message);

    res.status(500).json({
      message: "Unable to create project.",
    });
  }
});

// ==========================================
// UPDATE PROJECT
// ==========================================

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Validate project ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid project ID.",
      });
    }

    const updates = {};

    // Update title
    if (
      typeof req.body.title === "string" &&
      req.body.title.trim()
    ) {
      updates.title = req.body.title.trim();
    }

    // Update description
    if (typeof req.body.description === "string") {
      updates.description = req.body.description;
    }

    // Update category
    if (typeof req.body.category === "string") {
      updates.category = req.body.category.trim();
    }

    // Update technologies
    if (req.body.technologies !== undefined) {
      if (!Array.isArray(req.body.technologies)) {
        return res.status(400).json({
          message: "Technologies must be an array.",
        });
      }

      updates.technologies = req.body.technologies
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }

    // Update start date
    if (req.body.startDate !== undefined) {
      if (Number.isNaN(Date.parse(req.body.startDate))) {
        return res.status(400).json({
          message: "Invalid start date.",
        });
      }

      updates.startDate = req.body.startDate;
    }

    // Update deadline
    if (req.body.deadline !== undefined) {
      if (
        req.body.deadline &&
        Number.isNaN(Date.parse(req.body.deadline))
      ) {
        return res.status(400).json({
          message: "Invalid deadline.",
        });
      }

      updates.deadline = req.body.deadline || null;
    }

    // Update status
    if (req.body.status !== undefined) {
      updates.status = req.body.status;
    }

    // Update progress
    if (req.body.progress !== undefined) {
      const progress = Number(req.body.progress);

      if (
        !Number.isFinite(progress) ||
        progress < 0 ||
        progress > 100
      ) {
        return res.status(400).json({
          message: "Progress must be between 0 and 100.",
        });
      }

      updates.progress = progress;
    }

    // Check whether there are valid updates
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid updates provided.",
      });
    }

    // Update project in MongoDB
    const project = await Project.findOneAndUpdate(
      {
        _id: id,
        user: req.userId,
      },
      updates,
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    // ======================================
    // SYNCHRONIZE UPDATED PROJECT WITH MYSQL
    // ======================================

    const { synced } = await executeWithSyncQueue({
      label: `syncProjectToMySQL (update ${project._id})`,
      fn: () => syncProjectToMySQL(project),
      queueJob: {
        type: "project:upsert",
        entityId: project._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // ======================================
    // CREATE PROJECT UPDATE ACTIVITY
    // ======================================

    await createActivity({
      io: req.app.get("io"),
      user: req.userId,
      type: "project",
      action: "project_updated",
      title: "Project updated",
      description: `You updated the project "${project.title}".`,
      relatedId: project._id,
      target: `/projects?projectId=${project._id}`,
      actor: req.userId,
    });

    // ======================================
    // CREATE PROJECT UPDATE NOTIFICATION
    // ======================================

    await createNotification({
      io: req.app.get("io"),
      user: req.userId,
      category: "project",
      event: "project_updated",
      title: "Project updated",
      message: `You updated the project "${project.title}".`,
      relatedId: project._id,
      target: `/projects?projectId=${project._id}`,
      actor: req.userId,
      metadata: {
        projectId: project._id.toString(),
      },
    });

    // Successful response
    res.json({
      ...project.toObject(),
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Update project error:", error.message);

    res.status(500).json({
      message: "Unable to update project.",
    });
  }
});

// ==========================================
// DELETE PROJECT
// ==========================================

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Validate project ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid project ID.",
      });
    }

    // Find project in MongoDB
    const project = await Project.findOne({
      _id: id,
      user: req.userId,
    });

    if (!project) {
      return res.status(404).json({
        message: "Project not found.",
      });
    }

    // ======================================
    // DELETE PROJECT FROM MONGODB FIRST
    // ======================================

    await Project.findOneAndDelete({
      _id: id,
      user: req.userId,
    });

    // ======================================
    // DELETE PROJECT FROM MYSQL
    // ======================================

    const { synced } = await executeWithSyncQueue({
      label: `deleteProjectFromMySQL (${project._id})`,
      fn: () => deleteProjectFromMySQL(project._id, req.userId),
      queueJob: {
        type: "project:delete",
        entityId: project._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // ======================================
    // CREATE PROJECT DELETION ACTIVITY
    // ======================================

    await createActivity({
      io: req.app.get("io"),
      user: req.userId,
      type: "project",
      action: "project_deleted",
      title: "Project deleted",
      description: `You deleted the project "${project.title}".`,
      relatedId: project._id,
      target: "/projects",
      actor: req.userId,
    });

    // Successful response
    res.json({
      message: "Project deleted successfully.",
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Delete project error:", error.message);

    res.status(500).json({
      message: "Unable to delete project.",
    });
  }
});

module.exports = router;