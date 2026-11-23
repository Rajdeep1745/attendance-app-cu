const jwt = require("jsonwebtoken");
const db = require("../config/db");
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is missing");

module.exports = async function (req, res, next) {
  const header = req.header("Authorization") || "";
  const token = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : header.trim();
  if (!token) return res.status(401).json({ error: "No token, access denied" });
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
  if (decoded.role === "admin" && decoded.id === "admin") {
    req.user = decoded;
    return next();
  }
  try {
    const result = await db.query("SELECT role FROM users WHERE id = $1", [
      decoded.id,
    ]);
    const user = result.rows[0];
    if (!user || user.role !== decoded.role) {
      return res
        .status(401)
        .json({ error: "Your session has expired. Please sign in again." });
    }
    req.user = decoded;
    next();
  } catch (error) {
    next(error);
  }
};
