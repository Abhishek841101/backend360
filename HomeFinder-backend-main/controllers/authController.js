const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Lead = require("../models/Lead");
const Task = require("../models/Task");

// =========================
// REGISTER
// =========================
exports.register = async (req, res) => {
  try {
    const { name, phoneNumber, email, password, city } = req.body;

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      phoneNumber,
      email,
      city,
      password: hash,
      role: "user",
    });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =========================
// LOGIN
// =========================
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Admin login (not recommended but kept as-is)
    if (email === "admin@gmail.com" && password === "123456") {
      const token = jwt.sign(
        { role: "admin" },
        process.env.JWT_SECRET || "secret123",
        { expiresIn: "7d" }
      );

      return res.json({
        success: true,
        message: "Admin login successful",
        token,
        user: {
          email,
          role: "admin",
        },
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Wrong password",
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || "secret123",
      { expiresIn: "7d" }
    );

    res.json({
      success: true,
      token,
      user,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =========================
// GET USERS
// =========================
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select("-password");

    res.json({
      success: true,
      users,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =========================
// UPDATE USER
// =========================

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    const allowedUpdates = {
      name: req.body.name,
      phoneNumber: req.body.phoneNumber,
      email: req.body.email,
      city: req.body.city,
      role: req.body.role, // ✅ ADD THIS LINE
    };

    const updatedUser = await User.findByIdAndUpdate(
      id,
      allowedUpdates,
      {
        new: true,
      }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: "User updated successfully",
      user: updatedUser,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};
// =========================
// DELETE USER
// =========================
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByIdAndDelete(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =========================
// ASSIGN LEAD
// =========================
exports.assignLead = async (req, res) => {
  try {
    const { name, phoneNumber, email, budget, assignedTo } = req.body;

    if (!name || !phoneNumber || !assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Name, phoneNumber and assignedTo are required",
      });
    }

    const lead = await Lead.create({
      name,
      phoneNumber,
      email,
      budget,
      assignedTo,
      status: "New",
      remarks: [],
    });

    return res.status(201).json({
      success: true,
      message: "Lead created successfully",
      lead,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};   

// =========================
// GET ALL LEADS
// =========================
exports.getLeads = async (req, res) => {
  try {
    const leads = await Lead.find()
      .populate("assignedTo", "name email phoneNumber")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      leads,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =========================
// GET LEADS BY USER
// =========================

exports.getLeadsByUser = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const userId = req.user._id || req.user.id;

    const leads = await Lead.find({ assignedTo: userId });

    return res.json({
      success: true,
      leads,
    });
  } catch (err) {
    console.log("GET LEADS ERROR:", err);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};   
exports.updateLeadStatus = async (req, res) => {
  try {
    const { status, remark } = req.body;

    console.log("BODY vghl:", req.body);

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    // ensure remarks array exists
    if (!lead.remarks) {
      lead.remarks = [];
    }

    if (status) {
      lead.status = status;
    }

    if (remark && remark.trim() !== "") {
      lead.remarks.push({
        text: remark,
        status: status || lead.status,
      });
    }

    await lead.save();

    return res.status(200).json({
      success: true,
      message: "Lead updated successfully",
      lead,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};



// =========================
// ASSIGN TASK
// =========================

exports.assignTask = async (req, res) => { 

      console.log("ASSIGN TASK  1 step:");

  try {

    const {
      employeeId,
      title,
      description,
      priority,
      dueDate,
      estimatedTime,
      timeUnit,
    } = req.body;


    if (
      !employeeId ||
      !title ||
      !description ||
      !dueDate ||
      !estimatedTime
    ) {
      return res.status(400).json({
        success: false,
        message: "All task fields are required",
      });
    }


    const employee = await User.findById(employeeId);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }


    const task = await Task.create({
      employeeId,
      title,
      description,
      priority,
      dueDate,
      estimatedTime,
      timeUnit,
      status: "Pending",
    });

        console.log("vishal leads :");


    return res.status(201).json({
      success: true,
      message: "Task assigned  vishal successfully",
      task,
    });


  } catch (err) {

    console.log("ASSIGN TASK ERROR:", err);

    return res.status(500).json({
      success: false,
      message: err.message,
    });

  }
};





exports.getMyTasks = async(req,res)=>{

 try{


   const employeeId = req.user.id;


   const tasks = await Task.find({
     employeeId: employeeId
   })
   .sort({
     createdAt:-1
   });



   res.json({

     success:true,
     tasks

   });


 }catch(err){

   res.status(500).json({

     success:false,
     message:err.message

   });

 }

};



exports.updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatus = [
      "Pending",
      "In Progress",
      "Completed",
    ];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        message: "Invalid status",
      });
    }


    const task = await Task.findById(req.params.id);


    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }


    // Update status
    task.status = status;

    await task.save();


    res.status(200).json({
      success: true,
      message: "Task status updated successfully",
      task,
    });


  } catch (error) {

    res.status(500).json({
      message: error.message,
    });

  }
};

// IMPORTANT FIX: ensure everything is exported properly
module.exports = {
  register: exports.register,
  login: exports.login,
  getUsers: exports.getUsers,
  updateUser: exports.updateUser,
  deleteUser: exports.deleteUser,
  assignLead: exports.assignLead,
  getLeads: exports.getLeads,
  getLeadsByUser: exports.getLeadsByUser,
  updateLeadStatus: exports.updateLeadStatus,
  assignTask: exports.assignTask,
  getMyTasks: exports.getMyTasks,
  updateTaskStatus: exports.updateTaskStatus,
};