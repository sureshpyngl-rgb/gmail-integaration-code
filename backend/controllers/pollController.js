import axios from "axios";
import User from "../models/User.js";
import Poll from "../models/Poll.js";
import sendEmail from "../utils/sendEmail.js";

// For Gmail AMP integration
const SOURCE_ORIGIN = process.env.VOTE_URL; // your React frontend
const ALLOW_ORIGIN = "http://localhost:8000"; // your backend

/* -------------------- IMAGE GENERATION -------------------- */
export const generateImage = async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: "A prompt is required to generate an image." });
  }
  if (!process.env.STABILITY_API_KEY) {
    return res.status(500).json({ error: "API key for image generation is not configured." });
  }

  try {
    const response = await axios.post(
      "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
      {
        text_prompts: [{ text: prompt }],
        cfg_scale: 7,
        height: 1024,
        width: 1024,
        samples: 1,
        steps: 30,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.STABILITY_API_KEY}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      }
    );

    const imageBase64 = response.data.artifacts[0].base64;
    const imageUrl = `data:image/png;base64,${imageBase64}`;

    res.status(200).json({ imageUrl });
  } catch (error) {
    console.error("Error generating image:", error.response?.data || error.message);
    res.status(500).json({ error: "Failed to generate image." });
  }
};

/* -------------------- POLL CRUD -------------------- */
export const createPoll = async (req, res) => {
  const { question, options, type, imageUrl, duration } = req.body;

  if (!question || !options?.length || !type) {
    return res.status(400).json({ error: "Missing required poll data." });
  }

  const finalDuration = duration || "24h";
  const now = new Date();
  const durationHours = parseInt(finalDuration.replace("h", ""));
  const expiresAt = new Date(now.getTime() + durationHours * 60 * 60 * 1000);

  try {
    const poll = new Poll({
      question,
      options: options.map((opt) => ({ text: opt })),
      type,
      imageUrl: imageUrl || null,
      expiresAt,
      author: req.user.id, // Assumes auth middleware
    });

    await poll.save();
    res.status(201).json({
      pollId: poll._id,
      question: poll.question,
      options: poll.options,
    });
  } catch (error) {
    console.error("Error creating poll:", error);
    res.status(500).json({ error: "Failed to save poll." });
  }
};

export const voteOnPoll = async (req, res) => {
  try {
    const { pollId } = req.params;
    const { optionId } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized. Please login to vote." });
    }

    const poll = await Poll.findOneAndUpdate(
      {
        _id: pollId,
        "options._id": optionId,
        votedBy: { $ne: userId },
      },
      {
        $inc: { "options.$.votes": 1 },
        $push: { votedBy: userId },
      },
      { new: true }
    );

    if (!poll) {
      return res.status(400).json({ error: "You have already voted on this poll." });
    }

    res.status(200).json(poll);
  } catch (error) {
    console.error("Error voting on poll:", error);
    res.status(500).json({ error: "Server error while voting." });
  }
};

export const getAllPolls = async (req, res) => {
  try {
    const polls = await Poll.find({}).sort({ createdAt: -1 });
    res.status(200).json(polls);
  } catch (error) {
    console.error("Error fetching polls:", error.message);
    res.status(500).json({ error: "Failed to fetch polls." });
  }
};

export const getLivePolls = async (req, res) => {
  try {
    const now = new Date();
    const polls = await Poll.find({ expiresAt: { $gt: now } }).sort({ createdAt: -1 });
    res.status(200).json(polls);
  } catch (error) {
    console.error("Error fetching live polls:", error.message);
    res.status(500).json({ error: "Failed to fetch live polls." });
  }
};

export const getPollById = async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.pollId);
    if (!poll) return res.status(404).json({ error: "Poll not found" });
    res.status(200).json(poll);
  } catch (error) {
    console.error("Error fetching poll:", error.message);
    res.status(500).json({ error: "Failed to fetch poll" });
  }
};

export const getMyPolls = async (req, res) => {
  try {
    const polls = await Poll.find({ author: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(polls);
  } catch (error) {
    console.error("Error fetching my polls:", error);
    res.status(500).json({ error: "Failed to fetch my polls." });
  }
};

export const getParticipatedPolls = async (req, res) => {
  try {
    const polls = await Poll.find({ votedBy: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(polls);
  } catch (error) {
    console.error("Error fetching participated polls:", error);
    res.status(500).json({ error: "Failed to fetch participated polls." });
  }
};

/* -------------------- GMAIL AMP POLLS -------------------- */
// ✅ sendPoll controller
export const sendPoll = async (req, res) => {
  try {
    const { userEmail, recipients, pollId } = req.body;

    // Find user
    const user = await User.findOne({ email: userEmail });
    if (!user) return res.status(404).send("User not found");

    // Fetch existing poll
    const poll = await Poll.findById(pollId);
    if (!poll) return res.status(404).send("Poll not found");

    // Extract valid emails
    const emails = recipients
      .map(r => (typeof r === "string" ? r : r.email))
      .filter(Boolean);

    if (emails.length === 0) return res.status(400).send("No valid recipient emails provided");

    // Send poll to each recipient
    await Promise.all(emails.map(email => sendEmail(user, email, poll)));

    res.send("✅ Poll sent via Gmail!");
  } catch (err) {
    console.error("Error in sendPoll:", err);
    res.status(500).send("❌ Error sending email");
  }
};


export const votePoll = async (req, res) => {
  const { pollId, opt } = req.body;

  try {
    const poll = await Poll.findById(pollId);
    if (!poll) return res.status(404).json({ msg: "Poll not found" });

    const option = poll.options.find((o) => o.text === opt);
    if (!option) return res.status(400).json({ msg: "Invalid option" });

    option.votes += 1;
    await poll.save();

    const total = poll.options.reduce((sum, o) => sum + o.votes, 0) || 1;
    const options = poll.options.map((o) => ({
      text: o.text,
      votes: o.votes,
      pct: Math.round((o.votes / total) * 100),
    }));

    res.set("Access-Control-Allow-Origin", "https://mail.google.com");
    res.set("AMP-Access-Control-Allow-Source-Origin", SOURCE_ORIGIN);
    res.set("Access-Control-Expose-Headers", "AMP-Access-Control-Allow-Source-Origin");

    res.json({ options });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
};

export const resultsPoll = async (req, res) => {
  const { pollId } = req.query;

  try {
    const poll = await Poll.findById(pollId);
    if (!poll) return res.status(404).json({ msg: "Poll not found" });

    const total = poll.options.reduce((sum, o) => sum + o.votes, 0) || 1;
    const options = poll.options.map((o) => ({
      text: o.text,
      votes: o.votes,
      pct: Math.round((o.votes / total) * 100),
    }));

    res.set("Access-Control-Allow-Origin", "https://mail.google.com");
    res.set("AMP-Access-Control-Allow-Source-Origin", SOURCE_ORIGIN);
    res.set("Access-Control-Expose-Headers", "AMP-Access-Control-Allow-Source-Origin");

    res.json({ options });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
};
