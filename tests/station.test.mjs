import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openDatabase } from "../src/db/database.js";
import { perform } from "../src/db/actions.js";
import { themes, scenes } from "../src/data/lessons.js";

const schema = readFileSync(
  new URL("../src/db/schema.sql", import.meta.url),
  "utf8",
);

// 每个测试都独立创建一个内存数据库，避免班级或作答记录相互影响。
async function setup(t, saved) {
  const db = await openDatabase(schema, saved);
  t.after(() => db.close());
  const call = (key, args) => perform(db, key, args);
  const bank = call("home", { teacherView: true }).items.filter(
    (x) => x.kind === "question",
  );
  return { call, db, bank };
}

function paper(questions) {
  return {
    id: crypto.randomUUID(),
    ids: questions.map((x) => x.id),
    choices: questions.map((x) => x.options),
    titles: questions.map((x) => x.title),
    picks: questions.map((x) => x.answer),
  };
}

test("六个主题都有知识、案例、情景和练习，学生在交卷前看不到答案", async (t) => {
  const { call, bank } = await setup(t);
  const { items } = call("home");
  assert.equal(themes.length, 6);
  assert.equal(scenes.length, 6);
  assert.equal(items.filter((x) => x.kind === "lesson").length, 12);
  assert.equal(items.filter((x) => x.kind === "example").length, 8);
  assert.equal(bank.length, 18);
  assert.equal(new Set(items.map((x) => x.id)).size, items.length);
  for (const i of themes.keys()) {
    for (const kind of ["lesson", "example", "question"])
      assert.ok(items.some((x) => x.topic === i && x.kind === kind));
    assert.ok(scenes.some((s) => s[0] === i));
  }
  for (const x of items.filter((x) => x.kind === "question")) {
    assert.ok(!("answer" in x) && !("why" in x));
  }
});

test("自动评分、交卷去重和修改题目后的历史记录", async (t) => {
  const { call, bank } = await setup(t);
  const sheet = paper(bank.slice(0, 3));
  sheet.picks[0] = (sheet.picks[0] + 1) % sheet.choices[0].length;
  const result = call("grade", sheet);
  assert.equal(result.score, 67);
  assert.equal(result.details[0].why, bank[0].why);
  call("grade", sheet);
  call("save", { item: { ...bank[0], title: "更新后的练习题" } });
  assert.throws(() => call("grade", sheet), /题目已更新/);
  const { records } = call("home");
  assert.equal(records.length, 1);
  assert.deepEqual(records[0], result);
});

test("未答完、选项越界和重复题目都不会写入成绩", async (t) => {
  const { call, bank } = await setup(t);
  for (const pick of [null, -1, 99]) {
    assert.throws(
      () => call("grade", { ...paper([bank[0]]), picks: [pick] }),
      /没有回答/,
    );
  }
  assert.throws(() => call("grade", paper([bank[0], bank[0]])));
  assert.equal(call("home").records.length, 0);
});

test("教师可新增草稿、发布、下架和删除，学生只看到已发布的内容", async (t) => {
  const { call } = await setup(t);
  const item = {
    kind: "lesson",
    topic: 1,
    title: "发图前先检查",
    intro: "哪些信息需要遮挡？",
    body: "检查照片中的门牌号和姓名。",
    status: "draft",
  };
  const { id } = call("save", { item });
  const find = (teacherView = false) =>
    call("home", { teacherView }).items.find((x) => x.id === id);
  const change = (status) => call("status", { item: { id, status } });
  assert.equal(find(), undefined);
  assert.equal(find(true).title, item.title);
  change("live");
  assert.equal(find().body, item.body);
  change("draft");
  assert.equal(find(), undefined);
  change("deleted");
  assert.equal(find(true), undefined);
});

