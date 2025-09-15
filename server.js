require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const User = require("./models/User");

const app = express();
const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB error:", err));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false
}));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect("/login");
  next();
}

app.get("/", (req, res) => {
  if (!req.session.userId) return res.redirect("/login");
  res.redirect("/dashboard");
});

app.get("/register", (req, res) => {
  res.render("register");
});

app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  try {
    const hashed = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashed });
    await user.save();
    res.redirect("/login");
  } catch (err) {
    console.error("Register error:", err);
    res.send("Error registering user.");
  }
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) return res.send("Invalid credentials");
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.send("Invalid credentials");
    req.session.userId = user._id;
    res.redirect("/dashboard");
  } catch (err) {
    console.error("Login error:", err);
    res.send("Login failed.");
  }
});

app.get("/dashboard", requireLogin, async (req, res) => {
  const user = await User.findById(req.session.userId);
  res.render("dashboard", { user });
});

app.post("/send-location", async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not logged in" });
    }

    const { lat, lng } = req.body;
    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ error: "Missing coordinates" });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.session.userId,
      { location: { lat, lng } },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "✅ Location saved", location: updatedUser.location });
  } catch (err) {
    console.error("Error saving location:", err);
    res.status(500).json({ error: "Failed to save location" });
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/login");
  });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
