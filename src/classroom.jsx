import jsQR from "jsqr";
import qrcode from "qrcode-generator";
import { useState, useEffect, useRef } from "react";
import {
  GraduationCap,
  Users,
  School,
  LayoutDashboard,
  ChartColumn,
  BookOpen,
  ClipboardPenLine,
  Files,
  RefreshCw,
  QrCode,
  Plus,
  Download,
  Copy,
  Camera,
  ImagePlus,
} from "lucide-react";
import { names, scenes } from "./data/lessons.js";
import {
  useApp,
  Empty,
  HeroTitle,
  runAction,
  go,
  date,
  avg,
  Results,
} from "./ui.jsx";
import { Stats } from "./learning.jsx";
import { ContentEditor } from "./editor.jsx";

function useTask() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function run(fn) {
    if (busy) return;
    fail("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      fail(e.message || "操作未完成，请稍后再试。");
    } finally {
      wait(false);
    }
  }
  return {
    run,
    busy,
    error: error && (
      <p role="alert" className="red">
        {error}
      </p>
    ),
  };
}
function parseCode(raw) {
  let v = raw.trim();
  try {
    let url = new URL(v);
    if (url.origin !== location.origin) return "";
    v = url.searchParams.get("join") || url.hash.split("/")[1] || "";
  } catch {}
  v = v.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z2-9]{12}$/.test(v) ? v : "";
}
function Scanner({ found }) {
  const [video, on] = useState(false),
    [warning, warn] = useState("");
  const ref = useRef(),
    file = useRef();
  function read(el, w, h) {
    let canvas = document.createElement("canvas"),
      factor = Math.min(1, 1200 / Math.max(w, h));
    canvas.width = Math.round(w * factor);
    canvas.height = Math.round(h * factor);
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.drawImage(el, 0, 0, canvas.width, canvas.height);
    return parseCode(
      jsQR(
        c.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      )?.data || "",
    );
  }
  useEffect(() => {
    if (!video) return;
    let live = true,
      stream,
      clock;
    async function camera() {
      try {
        if (!live) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!live) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const el = ref.current;
        el.srcObject = stream;
        await el.play();
        if (!live) return;
        clock = setInterval(() => {
          if (!el.videoWidth) return;
          const value = read(el, el.videoWidth, el.videoHeight);
          if (value) {
            on(false);
            found(value);
          }
        }, 330);
      } catch {
        if (live) {
          warn("无法打开摄像头，可以选择二维码图片或输入班级码。");
          on(false);
        }
      }
    }
    camera();
    return () => {
      live = false;
      clearInterval(clock);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [video]);
  async function upload(e) {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    on(false);
    warn("");
    try {
      const img = await createImageBitmap(f);
      const v = read(img, img.width, img.height);
      img.close();
      if (!v) throw Error();
      found(v);
    } catch {
      warn("未能识别本站的班级码，请使用清晰、完整的二维码图片。");
    }
  }
  return (
    <div className="scanner">
      {video && <video muted playsInline ref={ref} />}
      <div className="row">
        <button
          className="btn soft"
          onClick={() => {
            warn("");
            on(!video);
          }}
        >
          <Camera />
          {video ? "停止扫码" : "打开摄像头"}
        </button>
        <button className="btn white" onClick={() => file.current.click()}>
          <ImagePlus />
          选择二维码图片
        </button>
      </div>
      <input
        hidden
        type="file"
        accept="image/*"
        onChange={upload}
        ref={file}
        aria-label="选择二维码文件"
      />
      {warning && <p className="red">{warning}</p>}
    </div>
  );
}
export function Join() {
  const { profile, arg, reload, mine, toast } = useApp();
  const [code, set] = useState(parseCode(arg || "")),
    [nick, name] = useState(profile?.nickname || ""),
    [room, found] = useState(null);
  const { run, busy, error } = useTask();
  function lookup(v) {
    run(async () => {
      const parsed = parseCode(v);
      if (!parsed) throw Error("请检查输入的 12 位班级码。");
      set(parsed);
      found(await runAction("lookup", { code: parsed }));
    });
  }
  useEffect(() => {
    if (code && profile) lookup(code);
  }, []);
  const joined = mine.find((r) => r.id === room?.id);
  async function apply(e) {
    e.preventDefault();
    run(async () => {
      await runAction("join", { code, nickname: nick });
      await reload();
      toast("已提交申请，请在本机教师端审核。");
      go("me/classes");
    });
  }
  return (
    <section className="panel narrow roomy">
      <div className="row">
        <QrCode className="green" size={28} />
        <h2>扫码加入班级</h2>
      </div>
      {!room ? (
        <>
          <p>
            班级仅在当前浏览器中有效。请输入本机生成的班级码，或选择本机保存的二维码图片。
          </p>
          <Scanner found={lookup} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(code);
            }}
            className="form"
          >
            <label>
              班级码
              <input
                autoComplete="off"
                required
                value={code}
                maxLength={300}
                onChange={(e) => set(e.target.value)}
                placeholder="输入 12 位班级码"
              />
            </label>
            <button disabled={busy} className="btn">
              查找班级
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="note">
            <h2>{room.name}</h2>
            <p>教师　{room.teacher}</p>
          </div>
          {joined && joined.state !== "rejected" ? (
            <a href="#me/classes" className="action">
              {joined.state === "pending"
                ? "已申请，等待审核"
                : "你已经加入这个班级"}{" "}
              · 查看我的班级
            </a>
          ) : (
            <form className="form" onSubmit={apply}>
              <label>
                学习昵称
                <input
                  maxLength={16}
                  value={nick}
                  onChange={(e) => name(e.target.value)}
                  required
                  placeholder="老师认识的昵称"
                />
              </label>
              <p className="minor">
                请先核对班级和老师。审核通过后，老师可以查看你的昵称、学习足迹、历史成绩及错题。请不要填写真实姓名或联系方式。
              </p>
              <button className="btn" disabled={busy}>
                提交加入申请
              </button>
            </form>
          )}
          <button
            className="action"
            onClick={() => {
              found(null);
              set("");
            }}
          >
            换一个班级码
          </button>
        </>
      )}
      {error}
      <div className="footBtns row">
        <a className="action" href="#me/classes">
          查看审核状态
        </a>
      </div>
    </section>
  );
}
const menus = [
  ["dashboard", "教师工作台", LayoutDashboard],
  ["rooms", "班级管理", School],
  ["codes", "二维码管理", QrCode],
  ["students", "学生管理", Users],
  ["scores", "学生成绩", ChartColumn],
  ["question", "题目管理", ClipboardPenLine],
  ["example", "安全案例管理", Files],
  ["lesson", "安全知识管理", BookOpen],
];
export function Teacher() {
  const { arg } = useApp();
  const [id, name, Icon] = menus.find((t) => t[0] === arg) || menus[0];
  return (
    <div className="office">
      <aside className="panel">
        <div className="row">
          <GraduationCap />
          林老师
        </div>
        <div className="side">
          {menus.map(([key, title, I]) => (
            <a
              href={"#teacher/" + key}
              key={key}
              className={id === key ? "on" : ""}
            >
              <I size={19} />
              {title}
            </a>
          ))}
        </div>
        <span className="storageCaption">班级记录保存在本机</span>
      </aside>
      <div className="workspace">
        <HeroTitle title={name} icon={Icon}>
          <a className="link" href="#home">
            返回学生端
          </a>
        </HeroTitle>
        {Object.hasOwn(names, id) ? (
          <ContentEditor kind={id} />
        ) : (
          <Office view={id} />
        )}
      </div>
    </div>
  );
}
function Office({ view }) {
  const { modal, toast, sub } = useApp();
  const [data, set] = useState(null),
    [filter, pick] = useState(sub || ""),
    [query, q] = useState("");
  const { run, busy, error } = useTask();
  async function refresh() {
    const d = await runAction("office");
    set(d);
    return d;
  }
  useEffect(() => {
    run(refresh);
  }, []);
  if (!data)
    return (
      <div className="panel roomy">
        {error || "正在读取班级…"}
        {error && (
          <button className="btn soft" onClick={() => run(refresh)}>
            重试
          </button>
        )}
      </div>
    );
  const { rooms, members } = data;
  const selected = rooms.find((r) => r.id === filter);
  const list = members.filter(
    (m) =>
      (!selected || m.room === selected.id) &&
      m.nickname.includes(query.trim()),
  );
  const pending = list.filter((m) => m.state === "pending"),
    active = list.filter((m) => m.state === "accepted");
  const pupils = Array.from(new Map(active.map((m) => [m.uid, m])).values());
  const count = pupils.reduce((s, x) => s + x.total, 0);
  const average = count
    ? Math.round(pupils.reduce((s, x) => s + (x.sum || 0), 0) / count)
    : "—";
  const byId = (id) => rooms.find((r) => r.id === id);
  function edit(r) {
    modal(
      <RoomForm
        room={r}
        done={async (id) => {
          const d = await refresh();
          if (!r) showQR(d.rooms.find((x) => x.id === id));
          else modal(null);
        }}
      />,
    );
  }
  function showQR(r) {
    modal(<QRCode initial={r} refresh={refresh} />);
  }
  function member(m, state) {
    const update = async () => {
      await runAction("member", { uid: m.uid, room: m.room, state });
      await refresh();
      toast(
        {
          accepted: "申请已通过",
          rejected: "已拒绝申请",
          removed: "已移出班级",
        }[state],
      );
    };
    if (state === "accepted") run(update);
    else
      modal(
        <Confirm
          title={
            state === "removed" ? "将这位学生移出班级？" : "拒绝这条入班申请？"
          }
          text={m.nickname + " · " + byId(m.room).name}
          accept={update}
        />,
      );
  }
  const isHome = view === "dashboard",
    isManage = view === "students",
    isScore = view === "scores",
    isQR = view === "codes";
  const roster = (rows, pending) =>
    rows.length ? (
      <div className="tableBox">
        <table>
          <thead>
            <tr>
              <th>学生昵称</th>
              <th>班级</th>
              {pending ? (
                <th>申请时间</th>
              ) : isScore ? (
                <>
                  <th>答题次数</th>
                  <th>最近成绩</th>
                  <th>平均分</th>
                </>
              ) : (
                <>
                  <th>学习条目</th>
                  <th>入班时间</th>
                </>
              )}
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.uid + m.room}>
                <td>{m.nickname}</td>
                <td>{byId(m.room)?.name}</td>
                {pending ? (
                  <td>{date(m.changed)}</td>
                ) : isScore ? (
                  <>
                    <td>{m.total}</td>
                    <td>{m.latest ?? "—"}</td>
                    <td>{m.avg ?? "—"}</td>
                  </>
                ) : (
                  <>
                    <td>{m.studied}</td>
                    <td>{date(m.changed)}</td>
                  </>
                )}
                <td>
                  <div className="row">
                    {pending ? (
                      <>
                        <button
                          disabled={busy}
                          className="action"
                          onClick={() => member(m, "accepted")}
                        >
                          通过
                        </button>
                        <button
                          className="danger"
                          onClick={() => member(m, "rejected")}
                        >
                          拒绝
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="action"
                          onClick={() => modal(<History member={m} />)}
                        >
                          查看记录
                        </button>
                        {isManage && (
                          <button
                            className="danger"
                            onClick={() => member(m, "removed")}
                          >
                            移出
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <Empty title={pending ? "没有待审核的申请" : "暂无符合条件的学生"} />
    );
  return (
    <>
      <div className="row split toolbar">
        {isManage || isScore ? (
          <div className="row">
            <label className="select">
              <select
                aria-label="筛选班级"
                value={filter}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">全部班级</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <input
              aria-label="查找学生"
              value={query}
              onChange={(e) => q(e.target.value)}
              placeholder="查找学生昵称"
            />
          </div>
        ) : (
          <button className="btn small" onClick={() => edit()}>
            <Plus />
            创建班级
          </button>
        )}
        <button className="link" disabled={busy} onClick={() => run(refresh)}>
          <RefreshCw size={16} />
          刷新
        </button>
      </div>
      {error}
      {(isHome || isScore) && (
        <Stats
          items={[
            [isHome ? "管理班级" : "所选班级", selected ? 1 : rooms.length],
            ["学生人数", pupils.length],
            ["答题次数", count],
            ["平均成绩", average],
          ]}
        />
      )}
      {(isHome || isManage) && (
        <div className="panel roomy">
          <h3>待审核申请（{pending.length}）</h3>
          {roster(pending, true)}
        </div>
      )}
      {(isManage || isScore) && (
        <div className="panel roomy">
          <h3>
            {isScore ? "班级成绩" : "在班学生"}（{active.length}）
          </h3>
          {roster(active, false)}
        </div>
      )}
      {!isManage && !isScore && (
        <div className="panel roomy">
          <h3>{isQR ? "班级专属二维码" : "我的班级"}</h3>
          {!rooms.length ? (
            <Empty title="还没有班级，创建后即可生成专属二维码">
              <button className="btn soft" onClick={() => edit()}>
                新建第一个班级
              </button>
            </Empty>
          ) : (
            rooms.map((r) => (
              <div className="row split record" key={r.id}>
                <div>
                  <b>{r.name}</b>
                  <small>
                    {
                      members.filter(
                        (m) => m.room === r.id && m.state === "accepted",
                      ).length
                    }{" "}
                    名学生 ·{" "}
                    {r.enabled && r.expires > Date.now()
                      ? "班级码有效至 " + date(r.expires)
                      : "班级码已失效"}
                  </small>
                </div>
                <div className="row">
                  {!isQR && (
                    <button className="action" onClick={() => edit(r)}>
                      编辑
                    </button>
                  )}
                  <a className="action" href={"#teacher/students/" + r.id}>
                    {isQR ? "查看申请" : "学生名单"}
                  </a>
                  <button className="btn small soft" onClick={() => showQR(r)}>
                    <QrCode />
                    {isQR ? "管理二维码" : "班级码"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </>
  );
}
export function Confirm({ title, text, accept }) {
  const { modal } = useApp(),
    { run, busy, error } = useTask();
  return (
    <>
      <h2>{title}</h2>
      <p>{text}</p>
      {error}
      <div className="row">
        <button className="btn soft" onClick={() => modal(null)}>
          取消
        </button>
        <button
          disabled={busy}
          className="btn"
          onClick={() =>
            run(async () => {
              await accept();
              modal(null);
            })
          }
        >
          确认
        </button>
      </div>
    </>
  );
}
function History({ member }) {
  const { live } = useApp(),
    { run, error } = useTask();
  const [data, set] = useState(null),
    [row, select] = useState(null);
  useEffect(() => {
    run(async () =>
      set(await runAction("history", { room: member.room, uid: member.uid })),
    );
  }, []);
  if (row)
    return (
      <>
        <button className="back" onClick={() => select(null)}>
          返回个人成绩
        </button>
        <Results row={row} teacher />
      </>
    );
  return (
    <>
      <h2>{member.nickname}的学习记录</h2>
      {error}
      {data && (
        <>
          <p>
            共答题 {data.records.length} 次，平均成绩 {avg(data.records)}
          </p>
          <h3>学习足迹</h3>
          <p>
            {data.read
              .map(
                (id) =>
                  live.find((x) => x.id === id)?.title ||
                  (id === "photo"
                    ? "照片找隐私"
                    : /^s[0-5]$/.test(id)
                      ? scenes[id[1]][1]
                      : "已下架内容"),
              )
              .join("、") || "还没有学习记录"}
          </p>
          <h3>历史成绩与错题</h3>
          {data.records.map((r) => (
            <button
              className="row record split"
              key={r.id}
              onClick={() => select(r)}
            >
              <span>
                {r.title}
                <small>{date(r.created)}</small>
              </span>
              <b>{r.score} 分</b>
              <span className="action">查看解析</span>
            </button>
          ))}
          {!data.records.length && <Empty title="暂无答题记录" />}
        </>
      )}
    </>
  );
}
function RoomForm({ room, done }) {
  const [name, set] = useState(room?.name || ""),
    [days, time] = useState(7);
  const { run, error, busy } = useTask();
  function save(e) {
    e.preventDefault();
    run(async () => {
      let r = await runAction(room ? "updateRoom" : "create", {
        room: room?.id,
        name,
        days,
        op: "rename",
      });
      await done(r.id);
    });
  }
  return (
    <form className="form" onSubmit={save}>
      <h2>{room ? "编辑班级" : "创建班级"}</h2>
      <label>
        班级名称
        <input
          required
          maxLength={30}
          value={name}
          onChange={(e) => set(e.target.value)}
          placeholder="例如 五年级一班"
        />
      </label>
      {!room && <Days days={days} time={time} />}
      {error}
      <button disabled={busy} className="btn">
        {room ? "保存修改" : "创建并生成二维码"}
      </button>
    </form>
  );
}
function Days({ days, time }) {
  return (
    <label>
      二维码有效期
      <span className="select">
        <select value={days} onChange={(e) => time(+e.target.value)}>
          {[1, 7, 30, 90].map((n) => (
            <option value={n} key={n}>
              {n} 天
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
function QRCode({ initial, refresh }) {
  const [room, set] = useState(initial),
    [days, time] = useState(7),
    [image, draw] = useState(""),
    [confirm, ask] = useState(""),
    [msg, done] = useState("");
  const { run, busy, error } = useTask();
  const valid = room.enabled && room.expires > Date.now();
  const classCode = room.code;
  useEffect(() => {
    draw("");
    if (!valid) return;
    try {
      const qr = qrcode(0, "M");
      qr.addData(classCode);
      qr.make();
      let c = document.createElement("canvas"),
        n = qr.getModuleCount(),
        scale = 12;
      c.width = c.height = (n + 8) * scale;
      let ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#083052";
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (qr.isDark(i, j))
            ctx.fillRect((j + 4) * scale, (i + 4) * scale, scale, scale);
      draw(c.toDataURL("image/png"));
    } catch {
      done("生成二维码失败，请使用班级码。");
    }
  }, [classCode, valid]);
  function update(op) {
    run(async () => {
      await runAction("updateRoom", { op, room: room.id, days });
      let d = await refresh();
      set(d.rooms.find((r) => r.id === room.id));
      ask("");
      done(
        {
          rotate: "已生成新码。",
          expiry: "有效期已更新。",
          disable: "已停用。",
        }[op],
      );
    });
  }
  return (
    <div className="qr form">
      <h2>{room.name}</h2>
      {valid ? (
        <>
          {image && (
            <img
              className="qrcode"
              width="232"
              height="232"
              src={image}
              alt="班级二维码"
            />
          )}
          <div className="center">
            <b className="code">{room.code}</b>
            <p>仅限本机 · 有效至 {date(room.expires)}</p>
          </div>
          <div className="row centered">
            <a className="btn small" href={"#join/" + room.code}>
              以学生身份申请
            </a>
            {image && (
              <a
                href={image}
                className="btn small"
                download={room.name + "-班级码.png"}
              >
                <Download />
                下载二维码
              </a>
            )}
            <button
              className="btn small soft"
              onClick={() =>
                run(async () => {
                  try {
                    await navigator.clipboard.writeText(classCode);
                    done("已复制班级码。");
                  } catch {
                    done(classCode);
                  }
                })
              }
            >
              <Copy />
              复制班级码
            </button>
          </div>
        </>
      ) : (
        <p>
          当前二维码{room.enabled ? "已过期" : "已停用"}，重新生成后才可加入。
        </p>
      )}
      <Days days={days} time={time} />
      {confirm ? (
        <div className="note">
          <p>
            确认{confirm === "disable" ? "停用" : "重新生成"}
            ？原班级码将立即失效，已入班学生不受影响。
          </p>
          <div className="row">
            <button
              className="action"
              disabled={busy}
              onClick={() => update(confirm)}
            >
              确认
            </button>
            <button onClick={() => ask("")}>取消</button>
          </div>
        </div>
      ) : (
        <div className="row split">
          {!!valid && (
            <button
              className="action"
              disabled={busy}
              onClick={() => update("expiry")}
            >
              从现在起更新有效期
            </button>
          )}
          <button className="action" onClick={() => ask("rotate")}>
            重新生成
          </button>
          {!!valid && (
            <button className="danger" onClick={() => ask("disable")}>
              停用
            </button>
          )}
        </div>
      )}
      {error}
      {msg && <p className="green">{msg}</p>}
      <a className="action" href={"#teacher/students/" + room.id}>
        查看入班申请
      </a>
    </div>
  );
}
