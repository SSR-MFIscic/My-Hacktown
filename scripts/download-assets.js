import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync, readdirSync, renameSync } from "fs";
import { join, extname } from "path";

const ASSETS_DIR = "src/frontend/assets";
const MARKER = `${ASSETS_DIR}/.downloaded`;

const FOLDERS = [
  { id: "1b_qpf62v5b7vf5Q-LF4piPfSVjZwacGv", name: "PODCAST" },
  { id: "10TmoE2kjuZ2Oak8J_HdMjOHAGtuxnpre",  name: "images"  },
  { id: "1zSqw4BKS0H0aqVhugvGy0u1LSCl9N3CU",  name: "extra"   },
  { id: "13a2MW5UmXcwxAxxtmWj2P_tR98YSnihp",  name: "audio-objects" },
];

if (existsSync(MARKER)) {
  console.log("✅ Assets already downloaded, skipping.");
  process.exit(0);
}

console.log("📥 Downloading assets from Google Drive...\n");
mkdirSync(ASSETS_DIR, { recursive: true });

for (const folder of FOLDERS) {
  console.log(`📦 ${folder.name}`);
  try {
    execSync(
      `gdown --folder "https://drive.google.com/drive/folders/${folder.id}" --output "${ASSETS_DIR}" --no-check-certificate`,
      { stdio: "inherit" }
    );
    console.log(`✅ Done\n`);
  } catch (err) {
    console.warn(`⚠️  Some files in ${folder.name} failed to download — continuing anyway`);
  }
}

// ── Flatten subfolders into ASSETS_DIR ────────────────────────────────────
function flattenDir(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      flattenDir(fullPath);
      for (const file of readdirSync(fullPath, { withFileTypes: true })) {
        if (file.isFile()) renameSync(join(fullPath, file.name), join(ASSETS_DIR, file.name));
      }
      try { execSync(`rmdir "${fullPath}"`); } catch {}
    }
  }
}
flattenDir(ASSETS_DIR);

// ── Normalize extensions to lowercase ─────────────────────────────────────
const EXT_MAP = { ".PNG": ".png", ".JPG": ".jpg", ".JPEG": ".jpeg", ".MOV": ".mov", ".MP4": ".mp4", ".M4A": ".m4a" };
for (const file of readdirSync(ASSETS_DIR, { withFileTypes: true })) {
  if (!file.isFile()) continue;
  const ext = extname(file.name);
  const lower = EXT_MAP[ext];
  if (lower) {
    const oldPath = join(ASSETS_DIR, file.name);
    const newPath = join(ASSETS_DIR, file.name.slice(0, -ext.length) + lower);
    if (oldPath !== newPath) {
      if (existsSync(newPath)) execSync(`rm "${oldPath}"`);
      else renameSync(oldPath, newPath);
    }
  }
}

writeFileSync(MARKER, new Date().toISOString());
console.log("✅ All assets ready.");
