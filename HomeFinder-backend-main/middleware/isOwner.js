
module.exports = function (req, res, next) {
  console.log("🟢 IS OWNER MIDDLEWARE HIT");

  console.log("USER:", req.user);

  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (req.user.role !== "owner") {
    return res.status(403).json({
      success: false,
      message: "Owner access only",
    });
  }

  next();
};
