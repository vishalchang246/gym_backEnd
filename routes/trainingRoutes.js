const express = require("express");
const mongoose = require("mongoose");
const Member = require("../Models/members");
const WorkoutPlan = require("../Models/workoutPlans");
const TrainingSession = require("../Models/trainingSessions");

const router = express.Router();

const validMemberId = (id) => mongoose.Types.ObjectId.isValid(id);
const normalizeTrainerEmail = (email) => email?.trim().toLowerCase();

const memberSummary = (member) => member
  ? {
      id: member._id.toString(),
      name: member.fullname,
      email: member.email,
    }
  : {
      id: "",
      name: "Deleted member",
      email: "",
    };

const planResponse = (plan) => ({
  id: plan._id.toString(),
  title: plan.title,
  duration: plan.duration,
  description: plan.description,
  trainerName: plan.trainerName,
  trainerEmail: plan.trainerEmail,
  member: memberSummary(plan.member),
  createdAt: plan.createdAt,
});

const sessionResponse = (session) => ({
  id: session._id.toString(),
  title: session.title,
  startsAt: session.startsAt,
  durationMinutes: session.durationMinutes,
  notes: session.notes,
  trainerName: session.trainerName,
  trainerEmail: session.trainerEmail,
  member: memberSummary(session.member),
});

const findMember = async (memberId) => {
  if (!validMemberId(memberId)) {
    return null;
  }
  return Member.findById(memberId).select("fullname email").lean();
};

const getOwnerFilter = (query) => {
  if (query.memberId) {
    return validMemberId(query.memberId) ? { member: query.memberId } : null;
  }
  const trainerEmail = normalizeTrainerEmail(query.trainerEmail);
  return trainerEmail ? { trainerEmail } : null;
};

router.get("/workouts", async (req, res) => {
  const filter = getOwnerFilter(req.query);
  if (!filter) {
    return res.status(400).json({ message: "A valid member ID or trainer email is required." });
  }

  try {
    const plans = await WorkoutPlan.find(filter)
      .populate("member", "fullname email")
      .sort({ createdAt: -1 });
    return res.status(200).json({ plans: plans.map(planResponse) });
  } catch (error) {
    console.error("Workout plan list error:", error);
    return res.status(500).json({ message: "Failed to load workout plans." });
  }
});

router.post("/workouts", async (req, res) => {
  const memberId = req.body.memberId?.trim();
  const trainerName = req.body.trainerName?.trim();
  const trainerEmail = normalizeTrainerEmail(req.body.trainerEmail);
  const title = req.body.title?.trim();
  const duration = req.body.duration?.trim();
  const description = req.body.description?.trim();

  if (!memberId || !trainerName || !trainerEmail || !title || !duration || !description) {
    return res.status(400).json({ message: "Member, trainer, title, duration, and plan details are required." });
  }
  if (title.length > 100 || duration.length > 50 || description.length > 2000) {
    return res.status(400).json({ message: "Some workout plan fields exceed the allowed length." });
  }

  try {
    const member = await findMember(memberId);
    if (!member) {
      return res.status(404).json({ message: "Member not found." });
    }

    const plan = await WorkoutPlan.create({
      member: member._id,
      trainerName,
      trainerEmail,
      title,
      duration,
      description,
    });
    await plan.populate("member", "fullname email");
    return res.status(201).json({ plan: planResponse(plan) });
  } catch (error) {
    console.error("Workout plan creation error:", error);
    return res.status(500).json({ message: "Failed to create workout plan." });
  }
});

router.get("/sessions", async (req, res) => {
  const filter = getOwnerFilter(req.query);
  if (!filter) {
    return res.status(400).json({ message: "A valid member ID or trainer email is required." });
  }

  try {
    const sessions = await TrainingSession.find(filter)
      .populate("member", "fullname email")
      .sort({ startsAt: 1 });
    return res.status(200).json({ sessions: sessions.map(sessionResponse) });
  } catch (error) {
    console.error("Training session list error:", error);
    return res.status(500).json({ message: "Failed to load training sessions." });
  }
});

router.post("/sessions", async (req, res) => {
  const memberId = req.body.memberId?.trim();
  const trainerName = req.body.trainerName?.trim();
  const trainerEmail = normalizeTrainerEmail(req.body.trainerEmail);
  const title = req.body.title?.trim();
  const startsAt = new Date(req.body.startsAt);
  const durationMinutes = Number(req.body.durationMinutes);
  const notes = req.body.notes?.trim() || "";

  if (!memberId || !trainerName || !trainerEmail || !title || !req.body.startsAt) {
    return res.status(400).json({ message: "Member, trainer, session title, and start time are required." });
  }
  if (title.length > 100 || notes.length > 1000) {
    return res.status(400).json({ message: "Some session fields exceed the allowed length." });
  }
  if (Number.isNaN(startsAt.getTime())) {
    return res.status(400).json({ message: "Enter a valid session date and time." });
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 480) {
    return res.status(400).json({ message: "Session duration must be between 1 and 480 minutes." });
  }

  try {
    const member = await findMember(memberId);
    if (!member) {
      return res.status(404).json({ message: "Member not found." });
    }

    const session = await TrainingSession.create({
      member: member._id,
      trainerName,
      trainerEmail,
      title,
      startsAt,
      durationMinutes,
      notes,
    });
    await session.populate("member", "fullname email");
    return res.status(201).json({ session: sessionResponse(session) });
  } catch (error) {
    console.error("Training session creation error:", error);
    return res.status(500).json({ message: "Failed to schedule training session." });
  }
});

module.exports = router;
