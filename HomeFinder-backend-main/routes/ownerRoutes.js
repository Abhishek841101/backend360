
const express = require("express");
const router = express.Router();

const protect = require("../middleware/auth");
const isOwner = require("../middleware/isOwner");

const {
  getOwnerDashboard,
  getOwnerEmployees,
  getEmployeeLeads,
  getOwnerLeads,
  createOwnerEmployee,
} = require("../controllers/ownerController");

// =====================================
// OWNER DASHBOARD
// =====================================
router.get(
  "/dashboard",
  protect,
  isOwner,
  getOwnerDashboard
);

// =====================================
// OWNER EMPLOYEES
// =====================================
router.get(
  "/employees",
  protect,
  isOwner,
  getOwnerEmployees
);

// =====================================
// EMPLOYEE-WISE LEADS
// =====================================
router.get(
  "/employee/:id/leads",
  protect,
  isOwner,
  getEmployeeLeads
);

// =====================================
// ALL OWNER LEADS
// =====================================
router.get(
  "/leads",
  protect,
  isOwner,
  getOwnerLeads
);
router.post("/employees", protect, isOwner, createOwnerEmployee);
module.exports = router;
