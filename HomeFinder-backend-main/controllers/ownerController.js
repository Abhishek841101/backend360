
const mongoose = require("mongoose");
const User = require("../models/User");
const Lead = require("../models/Lead");
const bcrypt = require("bcryptjs");

// =====================================
// OWNER AUTH CHECK
// =====================================
const checkOwner = (req, res) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
    return null;
  }

  if (req.user.role !== "owner") {
    res.status(403).json({
      success: false,
      message: "Owner access only",
    });
    return null;
  }

  const ownerId = req.user.id || req.user._id;

  if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
    res.status(401).json({
      success: false,
      message: "Invalid Owner ID",
    });
    return null;
  }

  return new mongoose.Types.ObjectId(ownerId);
};

// =====================================
// 1. OWNER DASHBOARD
// =====================================
exports.getOwnerDashboard = async (req, res) => {
  try {
    const ownerId = checkOwner(req, res);
    if (!ownerId) return;

    const employees = await User.find({
      role: "employee",
      ownerId,
    }).select("-password");

    const employeeIds = employees.map((emp) => emp._id);

    const leads = await Lead.find({
      assignedTo: { $in: employeeIds },
    })
      .populate("assignedTo", "name email phoneNumber")
      .sort({ updatedAt: -1 });

    const totalLeads = leads.length;

    const paymentDone = leads.filter(
      (lead) => lead.status === "Payment Done"
    ).length;

    const pendingLeads = totalLeads - paymentDone;

    const followUps = leads.filter(
      (lead) => lead.status === "Callback"
    ).length;

    const newLeads = leads.filter(
      (lead) => lead.status === "New"
    ).length;

    // Status-wise report
    const statusReport = {};

    leads.forEach((lead) => {
      statusReport[lead.status] =
        (statusReport[lead.status] || 0) + 1;
    });

    // Employee-wise report
    const employeeReport = employees.map((employee) => {
      const employeeLeads = leads.filter(
        (lead) =>
          lead.assignedTo &&
          lead.assignedTo._id.toString() === employee._id.toString()
      );

      const total = employeeLeads.length;

      const completed = employeeLeads.filter(
        (lead) => lead.status === "Payment Done"
      ).length;

      const callback = employeeLeads.filter(
        (lead) => lead.status === "Callback"
      ).length;

      return {
        employeeId: employee._id,
        name: employee.name,
        email: employee.email,
        phoneNumber: employee.phoneNumber,

        totalLeads: total,

        newLeads: employeeLeads.filter(
          (lead) => lead.status === "New"
        ).length,

        pendingLeads: total - completed,
        followUps: callback,
        completedLeads: completed,
      };
    });

    const recentUpdates = leads.slice(0, 10);

    return res.status(200).json({
      success: true,
      message: "Owner dashboard fetched successfully",

      dashboard: {
        totalEmployees: employees.length,
        totalLeads,
        pendingLeads,
        completedLeads: paymentDone,
        followUps,
        newLeads,
        statusReport,
        employeeReport,
        recentUpdates,
      },
    });
  } catch (error) {
    console.error("OWNER DASHBOARD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =====================================
// 2. GET OWNER EMPLOYEES
// =====================================
exports.getOwnerEmployees = async (req, res) => {
  try {
    const ownerId = checkOwner(req, res);
    if (!ownerId) return;

    const employees = await User.find({
      role: "employee",
      ownerId,
    })
      .select("-password")
      .sort({ createdAt: -1 });

    const employeeIds = employees.map((emp) => emp._id);

    const report = await Lead.aggregate([
      {
        $match: {
          assignedTo: { $in: employeeIds },
        },
      },
      {
        $group: {
          _id: "$assignedTo",
          totalLeads: { $sum: 1 },

          completedLeads: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Payment Done"] },
                1,
                0,
              ],
            },
          },

          followUps: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Callback"] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const reportMap = new Map(
      report.map((item) => [
        item._id.toString(),
        item,
      ])
    );

    const employeeData = employees.map((employee) => {
      const stats = reportMap.get(employee._id.toString());

      const total = stats?.totalLeads || 0;
      const completed = stats?.completedLeads || 0;

      return {
        ...employee.toObject(),
        totalLeads: total,
        completedLeads: completed,
        pendingLeads: total - completed,
        followUps: stats?.followUps || 0,
      };
    });

    return res.status(200).json({
      success: true,
      totalEmployees: employeeData.length,
      employees: employeeData,
    });
  } catch (error) {
    console.error("OWNER EMPLOYEES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =====================================
// 3. GET PARTICULAR EMPLOYEE LEADS
// =====================================
exports.getEmployeeLeads = async (req, res) => {
  try {
    const ownerId = checkOwner(req, res);
    if (!ownerId) return;

    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Employee ID",
      });
    }

    // Verify employee belongs to logged-in owner
    const employee = await User.findOne({
      _id: id,
      role: "employee",
      ownerId,
    }).select("-password");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found under this Owner",
      });
    }

    const leads = await Lead.find({
      assignedTo: employee._id,
    })
      .populate("assignedTo", "name email phoneNumber")
      .sort({ updatedAt: -1 });

    const totalLeads = leads.length;

    const completedLeads = leads.filter(
      (lead) => lead.status === "Payment Done"
    ).length;

    const followUps = leads.filter(
      (lead) => lead.status === "Callback"
    ).length;

    return res.status(200).json({
      success: true,

      employee: {
        id: employee._id,
        name: employee.name,
        email: employee.email,
        phoneNumber: employee.phoneNumber,
      },

      report: {
        totalLeads,
        completedLeads,
        pendingLeads: totalLeads - completedLeads,
        followUps,
      },

      leads,
    });
  } catch (error) {
    console.error("EMPLOYEE LEADS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =====================================
// 4. GET ALL OWNER LEADS
// =====================================
exports.getOwnerLeads = async (req, res) => {
  try {
    const ownerId = checkOwner(req, res);
    if (!ownerId) return;

    const employees = await User.find({
      role: "employee",
      ownerId,
    }).select("_id");

    const employeeIds = employees.map((emp) => emp._id);

    const leads = await Lead.find({
      assignedTo: { $in: employeeIds },
    })
      .populate("assignedTo", "name email phoneNumber")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      totalLeads: leads.length,
      leads,
    });
  } catch (error) {
    console.error("OWNER LEADS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =====================================
// 5. CREATE EMPLOYEE BY OWNER
// =====================================
exports.createOwnerEmployee = async (req, res) => {
  try {
    const ownerId = checkOwner(req, res);
    if (!ownerId) return;

    const {
      name,
      phoneNumber,
      email,
      password,
      city,
    } = req.body;

    if (!name || !phoneNumber || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, phoneNumber, email and password are required",
      });
    }

    if (
      typeof name !== "string" ||
      typeof phoneNumber !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid input data",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const employee = await User.create({
      name: name.trim(),
      phoneNumber: phoneNumber.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      city: city || "",
      role: "employee",
      ownerId,
    });

    return res.status(201).json({
      success: true,
      message: "Employee created successfully",

      employee: {
        _id: employee._id,
        name: employee.name,
        phoneNumber: employee.phoneNumber,
        email: employee.email,
        city: employee.city,
        role: employee.role,
        ownerId: employee.ownerId,
      },
    });
  } catch (error) {
    console.error("CREATE EMPLOYEE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
