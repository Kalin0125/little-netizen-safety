// sql.js 使用纯 JavaScript 版 SQLite，双击文件时也无需下载 WASM。
import initSqlJs from "sql.js/dist/sql-asm.js";

export async function openDatabase(schema, saved = null) {
  const SQL = await initSqlJs();
  const db = saved ? new SQL.Database(saved) : new SQL.Database();
  if (!saved) db.run(schema);
  let dirty = false;

  // 读取旧记录时只更新内置班级的旧标题，保留用户自定义的班名和全部学习数据。
  if (saved) {
    const room = many(
      "SELECT id,name FROM rooms WHERE id IN (SELECT room FROM members WHERE uid LIKE 'example:%')",
    )[0];
    if (room && /^五年级一班\s*[（(]\s*演\s*示\s*[）)]$/.test(room.name)) {
      run("UPDATE rooms SET name=? WHERE id=?", "五年级一班", room.id);
    }
  }

  function many(sql, ...args) {
    const rows = [];
    const query = db.prepare(sql);
    try {
      query.bind(args);
      while (query.step()) rows.push(query.getAsObject());
      return rows;
    } finally {
      query.free();
    }
  }

  function run(sql, ...args) {
    db.run(sql, args);
    dirty = true;
  }

  // 批量写入时使用事务，避免只保存了一部分班级成员或入班信息。
  function batch(statements) {
    db.run("BEGIN");
    try {
      for (const [sql, ...args] of statements) db.run(sql, args);
      db.run("COMMIT");
      dirty = true;
    } catch (error) {
      db.run("ROLLBACK");
      throw error;
    }
  }

  return {
    many,
    one: (sql, ...args) => many(sql, ...args)[0] ?? null,
    run,
    batch,
    close: () => db.close(),
    snapshot: () => db.export(),
    flush(save) {
      if (!dirty) return;
      save(db.export());
      dirty = false;
    },
  };
}
