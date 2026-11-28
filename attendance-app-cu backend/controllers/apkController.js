const fs = require("node:fs/promises");
const path = require("node:path");

const apkDirectory = path.resolve(
  process.env.APK_DIRECTORY || path.join(__dirname, "../../public/apk"),
);
const versionedApkPattern = /^Attendify-(\d+)\.(\d+)\.(\d+)\+(\d+)\.apk$/i;

async function findLatestApk() {
  let entries;

  try {
    entries = await fs.readdir(apkDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }

  const candidates = await Promise.all(
    entries
      .filter(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".apk"),
      )
      .map(async (entry) => {
        const filePath = path.join(apkDirectory, entry.name);
        const { mtimeMs } = await fs.stat(filePath);
        const version = entry.name.match(versionedApkPattern);

        return {
          filePath,
          fileName: entry.name,
          buildNumber: version ? Number(version[4]) : null,
          versionName: version ? `${version[1]}.${version[2]}.${version[3]}` : null,
          mtimeMs,
        };
      }),
  );

  candidates.sort((left, right) => {
    if (left.buildNumber !== null && right.buildNumber !== null) {
      return right.buildNumber - left.buildNumber || right.mtimeMs - left.mtimeMs;
    }
    if (left.buildNumber !== null) return -1;
    if (right.buildNumber !== null) return 1;
    return right.mtimeMs - left.mtimeMs;
  });

  return candidates[0] || null;
}

exports.getLatestApk = async (_req, res, next) => {
  try {
    const apk = await findLatestApk();
    if (!apk) {
      return res.status(404).json({ error: "No Android APK is available yet." });
    }

    return res.json({
      fileName: apk.fileName,
      version: apk.versionName ? `${apk.versionName}+${apk.buildNumber}` : null,
    });
  } catch (error) {
    return next(error);
  }
};

exports.downloadLatestApk = async (_req, res, next) => {
  try {
    const apk = await findLatestApk();
    if (!apk) {
      return res.status(404).json({ error: "No Android APK is available yet." });
    }

    res.download(
      apk.filePath,
      apk.fileName,
      { headers: { "Cache-Control": "no-store" } },
      (error) => {
        if (error && !res.headersSent) next(error);
      },
    );
  } catch (error) {
    next(error);
  }
};
