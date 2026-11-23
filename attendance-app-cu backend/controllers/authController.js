const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is missing");

// Public account creation is deliberately unavailable; only admin imports create accounts.
exports.signup = (_req, res) =>
  res.status(403).json({
    error: "Signup is closed. Contact your administrator for an account.",
  });

// =========================================================
// LOGIN
// =========================================================

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    password.length > 128
  ) {
    return res
      .status(400)
      .json({ error: "A valid email and password are required" });
  }
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !password) {
    return res.status(400).json({
      error: "Email and password are required",
    });
  }

  try {
    const result = await db.query(
      `
          SELECT
            id,
            name,
            email,
            password,
            role,
            avatar
          FROM users
          WHERE email = $1
        `,
      [normalizedEmail],
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
      },
      JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );

    return res.json({
      token,

      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);

    return res.status(500).json({
      error: "Failed to login",
    });
  }
};
