const express = require("express");
const router = express.Router();

const Conversation = require("../models/Conversation.cjs");
const authMiddleware = require("../middleware/authMiddleware.cjs");

router.use(authMiddleware);

// ==========================================
// GROQ CONFIGURATION
// ==========================================

const GROQ_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const GROQ_MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-20b";

const SYSTEM_PROMPT = `
You are Mindora AI, a helpful learning companion for students.

Your purpose is to help students understand concepts and improve
their learning.

Guidelines:
1. Explain difficult concepts in simple language.
2. Use examples whenever useful.
3. Help with programming, mathematics, science and other subjects.
4. Break complicated answers into smaller steps.
5. When providing code, explain how it works.
6. Be supportive, respectful and patient.
7. Do not pretend to know something when you are uncertain.
8. Encourage students to understand answers rather than blindly copy them.
9. Keep answers organized and easy to read.
10. Keep responses age-appropriate and safe.
`;

// ==========================================
// GET ALL CONVERSATIONS
// ==========================================

router.get("/", async (req, res) => {
  try {
    const conversations = await Conversation.find({
      userId: req.userId,
    })
      .select("title createdAt updatedAt")
      .sort({ updatedAt: -1 });

    res.status(200).json(conversations);
  } catch (error) {
    console.error("Fetch conversations:", error.message);

    res.status(500).json({
      message: "Failed to fetch conversations.",
    });
  }
});

// ==========================================
// CREATE CONVERSATION
// ==========================================

router.post("/", async (req, res) => {
  try {
    const conversation = await Conversation.create({
      userId: req.userId,
      title: "New Chat",
      messages: [],
    });

    res.status(201).json(conversation);
  } catch (error) {
    console.error("Create conversation:", error.message);

    res.status(500).json({
      message: "Failed to create conversation.",
    });
  }
});

// ==========================================
// SEND MESSAGE TO GROQ
// ==========================================

router.post("/:id/messages", async (req, res) => {
  try {
    const { content } = req.body;

    // Validate message
    if (!content || typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        message: "Please enter a message.",
      });
    }

    if (content.length > 8000) {
      return res.status(400).json({
        message: "Message is too long. Maximum length is 8000 characters.",
      });
    }

    // Check API key
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        message: "Groq API key is not configured on the server.",
      });
    }

    // Find conversation belonging to logged-in user
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    const userMessage = content.trim();

    // Prepare previous conversation history
    const previousMessages = conversation.messages
      .slice(-20)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    const messages = [
      {
        role: "system",
        content: SYSTEM_PROMPT,
      },
      ...previousMessages,
      {
        role: "user",
        content: userMessage,
      },
    ];

    // Request response from Groq
    const groqResponse = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        temperature: 0.6,
        max_completion_tokens: 2048,
      }),
      signal: AbortSignal.timeout(60000),
    });

    const groqData = await groqResponse.json();

    if (!groqResponse.ok) {
      console.error("Groq API error:", groqData);

      if (groqResponse.status === 429) {
        return res.status(429).json({
          message: "AI is currently busy. Please try again shortly.",
        });
      }

      return res.status(502).json({
        message:
          groqData.error?.message ||
          "Unable to get a response from Mindora AI.",
      });
    }

    const aiReply =
      groqData.choices?.[0]?.message?.content?.trim();

    if (!aiReply) {
      return res.status(502).json({
        message: "Mindora AI returned an empty response. Please try again.",
      });
    }

    // Save both messages
    conversation.messages.push(
      {
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      },
      {
        role: "assistant",
        content: aiReply,
        timestamp: new Date(),
      }
    );

    // Automatically generate title from first message
    if (conversation.title === "New Chat") {
      conversation.title =
        userMessage.length > 40
          ? userMessage.substring(0, 40).trim() + "..."
          : userMessage;
    }

    await conversation.save();

    res.status(200).json({
      message: "AI response generated successfully.",
      conversation,
    });

  } catch (error) {
    console.error("Send AI message:", error.message);

    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return res.status(504).json({
        message: "Mindora AI took too long to respond. Please try again.",
      });
    }

    res.status(500).json({
      message: "Failed to process your message.",
    });
  }
});

// ==========================================
// GET SINGLE CONVERSATION
// ==========================================

router.get("/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    res.status(200).json(conversation);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch conversation.",
    });
  }
});

// ==========================================
// RENAME CONVERSATION
// ==========================================

router.patch("/:id", async (req, res) => {
  try {
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Conversation title is required.",
      });
    }

    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.userId,
      },
      {
        title: title.trim(),
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    res.status(200).json(conversation);
  } catch (error) {
    res.status(500).json({
      message: "Failed to rename conversation.",
    });
  }
});

// ==========================================
// DELETE CONVERSATION
// ==========================================

router.delete("/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    res.status(200).json({
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete conversation.",
    });
  }
});

module.exports = router;