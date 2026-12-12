const express = require("express");
const mongoose = require("mongoose");

const Task = require("../models/Task.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");
const createNotification = require("../utils/createNotification.cjs");

const {
  syncTaskToMySQL,
  markTaskDeletedInMySQL,
} = require("../utils/taskSync.cjs");
const { executeWithSyncQueue } = require("../utils/syncQueue.cjs");

const router = express.Router();

router.use(authMiddleware);

// ==========================================
// GET ALL TASKS
// MONGODB REMAINS THE PRIMARY SOURCE
// ==========================================

router.get("/", async (req, res) => {
  try {
    const tasks = await Task.find({
      user: req.userId,
    }).sort({ createdAt: -1 });

    res.json(tasks);
  } catch (error) {
    console.error("Fetch tasks error:", error.message);

    res.status(500).json({
      message: "Unable to fetch tasks.",
    });
  }
});

// ==========================================
// ADD TASK
// ==========================================

router.post("/", async (req, res) => {
  try {
    const { title, description, dueDate } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 150 ||
      !dueDate ||
      Number.isNaN(Date.parse(dueDate))
    ) {
      return res.status(400).json({
        message: "Please provide a valid task title and due date.",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Task description must be a string.",
      });
    }

    if (description && description.trim().length > 1000) {
      return res.status(400).json({
        message: "Task description cannot exceed 1000 characters.",
      });
    }

    // Create in MongoDB first.
    const task = await Task.create({
      user: req.userId,
      title: title.trim(),
      description: description ? description.trim() : "",
      dueDate,
    });

    // Synchronize with MySQL (queue retry if temporarily unavailable).
    const { synced } = await executeWithSyncQueue({
      label: `syncTaskToMySQL (create ${task._id})`,
      fn: () => syncTaskToMySQL(task),
      queueJob: {
        type: "task:upsert",
        entityId: task._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // Create task notification.
    await createNotification({
      io: req.app.get("io"),
      user: req.userId,
      category: "task",
      event: "task_created",
      title: "New task created",
      message: `Your task "${task.title}" has been added successfully.`,
      relatedId: task._id,
      target: `/dashboard?taskId=${task._id}`,
      metadata: {
        taskId: task._id.toString(),
      },
    });

    console.log("Task notification created:", task._id);

    res.status(201).json({
      ...task.toObject(),
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Add task error:", error.message);

    res.status(500).json({
      message: "Unable to add task.",
    });
  }
});

// ==========================================
// UPDATE TASK
// ==========================================

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid task ID.",
      });
    }

    const existingTask = await Task.findOne({
      _id: id,
      user: req.userId,
    });

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    const updates = {};

    if (typeof req.body.completed === "boolean") {
      updates.completed = req.body.completed;
    }

    if (
      typeof req.body.title === "string" &&
      req.body.title.trim()
    ) {
      if (req.body.title.trim().length > 150) {
        return res.status(400).json({
          message: "Task title cannot exceed 150 characters.",
        });
      }

      updates.title = req.body.title.trim();
    }

    if (req.body.description !== undefined) {
      if (typeof req.body.description !== "string") {
        return res.status(400).json({
          message: "Task description must be a string.",
        });
      }

      if (req.body.description.trim().length > 1000) {
        return res.status(400).json({
          message: "Task description cannot exceed 1000 characters.",
        });
      }

      updates.description = req.body.description.trim();
    }

    if (req.body.dueDate !== undefined) {
      if (
        typeof req.body.dueDate !== "string" ||
        Number.isNaN(Date.parse(req.body.dueDate))
      ) {
        return res.status(400).json({
          message: "Invalid due date.",
        });
      }

      updates.dueDate = req.body.dueDate;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid updates provided.",
      });
    }

    // Update MongoDB first.
    const task = await Task.findOneAndUpdate(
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

    // Synchronize with MySQL (queue retry if temporarily unavailable).
    const { synced } = await executeWithSyncQueue({
      label: `syncTaskToMySQL (update ${task._id})`,
      fn: () => syncTaskToMySQL(task),
      queueJob: {
        type: "task:upsert",
        entityId: task._id.toString(),
        payload: { userId: req.userId.toString() },
      },
    });

    // Create completion notification.
    if (
      updates.completed === true &&
      existingTask.completed !== true
    ) {
      await createNotification({
        io: req.app.get("io"),
        user: req.userId,
        category: "task",
        event: "task_completed",
        title: "Task completed!",
        message: `You completed "${task.title}". Great work!`,
        relatedId: task._id,
        target: `/dashboard?taskId=${task._id}`,
        metadata: {
          taskId: task._id.toString(),
        },
      });

      console.log(
        "Task completion notification created:",
        task._id
      );
    }

    res.json({
      ...task.toObject(),
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Update task error:", error.message);

    res.status(500).json({
      message: "Unable to update task.",
    });
  }
});

// ==========================================
// DELETE TASK
// ==========================================

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid task ID.",
      });
    }

    const existingTask = await Task.findOne({
      _id: id,
      user: req.userId,
    });

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    // Delete from MongoDB first (primary database).
    await Task.findOneAndDelete({
      _id: id,
      user: req.userId,
    });

    const taskSnapshot = {
      user: existingTask.user.toString(),
      title: existingTask.title,
      description: existingTask.description || "",
      dueDate: existingTask.dueDate,
      completed: existingTask.completed,
      createdAt: existingTask.createdAt,
    };

    // Mark MySQL record deleted (queue retry if temporarily unavailable).
    const { synced } = await executeWithSyncQueue({
      label: `markTaskDeletedInMySQL (${existingTask._id})`,
      fn: () =>
        markTaskDeletedInMySQL(
          existingTask._id,
          req.userId,
          taskSnapshot
        ),
      queueJob: {
        type: "task:delete",
        entityId: existingTask._id.toString(),
        payload: {
          userId: req.userId.toString(),
          taskSnapshot,
        },
      },
    });

    res.json({
      message: "Task deleted successfully.",
      syncStatus: synced ? "synced" : "pending",
    });
  } catch (error) {
    console.error("Delete task error:", error.message);

    res.status(500).json({
      message: "Unable to delete task.",
    });
  }
});

module.exports = router;