export const readStoredJson = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
};
