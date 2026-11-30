const express = require("express");
const bcrypt = require("bcryptjs");
const Trainer = require("../Models/trainers");

const router = express.Router();

const trainerDetails = (trainer) => ({
  id: trainer._id.toString(),
  fullname: trainer.fullname,
  email: trainer.email,
  specialty: trainer.specialty,
});

router.get("/", async (req, res) => {
  try {
    const trainers = await Trainer.find()
      .select("fullname email specialty createdAt")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      trainers: trainers.map((trainer) => ({
        ...trainerDetails(trainer),
        createdAt: trainer.createdAt,
      })),
    });
  } catch (error) {
    console.error("Trainer list error:", error);
    return res.status(500).json({ message: "Failed to load trainers." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id).select(
      "fullname email specialty"
    );
    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found." });
    }

    return res.status(200).json({ trainer: trainerDetails(trainer) });
  } catch (error) {
    console.error("Trainer profile error:", error);
    return res.status(500).json({ message: "Failed to load trainer profile." });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const fullname = req.body.fullname?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const specialty = req.body.specialty?.trim();

    if (!fullname || !email || !specialty) {
      return res.status(400).json({ message: "Name, email, and specialty are required." });
    }

    const trainer = await Trainer.findById(req.params.id);
    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found." });
    }

    const duplicateEmail = await Trainer.findOne({
      email: { $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      _id: { $ne: trainer._id },
    });
    if (duplicateEmail) {
      return res.status(409).json({ message: "A trainer with this email already exists." });
    }

    trainer.fullname = fullname;
    trainer.email = email;
    trainer.specialty = specialty;
    await trainer.save();

    return res.status(200).json({ trainer: trainerDetails(trainer) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A trainer with this email already exists." });
    }
    console.error("Trainer update error:", error);
    return res.status(500).json({ message: "Failed to update trainer profile." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const trainer = await Trainer.findByIdAndDelete(req.params.id);
    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found." });
    }

    return res.status(200).json({ message: "Trainer deleted successfully." });
  } catch (error) {
    console.error("Trainer deletion error:", error);
    return res.status(500).json({ message: "Failed to delete trainer." });
  }
});

router.post("/", async (req, res) => {
  try {
    const fullname = req.body.fullname?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const specialty = req.body.specialty?.trim();

    if (!fullname || !email || !password || !specialty) {
      return res.status(400).json({ message: "All trainer fields are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must contain at least 6 characters." });
    }

    const existingTrainer = await Trainer.findOne({ email });
    if (existingTrainer) {
      return res.status(409).json({ message: "A trainer with this email already exists." });
    }

    const trainer = await Trainer.create({
      fullname,
      email,
      password: await bcrypt.hash(password, 10),
      specialty,
    });

    return res.status(201).json({
      message: "Trainer account created successfully.",
      trainer: trainerDetails(trainer),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A trainer with this email already exists." });
    }

    console.error("Trainer creation error:", error);
    return res.status(500).json({ message: "Failed to create trainer account." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const trainer = await Trainer.findOne({ email });
    if (!trainer || !(await bcrypt.compare(password, trainer.password))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    return res.status(200).json({
      message: "Login successful.",
      trainer: trainerDetails(trainer),
    });
  } catch (error) {
    console.error("Trainer login error:", error);
    return res.status(500).json({ message: "Failed to login." });
  }
});

module.exports = router;
