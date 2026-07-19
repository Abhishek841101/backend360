const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },

  phoneNumber: {
    type: String,
    required: true,
  },

  email: {
    type: String,
    unique: true,
    required: true,
  },

  password: {
    type: String,
    required: true,
  },

  city: {
    type: String,
    default: "",
  }, // ✅ added city

  role: {
  type: String,
  enum: ["user", "client", "admin","employee"],
  default: "user",
},
});

module.exports = mongoose.model("User", userSchema);