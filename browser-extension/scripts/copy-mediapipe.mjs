import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const extensionRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageRoot = path.join(extensionRoot, "node_modules", "@mediapipe", "tasks-vision");
const vendorRoot = path.join(extensionRoot, "vendor");

await mkdir(vendorRoot, { recursive: true });
await cp(
  path.join(packageRoot, "vision_bundle.mjs"),
  path.join(vendorRoot, "vision_bundle.mjs"),
  { force: true }
);
await cp(
  path.join(packageRoot, "wasm"),
  path.join(vendorRoot, "wasm"),
  { recursive: true, force: true }
);
