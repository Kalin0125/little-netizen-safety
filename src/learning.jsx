import { useState, useRef } from "react";
import {
  BookOpen,
  Files,
  Search,
  UserRound,
  ClipboardPenLine,
  Gamepad2,
  HeartHandshake,
  CheckCircle2,
  BookMarked,
  Check,
  RefreshCw,
  QrCode,
} from "lucide-react";
import {
  useApp,
  runAction,
  go,
  TopicIcon,
  HeroTitle,
  Empty,
  Filter,
  ArticleCard,
  date,
  avg,
  Results,
} from "./ui.jsx";
import { Photo } from "./photo.jsx";
import { themes, names, scenes } from "./data/lessons.js";

export function Library() {
  const { live, page, arg } = useApp();
  const topic = themes[arg] !== undefined ? +arg : -1;
  const [term, search] = useState("");
  const items = live.filter(
    (x) =>
      x.kind === page &&
      (topic === -1 || x.topic === topic) &&
      [x.title, x.intro, x.body, x.tip, x.action, x.risk]
        .join(" ")
        .includes(term.trim()),
  );
  const lesson = page === "lesson";
  return (
    <>
      <HeroTitle
        title={names[page]}
        icon={lesson ? BookOpen : Files}
        sub={
          lesson
            ? "从日常上网的小事学起，选一个你感兴趣的主题。"
            : "这些教学案例取材于常见的网络风险，看看遇到类似情况可以怎么做。"
        }
      >
        <label className="search">
          <Search size={19} />
          <input
            aria-label="搜索"
            placeholder={"搜索" + (lesson ? "知识" : "案例")}
            value={term}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </HeroTitle>
      <Filter value={topic} set={(n) => go(page + (n < 0 ? "" : "/" + n))} />
      {items.length ? (
        <div className="grid">
          {items.map((x) => (
            <ArticleCard key={x.id} item={x} />
          ))}
        </div>
      ) : (
        <Empty title="没有找到相关内容">
          <button
            className="btn soft"
            onClick={() => {
              search("");
              go(page);
            }}
          >
            查看全部
          </button>
        </Empty>
      )}
      {topic >= 0 && (
        <div className="row footBtns">
          <a
            className="btn soft"
            href={"#" + (lesson ? "example" : "lesson") + "/" + topic}
          >
            {lesson ? "看看相关案例" : "回顾相关知识"}
          </a>
          <a className="btn" href={"#quiz/" + topic}>
            练习这个主题
          </a>
        </div>
      )}
    </>
  );
}
export function Story() {
  const { live, arg, study, read } = useApp();
  const x = live.find((x) => x.id === arg && x.kind !== "question");
  if (!x)
    return (
      <Empty title="这篇内容已下架">
        <a className="btn" href="#lesson">
          浏览安全知识
        </a>
      </Empty>
    );
  const lesson = x.kind === "lesson",
    scene = scenes.findIndex((s) => s[0] === x.topic);
  const steps = lesson
    ? x.body
        .split("\n")
        .filter((t) => t.trim())
        .map((v) => ["", v])
    : [
        ["风险分析", x.risk],
        ["正确处理方法", x.action],
        ["防范建议", x.tip],
      ];
  return (
    <div className="reading">
      <a className="back" href={"#" + x.kind + "/" + x.topic}>
        返回{names[x.kind]}
      </a>
      <article className="panel prose">
        <div className="row split">
          <span className={"tag tint" + x.topic}>{themes[x.topic]}</span>
          {read.includes(x.id) && (
            <span className="link">
              <CheckCircle2 size={17} />
              已学习
            </span>
          )}
        </div>
        <h1>{x.title}</h1>
        {!lesson && <h3>案例背景</h3>}
        <p className="lead">{x.intro}</p>
        {steps.map(([name, v], i) => (
          <div className="step" key={i}>
            <span>{i + 1}</span>
            <div>
              {name && <h3>{name}</h3>}
              <p>{v}</p>
            </div>
          </div>
        ))}
        {(x.id === "l1" || x.id === "c1") && (
          <a
            className="row photolink"
            href="#scene/photo"
            onClick={() => study(x.id)}
          >
            <Search />
            动手试试 · 照片找隐私
          </a>
        )}
        <div className="row footBtns">
          <button
            className="btn soft"
            onClick={() => {
              study(x.id);
              go((lesson ? "example/" : "lesson/") + x.topic);
            }}
          >
            {lesson ? "看相关案例" : "回顾知识"}
          </button>
          <button
            className="btn white"
            onClick={() => {
              study(x.id);
              go("scene/" + scene);
            }}
          >
            <Gamepad2 />
            情景模拟
          </button>
          <button
            className="btn"
            onClick={() => {
              study(x.id);
              go("quiz/" + x.topic);
            }}
          >
            学完了，来试一试
          </button>
        </div>
        {!read.includes(x.id) && (
          <button className="action" onClick={() => study(x.id)}>
            标记为已学习
          </button>
        )}
      </article>
    </div>
  );
}
export function Quiz() {
  const { live, arg, records } = useApp();
  const [topic, set] = useState(themes[arg] !== undefined ? +arg : -1);
  const pool = live.filter(
    (x) => x.kind === "question" && (topic < 0 || x.topic === topic),
  );
  const history = records.flatMap((x) => x.details);
  const wrong = pool.filter((x) => {
    const first = history.find((t) => t.id === x.id);
    return first && first.answer !== first.pick;
  });
  return (
    <>
      <HeroTitle
        icon={ClipboardPenLine}
        title="在线答题"
        sub="选一个主题，或从全部题目中抽取一组。交卷后可以查看每道题的解析。"
      />
      <Filter value={topic} set={set} />
      <div className="twocol">
        <section className="panel roomy">
          <div className="row">
            {topic < 0 ? (
              <div className="roundIcon">
                <ClipboardPenLine />
              </div>
            ) : (
              <TopicIcon n={topic} />
            )}
            <h2>{topic < 0 ? "综合练习" : themes[topic]}</h2>
          </div>
          <p>
            题库共 {pool.length} 题，
            {pool.length > 0
              ? "本轮练习 " +
                Math.min(5, pool.length) +
                " 题，优先出没做过的题。"
              : "请先选择其他主题。"}
          </p>
          <div className="row">
            <button
              className="btn"
              disabled={!pool.length}
              onClick={() => go("practice/" + topic)}
            >
              开始答题
            </button>
            {pool.length > 5 && (
              <button
                className="btn soft"
                onClick={() => go("practice/" + topic + "/all")}
              >
                {pool.length > 50
                  ? "练习 50 题"
                  : "全部 " + pool.length + " 题"}
              </button>
            )}
          </div>
        </section>
        <section className="panel roomy">
          <div className="row">
            <div className="roundIcon purple">
              <BookMarked />
            </div>
            <h2>错题再练</h2>
          </div>
          <p>
            {wrong.length
              ? "这个范围里有 " +
                wrong.length +
                " 道错题，重新答对就会从这里移出。"
              : "这里会收集最近一次答错的题目。当前没有待复习的错题。"}
          </p>
          <div className="row">
            <button
              disabled={!wrong.length}
              className="btn soft"
              onClick={() => go("practice/" + topic + "/wrong")}
            >
              练习错题
            </button>
            <a className="action" href="#me/records">
              历史成绩
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
// 记录按时间倒序排列。每题只采用最近一次作答结果，先随机打散再把未做过的题排在前面。
function draw(live, records, arg, sub) {
  const items = live.filter(
    (x) => x.kind === "question" && (+arg === -1 || x.topic === +arg),
  );
  const seen = new Map();
  let n = 0;
  for (const a of records)
    for (const x of a.details)
      if (!seen.has(x.id))
        seen.set(x.id, { wrong: x.pick !== x.answer, order: ++n });
  if (sub === "wrong")
    return items.filter((x) => seen.get(x.id)?.wrong).slice(0, 50);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items
    .sort(
      (a, b) => (seen.get(b.id)?.order ?? 1e8) - (seen.get(a.id)?.order ?? 1e8),
    )
    .slice(0, sub === "all" ? 50 : 5);
}
export function Practice() {
  const { live, records, record, arg, sub, toast } = useApp();
  const [qs, setQs] = useState(() => draw(live, records, arg, sub));
  const [step, next] = useState(0),
    [picks, set] = useState([]),
    [res, finish] = useState(null),
    [busy, wait] = useState(false),
    uid = useRef(crypto.randomUUID());
  const q = qs[step],
    k = qs.length;
  async function grade() {
    if (busy) return;
    wait(true);
    try {
      const row = await runAction("grade", {
        id: uid.current,
        ids: qs.map((x) => x.id),
        titles: qs.map((x) => x.title),
        choices: qs.map((x) => x.options),
        picks,
      });
      record(row);
      finish(row);
      window.scrollTo(0, 0);
    } catch (e) {
      toast(e.message);
    } finally {
      wait(false);
    }
  }
  if (!q)
    return (
      <Empty title="没有可练习的题目">
        <a className="btn" href="#quiz">
          返回题库
        </a>
      </Empty>
    );
  if (res)
    return (
      <div className="reading">
        <div className="panel roomy">
          <Results row={res} />
          <div className="footBtns row">
            <a className="btn soft" href="#me/records">
              我的成绩
            </a>
            <a className="btn white" href={"#quiz/" + arg}>
              选择练习
            </a>
            <button
              className="btn"
              onClick={() => {
                setQs(draw(live, records, arg, ""));
                set([]);
                next(0);
                uid.current = crypto.randomUUID();
                finish(null);
                window.scrollTo(0, 0);
              }}
            >
              再来一组
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="reading">
      <div className="row split">
        <h2>{sub === "wrong" ? "错题再练" : themes[arg] || "综合练习"}</h2>
        <a className="back" href="#quiz">
          退出练习
        </a>
      </div>
      <div className="panel roomy practice">
        <div className="row split">
          <span className={"tag tint" + q.topic}>
            {q.type} · {themes[q.topic]}
          </span>
          <b>
            {step + 1} / {k}
          </b>
        </div>
        <progress value={step + 1} max={k} />
        <h2>{q.title}</h2>
        <div className="choices">
          {q.options.map((opt, i) => (
            <button
              key={i}
              disabled={busy}
              className={picks[step] === i ? "selected" : ""}
              aria-pressed={picks[step] === i}
              onClick={() =>
                set((p) => {
                  let a = p.slice();
                  a[step] = i;
                  return a;
                })
              }
            >
              <span>{"ABCD"[i]}</span>
              {opt}
              {picks[step] === i && <Check size={20} />}
            </button>
          ))}
        </div>
        <div className="row split">
          <button
            className="btn soft"
            disabled={!step || busy}
            onClick={() => next(step - 1)}
          >
            上一题
          </button>
          <button
            className="btn"
            disabled={picks[step] === undefined || busy}
            onClick={() => (step === k - 1 ? grade() : next(step + 1))}
          >
            {busy ? "正在评分…" : step === k - 1 ? "交卷并查看成绩" : "下一题"}
          </button>
        </div>
      </div>
    </div>
  );
}
export function Scenarios() {
  const { arg, read, study } = useApp();
  const [choice, pick] = useState(null);
  if (arg === "photo") return <Photo />;
  if (!/^[0-5]$/.test(arg || ""))
    return (
      <>
        <HeroTitle
          icon={Gamepad2}
          title="情景模拟"
          sub="试着回复这些模拟消息。选完之后，看看怎样做更安全。"
        />
        <div className="grid">
          {scenes.map(([t, title, other, first], i) => (
            <a className="panel articlecard scene" key={i} href={"#scene/" + i}>
              <div className="row split">
                <TopicIcon n={t} />
                {read.includes("s" + i) && (
                  <span className="link">
                    <CheckCircle2 size={16} />
                    已完成
                  </span>
                )}
              </div>
              <h3>{title}</h3>
              <p>
                {other}说，“{first}”
              </p>
              <span className="action">进入情景</span>
            </a>
          ))}
        </div>
        <a className="row photolink" href="#scene/photo">
          <Search />
          照片找隐私 · 在模拟照片里找出需要遮挡的信息
          {read.includes("photo") && <CheckCircle2 size={20} />}
        </a>
      </>
    );
  const [t, title, sender, line, again, options, correct, why] = scenes[arg];
  return (
    <div className="reading">
      <a className="back" href="#scene">
        返回情景列表
      </a>
      <div className="panel chat">
        <div className="row split">
          <h2>{title}</h2>
          <span className={"tag tint" + t}>模拟对话</span>
        </div>
        <div className="messages">
          <div className="row">
            <div className="avatar">
              <UserRound />
            </div>
            {sender}
          </div>
          <div className="bubble">{line}</div>
          <div className="bubble">{again}</div>
          {choice !== null && (
            <div className="bubble mine">{options[choice]}</div>
          )}
        </div>
        {choice === null ? (
          <>
            <h3>你会怎么回复？</h3>
            <div className="choices">
              {options.map((s, i) => (
                <button
                  key={i}
                  onClick={() => {
                    pick(i);
                    if (i === correct) study("s" + arg);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div
              className={"feedback " + (choice === correct ? "" : "caution")}
            >
              <h3>
                {choice === correct
                  ? "做得好！你保护了自己。"
                  : "再想想，这样做可能有风险。"}
              </h3>
              {choice !== correct && <p>更安全的回答是“{options[correct]}”</p>}
              <p>{why}</p>
            </div>
            <div className="row">
              <button className="btn soft" onClick={() => pick(null)}>
                重新选择
              </button>
              <a className="action" href={"#lesson/" + t}>
                回顾知识
              </a>
              <a className="btn" href={"#quiz/" + t}>
                配套答题
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function RecordList({ rows, teacher = false }) {
  const { modal } = useApp();
  return rows.length ? (
    <div>
      {rows.map((r) => (
        <button
          className="row split record"
          key={r.id}
          onClick={() => modal(<Results row={r} teacher={teacher} />)}
        >
          <span>
            <b>{r.title}</b>
            <small>
              {date(r.created)} · {r.details.length} 题
            </small>
          </span>
          <span className="green">{r.score} 分</span>
          <span className="action">查看解析</span>
        </button>
      ))}
    </div>
  ) : (
    <Empty title="还没有答题记录">
      {!teacher && (
        <a className="btn" href="#quiz">
          去答题
        </a>
      )}
    </Empty>
  );
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <p>{label}</p>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function MyStudy() {
  const { profile, read, live, records, mine, arg, reload } = useApp();
  const group = arg || "records";
  const [nick, set] = useState(profile?.nickname || ""),
    [error, bad] = useState("");
  const wrong = records
    .flatMap((x) => x.details)
    .filter((x) => x.pick !== x.answer);
  async function edit(e) {
    e.preventDefault();
    try {
      await runAction("profile", { nickname: nick });
      await reload();
      bad("");
    } catch (e) {
      bad(e.message);
    }
  }
  return (
    <>
      <HeroTitle
        icon={UserRound}
        title={profile?.nickname || "我的学习"}
        sub="在这里查看学习进度、回顾错题，再练一次。"
      >
        <div className="row">
          <a className="btn soft" href="#join">
            <QrCode />
            加入班级
          </a>
        </div>
      </HeroTitle>
      <Stats
        items={[
          [
            "已学知识与案例",
            read.filter((i) => live.some((x) => x.id === i)).length,
          ],
          ["情景通过", read.filter((i) => /^s[0-5]$/.test(i)).length + " / 6"],
          ["答题次数", records.length],
          ["平均成绩", avg(records)],
        ]}
      />
      <div className="tabs">
        {[
          ["records", "历史成绩"],
          ["wrong", "错题解析"],
          ["read", "学习足迹"],
          ["classes", "我的班级"],
          ["info", "个人信息"],
        ].map(([id, n]) => (
          <a key={id} className={group === id ? "on" : ""} href={"#me/" + id}>
            {n}
          </a>
        ))}
      </div>
      <section className="panel roomy">
        {group === "records" && <RecordList rows={records} />}
        {group === "wrong" &&
          (wrong.length ? (
            <>
              <div className="row split">
                <h2>历次错题</h2>
                <a href="#quiz" className="btn soft">
                  去错题再练
                </a>
              </div>
              {wrong.map((x, i) => (
                <div key={i} className="answer">
                  <h3>{x.title}</h3>
                  <p>你的答案　{x.options[x.pick]}</p>
                  <p className="green">正确答案　{x.options[x.answer]}</p>
                  <div className="note">{x.why}</div>
                  <a className="action" href={"#lesson/" + x.topic}>
                    回顾相关知识
                  </a>
                </div>
              ))}
            </>
          ) : (
            <Empty title="暂时没有错题" />
          ))}
        {group === "read" &&
          (read.length ? (
            read.map((id) => {
              let x = live.find((y) => y.id === id);
              if (x) return <ArticleCard item={x} key={id} small />;
              if (id === "photo")
                return (
                  <a className="row short" key={id} href="#scene/photo">
                    <span className="tag tint1">互动</span>照片找隐私
                  </a>
                );
              let s = scenes[id.slice(1)];
              return /^s[0-5]$/.test(id) && s ? (
                <a
                  className="row short"
                  key={id}
                  href={"#scene/" + id.slice(1)}
                >
                  <span className="tag tint3">情景</span>
                  {s[1]}
                </a>
              ) : null;
            })
          ) : (
            <Empty title="还没有学习足迹">
              <a className="btn soft" href="#lesson">
                去学知识
              </a>
            </Empty>
          ))}
        {group === "classes" && (
          <>
            <div className="row split">
              <h2>我的班级</h2>
              <button className="link" onClick={reload}>
                <RefreshCw size={16} />
                刷新状态
              </button>
            </div>
            {mine.length ? (
              mine.map((r) => (
                <div className="row split record" key={r.id}>
                  <span>
                    <b>{r.name}</b>
                    <small>教师　{r.teacher}</small>
                  </span>
                  <span
                    className={
                      "tag " + (r.state === "accepted" ? "tint4" : "tint0")
                    }
                  >
                    {
                      {
                        accepted: "已加入",
                        pending: "等待审核",
                        rejected: "未通过",
                      }[r.state]
                    }
                  </span>
                </div>
              ))
            ) : (
              <Empty title="还没有加入班级">
                <a className="btn" href="#join">
                  扫码加入班级
                </a>
              </Empty>
            )}
          </>
        )}
        {group === "info" && (
          <form onSubmit={edit} className="form">
            <h2>个人信息</h2>
            <p>当前身份　学生</p>
            <label>
              学习昵称
              <input
                required
                maxLength={16}
                value={nick}
                onChange={(e) => set(e.target.value)}
                placeholder="起一个老师认识的昵称"
              />
            </label>
            <p className="minor">请勿填写真实姓名、联系方式或学校地址。</p>
            {error && <p className="red">{error}</p>}
            <button disabled={nick === profile.nickname} className="btn">
              保存昵称
            </button>
          </form>
        )}
      </section>
    </>
  );
}
export function Parent() {
  return (
    <div className="reading">
      <HeroTitle
        icon={HeartHandshake}
        title="家长安全指南"
        sub="把上网安全变成平常就能聊的话题。"
      />
      <article className="panel prose">
        {[
          [
            "一起定一个家庭上网约定",
            "约好每天可以使用设备的时段和停止时间。共同检查应用权限、支付确认和隐私设置，关掉不必要的位置共享。大人也一起遵守约定。",
          ],
          [
            "练一句不必解释的拒绝",
            "和孩子轮流扮演网友，试着问“你家住哪儿”。让孩子练习说“这个我不方便说”，并告诉他可以直接停止聊天、屏蔽对方。",
          ],
          [
            "遇到麻烦，先听孩子说完",
            "先回应“谢谢你告诉我，我们一起处理”。如果有人要求保密、威胁或欺凌，先保证孩子安全，再保存必要的聊天时间、账号等证据，联系平台和老师。不要公开转发敏感内容。",
          ],
          [
            "发生转账或账号被盗时",
            "停止继续付款，联系银行、支付平台或官方客服，修改相关密码并退出陌生登录。遇到诈骗或现实危险，及时拨打 110。",
          ],
          [
            "一起保护学习记录",
            "班级和练习记录保存在当前浏览器里。请和孩子一起设置学习昵称，不要填写真实姓名、学校、电话或住址。共用设备时，提醒孩子其他使用者也能查看记录。",
          ],
        ].map(([h, p]) => (
          <section key={h}>
            <h3>{h}</h3>
            <p>{p}</p>
          </section>
        ))}
        <a href="#scene" className="btn">
          一起练习
        </a>
      </article>
    </div>
  );
}
