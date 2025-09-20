import { google } from "googleapis";
import User from "../models/User.js";

const oAuth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// --- Step 1: Login ---
const login = (req, res) => {
  const { pollId } = req.query; // get pollId from frontend

  const url = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/contacts.readonly",
      "openid",
      "email",
      "profile",
    ],
    state: pollId, // ✅ pass pollId via state
  });

  res.redirect(url);
};

// --- Step 2: Callback ---
const oauth2callback = async (req, res) => {
  try {
    const { code, state } = req.query; // ✅ state contains pollId
    const pollId = state;

    const { tokens } = await oAuth2Client.getToken(code);
    oAuth2Client.setCredentials(tokens);

    // get user profile...
    const oauth2 = google.oauth2({ version: "v2", auth: oAuth2Client });
    const { data } = await oauth2.userinfo.get();

    let user = await User.findOne({ email: data.email });
    console.log("🚀 ~ user:", user)
    if (!user) {
      user = new User({
        email: data.email,
        authProvider: "google",
      });
    }

    user.googleId = data.id;
    user.access_token = tokens.access_token;
    if (tokens.refresh_token) user.refresh_token = tokens.refresh_token;
    user.expiry_date = tokens.expiry_date;
    await user.save();

    // ✅ include pollId in redirect
    res.redirect(
      `http://localhost:5173/share?connectedEmail=${encodeURIComponent(
        data.email
      )}&pollId=${pollId}`
    );
  } catch (err) {
    console.error("OAuth error:", err);
    res.status(500).send("❌ Authentication failed");
  }
};

// --- Fetch Contacts ---
const getContacts = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.query.email });
    if (!user || !user.access_token) {
      return res.status(401).send("Unauthorized");
    }

    oAuth2Client.setCredentials({
      access_token: user.access_token,
      refresh_token: user.refresh_token,
      expiry_date: user.expiry_date,
    });

    // Refresh token if expired
    if (Date.now() > user.expiry_date) {
      const newToken = await oAuth2Client.refreshAccessToken();
      user.access_token = newToken.credentials.access_token;
      user.expiry_date = newToken.credentials.expiry_date;
      await user.save();
      oAuth2Client.setCredentials(newToken.credentials);
      console.log("🔄 Access token refreshed!");
    }

    const people = google.people({ version: "v1", auth: oAuth2Client });
    const response = await people.people.connections.list({
      resourceName: "people/me",
      personFields: "names,emailAddresses",
      pageSize: 200,
    });

    const contacts =
      response.data.connections?.map((c) => ({
        name: c.names?.[0]?.displayName || "",
        email: c.emailAddresses?.[0]?.value || "",
      })) || [];

    console.log("🚀 Contacts:", contacts);
    res.json({ contacts });
  } catch (err) {
    console.error("Error fetching contacts:", err);
    res.status(500).send("Failed to fetch contacts");
  }
};

export { login, oauth2callback, getContacts };
