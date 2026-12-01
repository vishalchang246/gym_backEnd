
const express = require("express");
const dotenv = require("dotenv");
const connectDB = require("./database");
const dns = require("dns");
const rateLimit = require("express-rate-limit");
const memberRoutes = require("./routes/memberRoutes");
const trainerRoutes = require("./routes/trainerRoutes");
const trainingRoutes = require("./routes/trainingRoutes");
const contactRoutes = require("./routes/contactRoutes");
const moongose = require("mongoose");

dotenv.config();

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const app = express();

app.use(express.json());

app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));

// Allow requests from your React frontend
const cors = require("cors");
app.use(cors());

connectDB();

app.use("/api/members", memberRoutes);
app.use("/api/trainers", trainerRoutes);
app.use("/api/training", trainingRoutes);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/contact", contactRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
