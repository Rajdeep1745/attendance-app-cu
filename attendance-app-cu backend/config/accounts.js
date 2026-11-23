const DEFAULT_ACCOUNT_PASSWORD =
  process.env.DEFAULT_ACCOUNT_PASSWORD || "12345678";

if (
  DEFAULT_ACCOUNT_PASSWORD.length < 8 ||
  DEFAULT_ACCOUNT_PASSWORD.length > 128
) {
  throw new Error("DEFAULT_ACCOUNT_PASSWORD must contain 8 to 128 characters");
}

module.exports = { DEFAULT_ACCOUNT_PASSWORD };
