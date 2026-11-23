const fail = (message, status = 400) => {
  const error = new Error(message);
  error.statusCode = status;
  throw error;
};

const isDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

const isUuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const isThreshold = (value) =>
  Number.isInteger(value) && value >= 0 && value <= 100;

module.exports = { fail, isDate, isUuid, isThreshold };
