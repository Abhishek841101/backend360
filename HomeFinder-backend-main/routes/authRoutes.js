const express = require("express");
const router = express.Router();

const {
  register,
  login,
  getUsers,
  updateUser,
  deleteUser,
  assignLead,
  getLeads,
  getLeadsByUser,
  updateLeadStatus,
  assignTask,
  getMyTasks,
  updateTaskStatus
} = require("../controllers/authController");

// middleware (IMPORTANT FIX)
const protect = require("../middleware/auth");

// =========================
// AUTH ROUTES
// =========================
router.post("/register", register);
router.post("/login", login);
router.post("/assign", protect, assignTask);
router.get(
 "/my-tasks",
 protect,
 getMyTasks
);

// =========================
// USER ROUTES
// =========================
router.get("/users", getUsers);
router.put("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

// =========================
// LEAD ROUTES
// =========================
router.post("/assign-lead", assignLead);
router.get("/leads", getLeads);

// protected route (fix applied here)
router.get("/leads/my", protect, getLeadsByUser);
router.put("/leads/:id/status", updateLeadStatus);
router.put("/update-task-status/:id",updateTaskStatus);

module.exports = router;