export const downloadAccountCredentials = (rows = []) => {
  const created = rows.filter(
    (row) => row.status === "created" && row.temporaryPassword,
  );
  if (!created.length) return;
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const content = [
    ["email", "initial_password"],
    ...created.map((row) => [row.email, row.temporaryPassword]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "new-account-credentials.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
