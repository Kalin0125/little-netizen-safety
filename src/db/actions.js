import { defaults } from "../data/library.js";
import { themes, scenes } from "../data/lessons.js";

function check(ok, message = "请检查填写的内容") {
  if (!ok) throw new Error(message);
}
const str = (v, n = 80) => {
  check(
    typeof v === "string" && v.trim().length > 0 && v.trim().length <= n,
    "请把必填项填写完整，并检查字数。",
  );
  return v.trim();
};
const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(12)),
    (n) => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[n % 32],
  ).join("");

// 每个浏览器使用一个教师身份和一个学生身份，所有练习数据保存在本机。
const owner = "teacher";
const learner = "student";
const teacherActions = new Set([
  "office",
  "create",
  "updateRoom",
  "member",
  "history",
  "save",
  "status",
]);

export function perform(db, key, b = {}) {
  const { one, many, run, batch } = db;
  const stmt = (sql, ...values) => [sql, ...values];
  const now = Date.now();
  const uid = teacherActions.has(key) ? owner : learner;
  const board = Boolean(b.teacherView);

  // 首次进入工作台时建立练习班，预置的记录用于练习查看成绩和审核入班申请。
  function prepareClass() {
    if (one("SELECT uid FROM people WHERE uid=?", owner)) return;
    const room = "practice-room";
    const queries = [
      stmt(
        "INSERT OR IGNORE INTO people(uid,nickname,teacher) VALUES(?,?,1)",
        owner,
        "林老师",
      ),
      stmt(
        "INSERT OR IGNORE INTO people(uid,nickname,teacher) VALUES(?,?,0)",
        learner,
        "小禾",
      ),
      stmt(
        "INSERT OR IGNORE INTO rooms(id,owner,name,code,expires,enabled,created) VALUES(?,?,?,?,?,1,?)",
        room,
        owner,
        "五年级一班",
        code(),
        now + 30 * 86400000,
        now,
      ),
      stmt(
        "INSERT OR IGNORE INTO members(room,uid,state,changed) VALUES(?,?,'accepted',?)",
        room,
        learner,
        now,
      ),
    ];
    const bank = defaults.filter((x) => x.kind === "question");
    for (const [i, nick] of ["星星", "小树", "小溪", "橘子"].entries()) {
      const who = "example:" + i;
      queries.push(
        stmt(
          "INSERT OR IGNORE INTO people(uid,nickname,teacher) VALUES(?,?,0)",
          who,
          nick,
        ),
        stmt(
          "INSERT OR IGNORE INTO members(room,uid,state,changed) VALUES(?,?,?,?)",
          room,
          who,
          i === 3 ? "pending" : "accepted",
          now - (i + 1) * 3600000,
        ),
      );
      if (i === 3) continue;
      for (let j = 0; j <= i; j++) {
        const at = now - (i + j + 1) * 7200000;
        const details = bank
          .slice(3 * (i + j), 3 * (i + j) + 5)
          .map((x, k) => ({
            ...x,
            pick:
              k < (i + j) % 3 ? (x.answer + 1) % x.options.length : x.answer,
          }));
        queries.push(
          stmt(
            "INSERT OR IGNORE INTO attempts(id,uid,title,score,details,created) VALUES(?,?,?,?,?,?)",
            who + ":" + j,
            who,
            "综合练习",
            details.filter((x) => x.answer === x.pick).length * 20,
            JSON.stringify(details),
            at,
          ),
        );
        queries.push(
          stmt(
            "INSERT OR IGNORE INTO studied(uid,item,created) VALUES(?,?,?)",
            who,
            "l" + (i + j),
            at,
          ),
        );
      }
    }
    batch(queries);
  }

  // 合并内置课程和教师在本机保存的修改，保留已下架和删除的状态。
  function materials() {
    const pool = new Map(defaults.map((x) => [x.id, x]));
    for (const row of many(
      "SELECT id,status,body FROM materials WHERE editor=? ORDER BY changed DESC",
      owner,
    )) {
      if (row.status === "deleted") pool.delete(row.id);
      else
        pool.set(row.id, {
          ...JSON.parse(row.body),
          id: row.id,
          status: row.status,
        });
    }
    return Array.from(pool.values());
  }
  const own = (id) =>
    one("SELECT * FROM rooms WHERE id=? AND owner=?", str(id), uid);
  const validDays = (n) => {
    check([1, 7, 30, 90].includes(n));
    return now + n * 86400000;
  };
  const history = (id) =>
    many(
      "SELECT id,title,score,created,details FROM attempts WHERE uid=? ORDER BY created DESC",
      id,
    ).map((r) => ({ ...r, details: JSON.parse(r.details) }));
  if (key === "home") {
    const profile = one("SELECT nickname FROM people WHERE uid=?", learner) || {
      nickname: "小禾",
    };
    const items = materials()
      .filter((x) => board || x.status === "live")
      .map((x) => {
        if (!board && x.kind === "question") {
          let { answer, why, ...rest } = x;
          return rest;
        }
        return x;
      });
    const mine = many(
      "SELECT r.name,r.id,m.state,m.changed,p.nickname AS teacher FROM members m JOIN rooms r ON r.id=m.room JOIN people p ON p.uid=r.owner WHERE m.uid=? AND m.state!=? ORDER BY m.changed DESC",
      uid,
      "removed",
    );
    return {
      items,
      profile,
      mine,
      records: history(uid),
      read: many("SELECT item FROM studied WHERE uid=?", uid).map(
        (r) => r.item,
      ),
    };
  }
  if (key === "grade") {
    check(
      Array.isArray(b.ids) &&
        b.ids.length > 0 &&
        b.ids.length <= 50 &&
        new Set(b.ids).size === b.ids.length &&
        Array.isArray(b.picks) &&
        b.picks.length === b.ids.length,
    );
    const pool = materials().filter(
      (x) => x.kind === "question" && x.status === "live",
    );
    // 保存本次使用的题干、选项与解析，之后即使编辑题目，也能复原这次成绩。
    const details = b.ids.map((id, i) => {
      const item = pool.find((x) => x.id === id);
      check(
        item &&
          item.title === b.titles?.[i] &&
          JSON.stringify(item.options) === JSON.stringify(b.choices?.[i]),
        "题目已更新，请刷新后重新练习。",
      );
      check(
        Number.isInteger(b.picks[i]) && item.options[b.picks[i]] !== undefined,
        "还有题目没有回答。",
      );
      return { ...item, pick: b.picks[i] };
    });
    const score = Math.round(
      (100 * details.filter((x) => x.pick === x.answer).length) /
        details.length,
    );
    const tag =
      new Set(details.map((x) => x.topic)).size === 1
        ? themes[details[0].topic]
        : "综合练习";
    const id = str(b.id, 50);
    check(/^[a-f0-9-]{36}$/.test(id));
    const row = { id, title: tag, score, details, created: now };
    run(
      "INSERT OR IGNORE INTO attempts (id,uid,title,score,details,created) VALUES (?,?,?,?,?,?)",
      id,
      uid,
      tag,
      score,
      JSON.stringify(details),
      now,
    );
    return row;
  }

  if (key === "profile") {
    run(
      "INSERT INTO people(uid,nickname,teacher) VALUES(?,?,0) ON CONFLICT(uid) DO UPDATE SET nickname=excluded.nickname",
      learner,
      str(b.nickname, 16),
    );
    return { ok: true };
  }
  if (key === "study") {
    const item = str(b.item);
    check(
      item === "photo" ||
        (/^s[0-5]$/.test(item) && scenes[Number(item[1])]) ||
        materials().some(
          (x) => x.id === item && x.kind !== "question" && x.status === "live",
        ),
    );
    run(
      "INSERT OR IGNORE INTO studied(uid,item,created) VALUES(?,?,?)",
      uid,
      item,
      now,
    );
    return { ok: true };
  }
  // 申请与审核分开。只有已通过的成员才能从班级名单进入学习记录。
  if (key === "lookup" || key === "join") {
    const token = str(b.code, 16).toUpperCase();
    const room = one(
      "SELECT r.*,p.nickname FROM rooms r JOIN people p ON p.uid=r.owner WHERE r.code=? AND r.owner=?",
      token,
      owner,
    );
    check(
      room && room.enabled && room.expires > now,
      "班级码有误、已停用或已过期，请向老师索取新码。",
    );

    if (key === "lookup")
      return { name: room.name, teacher: room.nickname, id: room.id };
    const nick = str(b.nickname, 16);
    batch([
      stmt(
        "INSERT INTO people(uid,nickname,teacher) VALUES(?,?,0) ON CONFLICT(uid) DO UPDATE SET nickname=excluded.nickname",
        uid,
        nick,
      ),
      stmt(
        "INSERT INTO members(room,uid,state,changed) SELECT id,?,'pending',? FROM rooms WHERE id=? AND code=? AND enabled=1 AND expires>? ON CONFLICT(room,uid) DO UPDATE SET state='pending',changed=excluded.changed WHERE members.state IN ('rejected','removed')",
        uid,
        now,
        room.id,
        token,
        now,
      ),
    ]);
    return { ok: true };
  }
  if (key === "office" || key === "create") prepareClass();
  if (key === "office") {
    const rooms = many(
      "SELECT id,name,expires,enabled,code,created FROM rooms WHERE owner=? ORDER BY created DESC",
      uid,
    );
    const members = many(
      `SELECT m.room,m.uid,m.state,m.changed,p.nickname,
   CASE WHEN m.state='accepted' THEN (SELECT COUNT(*) FROM attempts a WHERE a.uid=m.uid) END AS total,
   CASE WHEN m.state='accepted' THEN (SELECT SUM(score) FROM attempts a WHERE a.uid=m.uid) END AS sum,
   CASE WHEN m.state='accepted' THEN (SELECT ROUND(AVG(score)) FROM attempts a WHERE a.uid=m.uid) END AS avg,
   CASE WHEN m.state='accepted' THEN (SELECT score FROM attempts a WHERE a.uid=m.uid ORDER BY a.created DESC LIMIT 1) END AS latest,
   CASE WHEN m.state='accepted' THEN (SELECT COUNT(*) FROM studied s WHERE s.uid=m.uid) END AS studied
   FROM members m JOIN rooms r ON r.id=m.room JOIN people p ON m.uid=p.uid WHERE r.owner=? AND m.state IN ('pending','accepted') ORDER BY m.changed DESC`,
      uid,
    );
    return { rooms, members };
  }
  if (key === "create") {
    const id = crypto.randomUUID();
    run(
      "INSERT INTO rooms(id,owner,name,code,expires,enabled,created) VALUES (?,?,?,?,?,1,?)",
      id,
      uid,
      str(b.name, 30),
      code(),
      validDays(b.days),
      now,
    );
    return { id };
  }
  if (key === "updateRoom") {
    const r = own(b.room);
    check(r, "无权管理这个班级。");
    if (b.op === "rename")
      run(
        "UPDATE rooms SET name=? WHERE id=? AND owner=?",
        str(b.name, 30),
        r.id,
        uid,
      );
    else if (b.op === "disable")
      run("UPDATE rooms SET enabled=0 WHERE id=? AND owner=?", r.id, uid);
    else if (b.op === "rotate" || b.op === "expiry")
      run(
        "UPDATE rooms SET code=?,expires=?,enabled=? WHERE id=? AND owner=?",
        b.op === "rotate" ? code() : r.code,
        validDays(b.days),
        b.op === "rotate" ? 1 : r.enabled,
        r.id,
        uid,
      );
    else throw new Error("未知操作");
    return { ok: true };
  }
  if (key === "member" || key === "history") {
    const student = str(b.uid, 256);
    const m = one(
      "SELECT m.* FROM members m JOIN rooms r ON r.id=m.room WHERE r.owner=? AND r.id=? AND m.uid=?",
      uid,
      str(b.room),
      student,
    );
    check(m, "找不到班级成员。");
    if (key === "history") {
      check(m.state === "accepted", "只能查看在班学生的成绩。");
      return {
        records: history(student),
        read: many("SELECT item FROM studied WHERE uid=?", student).map(
          (x) => x.item,
        ),
      };
    }
    const allowed =
      m.state === "accepted"
        ? ["removed"]
        : m.state === "pending"
          ? ["accepted", "rejected"]
          : [];
    check(allowed.includes(b.state), "成员状态已变动，请刷新后重试。");
    run(
      "UPDATE members SET state=?,changed=? WHERE uid=? AND room=? AND state=?",
      b.state,
      now,
      student,
      b.room,
      m.state,
    );
    return { ok: true };
  }
  if (key === "save" || key === "status") {
    const input = b.item || {},
      prev = input.id ? materials().find((x) => x.id === input.id) : null;
    check(!input.id || prev, "内容已删除，请刷新页面。");
    const id = prev?.id || crypto.randomUUID(),
      kind = prev?.kind || input.kind,
      status = input.status;
    check(
      ["lesson", "example", "question"].includes(kind) &&
        ["live", "draft", "deleted"].includes(status),
    );
    let v = prev;
    if (key === "save") {
      check(
        Number.isInteger(input.topic) &&
          themes[input.topic] &&
          status !== "deleted",
      );
      v = { title: str(input.title, 120), kind, topic: input.topic };
      if (kind === "question") {
        check(["判断题", "单选题"].includes(input.type));
        const options =
          input.type === "判断题"
            ? ["正确", "错误"]
            : input.options?.map((x) => str(x, 100));
        check(
          options &&
            options.length >= 2 &&
            options.length <= 4 &&
            new Set(options).size === options.length &&
            Number.isInteger(input.answer) &&
            options[input.answer],
          "请填写不同的选项，并指定正确答案。",
        );
        Object.assign(v, {
          options,
          answer: input.answer,
          why: str(input.why, 800),
          type: input.type,
        });
      } else {
        v.intro = str(input.intro, 800);
        if (kind === "lesson") v.body = str(input.body, 6000);
        else
          for (const field of ["risk", "action", "tip"])
            v[field] = str(input[field], 1500);
      }
    }
    check(v);
    run(
      "INSERT INTO materials(id,kind,body,status,editor,changed) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,status=excluded.status,editor=excluded.editor,changed=excluded.changed",
      id,
      kind,
      status === "deleted" ? "{}" : JSON.stringify(v),
      status,
      uid,
      now,
    );
    return { id };
  }
  throw new Error("找不到此操作。");
}
