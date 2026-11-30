
const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const Member = require("../Models/members");
// const authController = require("../Controllers/authController");


const allowedPlans = [
  "Beginner's Strength",
  "Muscle Builder",
  "Endurance Challenge",
];
//email sending route for forgot password
// router.post("/forgot-password", authController.forgotPassword);

//reset password route
// router.post("/reset-password/:token", authController.resetPassword);



// Return recent member accounts without exposing password hashes.
router.get("/", async (req, res) => {
  try {
    const memberQuery = Member.find()
      .select("fullname email gender selectedPlan createdAt")
      .sort({ _id: -1 });
    if (req.query.all !== "true") {
      memberQuery.limit(5);
    }

    const [members, total] = await Promise.all([
      memberQuery.lean(),
      Member.countDocuments(),
    ]);

    return res.status(200).json({
      total,
      members: members.map((member) => ({
        id: member._id,
        name: member.fullname,
        email: member.email,
        gender: member.gender,
        selectedPlan: member.selectedPlan || "",
        role: "Member",
        joinedAt: member.createdAt || member._id.getTimestamp(),
      })),
    });
  } catch (error) {
    console.error("Member list error:", error);
    return res.status(500).json({ message: "Failed to load members." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const member = await Member.findByIdAndDelete(req.params.id);
    if (!member) {
      return res.status(404).json({ message: "Member not found." });
    }

    return res.status(200).json({ message: "Member deleted successfully." });
  } catch (error) {
    console.error("Member deletion error:", error);
    return res.status(500).json({ message: "Failed to delete member." });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const fullname = req.body.fullname?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const gender = req.body.gender?.trim();
    const selectedPlan = req.body.selectedPlan?.trim();

    if (!fullname || !email || !gender) {
      return res.status(400).json({ message: "Name, email, and gender are required." });
    }

    if (selectedPlan && !allowedPlans.includes(selectedPlan)) {
      return res.status(400).json({ message: "Please select a valid fitness plan." });
    }

    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ message: "Member not found." });
    }

    const duplicateEmail = await Member.findOne({
      email: { $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      _id: { $ne: member._id },
    });
    if (duplicateEmail) {
      return res.status(409).json({ message: "A member with this email already exists." });
    }

    member.fullname = fullname;
    member.email = email;
    member.gender = gender;
    if (selectedPlan !== undefined) {
      member.selectedPlan = selectedPlan;
    }
    await member.save();

    return res.status(200).json({
      member: {
        id: member._id,
        name: member.fullname,
        email: member.email,
        gender: member.gender,
        selectedPlan: member.selectedPlan || "",
        role: "Member",
        joinedAt: member.createdAt || member._id.getTimestamp(),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A member with this email already exists." });
    }
    console.error("Member update error:", error);
    return res.status(500).json({ message: "Failed to update member profile." });
  }
});

// Create a new member
router.post("/", async (req, res) => {
  try {
    const fullname = req.body.fullname?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const gender = req.body.gender?.trim();
    const selectedPlan = req.body.selectedPlan?.trim() || "";

    // Validate fields
    if (!fullname || !email || !password || !gender) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    if (selectedPlan && !allowedPlans.includes(selectedPlan)) {
      return res.status(400).json({ message: "Please select a valid fitness plan." });
    }

    // Check duplicate email
    const existingMember = await Member.findOne({ email }).collation({ locale: "en", strength: 2 });

    if (existingMember) {
      return res.status(409).json({
        message: "Email already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create member
    const member = new Member({
      fullname,
      email,
      password: hashedPassword,
      gender,
      selectedPlan,
    });

    // Save to MongoDB
    await member.save();

    return res.status(201).json({
      message: "Member created successfully.",
      member: {
        id: member._id,
        name: member.fullname,
        email: member.email,
        gender: member.gender,
        selectedPlan: member.selectedPlan,
        role: "Member",
        joinedAt: member.createdAt || member._id.getTimestamp(),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A member with this email already exists." });
    }
    console.error("Member creation error:", error);

    res.status(500).json({
      message: "Failed to create member",
    });
  }
});


router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log("Login request received:", email);

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const member = await Member.findOne({
      email: email.trim(),
    }).collation({ locale: "en", strength: 2 });

    console.log(
      "Member found:",
      member ? member.email : "No matching member"
    );

    if (!member) {
      return res.status(404).json({
        message: "Member not found in database",
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      member.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    return res.status(200).json({
      message: "Login successful",
      member: {
        id: member._id,
        fullname: member.fullname,
        email: member.email,
        gender: member.gender,
        selectedPlan: member.selectedPlan,
      },
    });
  } catch (error) {
    console.error("Login API error:", error);

    return res.status(500).json({
      message: "Failed to login",
    });
  }
});

module.exports = router;
