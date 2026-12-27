import schema from "./schema.sql";
import { openDatabase } from "./database.js";
import { perform } from "./actions.js";

const STORAGE_KEY = "little-netizen:database:v1";
let database;
let canPersist = true;
function warn() {
  canPersist = false;
  document.querySelector("#storage-warning").hidden = false;
}

function encode(bytes) {
  // 分块转换，避免在历史记录较多时超过函数参数数量限制。
  const parts = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(parts.join(""));
}
export async function initialize() {
  let stored;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    warn();
  }
  if (stored) {
    try {
      const bytes = Uint8Array.from(atob(stored), (c) => c.charCodeAt(0));
      database = await openDatabase(schema, bytes);
      database.one("SELECT COUNT(*) AS count FROM people");
      return;
    } catch {
      // 不覆盖无法读取的旧记录。本次练习可以在内存中继续。
      warn();
    }
  }
  database = await openDatabase(schema);
}

export async function runAction(action, args = {}) {
  const result = perform(database, action, args);
  if (canPersist) {
    try {
      database.flush((bytes) =>
        localStorage.setItem(STORAGE_KEY, encode(bytes)),
      );
    } catch {
      warn();
    }
  }
  return result;
}