test("学生申请、教师审核、查看成绩和移出班级", async (t) => {
  const { call, bank } = await setup(t);
  const { id } = call("create", { name: "网络安全课", days: 7 });
  const { code } = call("office").rooms.find((x) => x.id === id);
  assert.equal(call("lookup", { code: code.toLowerCase() }).id, id);
  call("grade", paper(bank.slice(0, 3)));
  call("join", { code, nickname: "小星" });
  const student = call("office").members.find((m) => m.room === id);
  assert.equal(student.state, "pending");
  assert.equal(student.latest, null);
  const member = { room: id, uid: student.uid };
  assert.throws(() => call("history", member), /只能查看/);
  call("member", { ...member, state: "accepted" });
  assert.equal(call("home").mine.find((x) => x.id === id).state, "accepted");
  assert.equal(call("history", member).records[0].score, 100);
  call("member", { ...member, state: "removed" });
  assert.throws(() => call("history", member), /只能查看/);
  assert.ok(!call("home").mine.some((x) => x.id === id));
});

test("停用和重新生成班级码后，旧码失效", async (t) => {
  const { call } = await setup(t);
  const { id: room, code } = call("office").rooms[0];
  call("updateRoom", { room, op: "disable" });
  assert.throws(() => call("lookup", { code }), /已停用/);
  call("updateRoom", { room, op: "rotate", days: 1 });
  assert.throws(() => call("lookup", { code }), /班级码有误/);
  const next = call("office").rooms[0].code;
  assert.equal(call("lookup", { code: next }).id, room);
});

test("还原数据库后保留昵称、去重后的学习进度和成绩", async (t) => {
  const { db, call, bank } = await setup(t);
  call("profile", { nickname: "小叶" });
  call("study", { item: "photo" });
  call("study", { item: "photo" });
  const result = call("grade", paper([bank[1]]));
  const restored = await setup(t, db.snapshot());
  const home = restored.call("home");
  assert.equal(home.profile.nickname, "小叶");
  assert.deepEqual(home.read, ["photo"]);
  assert.deepEqual(home.records, [result]);
});

test("批量写入失败时回滚整个事务", async (t) => {
  const { db } = await setup(t);
  const insert = [
    "INSERT INTO people(uid,nickname) VALUES(?,?)",
    "sample",
    "小鹿",
  ];
  assert.throws(() => db.batch([insert, insert]), /UNIQUE/);
  assert.equal(db.one("SELECT * FROM people WHERE uid = ?", "sample"), null);
});
test("预置的班级记录与个人学习进度分开，反复打开不会重复创建", async (t) => {
  const { call, bank } = await setup(t);
  const initial = call("office");
  assert.equal(initial.rooms.length, 1);
  assert.equal(initial.rooms[0].name, "五年级一班");
  const inClass = initial.members.filter((x) => x.state === "accepted");
  assert.equal(inClass.length, 4);
  assert.equal(initial.members.filter((x) => x.state === "pending").length, 1);
  assert.equal(
    inClass.reduce((n, m) => n + m.total, 0),
    6,
  );
  assert.equal(inClass.reduce((n, m) => n + m.sum, 0) / 6, 80);
  assert.deepEqual(call("office"), initial);
  assert.equal(call("home").records.length, 0);
  call("study", { item: "photo" });
  const submitted = call("grade", paper(bank.slice(0, 3)));
  assert.deepEqual(call("home").records, [submitted]);
  const me = call("office").members.find((x) => x.uid === "student");
  assert.equal(me.total, 1);
  assert.equal(me.avg, 100);
  assert.equal(me.studied, 1);
});

test("更新后保留学生记录、入班申请和自建班级", async (t) => {
  const { call, db, bank } = await setup(t);
  call("profile", { nickname: "山雀" });
  const { id } = call("office").rooms[0];
  const { id: other } = call("create", { name: "五年级一班（周五）", days: 7 });
  const answer = call("grade", paper(bank.slice(0, 3)));
  db.batch([["UPDATE rooms SET name=? WHERE id=?", "五年级一班（周二）", id]]);
  const next = await setup(t, db.snapshot());
  const home = next.call("home");
  assert.equal(home.profile.nickname, "山雀");
  assert.deepEqual(home.records, [answer]);
  assert.equal(home.mine[0].name, "五年级一班（周二）");
  const office = next.call("office");
  assert.equal(
    office.rooms.find((r) => r.id === other).name,
    "五年级一班（周五）",
  );
  assert.equal(office.members.length, 5);
  assert.equal(office.members.filter((x) => x.state === "pending").length, 1);
  assert.equal(office.members.find((x) => x.uid === "student").total, 1);
});
