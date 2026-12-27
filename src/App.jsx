import logo from "../assets/favicon.svg";
import hero from "../assets/hero.webp";
import { useEffect, useState, useRef } from "react";
import {
  BookOpen,
  ClipboardPenLine,
  Gamepad2,
  QrCode,
  School,
  GraduationCap,
  ShieldCheck,
  Flame,
  Files,
  Menu,
  X,
  HeartHandshake,
} from "lucide-react";
import { themes } from "./data/lessons.js";
import {
  Context,
  runAction,
  useApp,
  route,
  TopicIcon,
  HeaderLine,
  Empty,
  ArticleCard,
} from "./ui.jsx";
import {
  Quiz,
  Practice,
  Scenarios,
  MyStudy,
  Parent,
  Story,
  Library,
} from "./learning.jsx";
import { Teacher, Join } from "./classroom.jsx";

const nav = [
  ["home", "首页"],
  ["lesson", "安全知识"],
  ["example", "安全案例"],
  ["quiz", "在线答题"],
  ["scene", "情景模拟"],
  ["me", "我的学习"],
];
const empty = {
  items: [],
  mine: [],
  profile: { nickname: "小禾" },
  read: [],
  records: [],
};
export default function Station() {
  const [path, setPath] = useState("home"),
    [data, setData] = useState(empty),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [msg, setMsg] = useState(""),
    [menu, setMenu] = useState(false),
    [dialog, modal] = useState(null);
  const timeout = useRef(),
    requestId = useRef(0);
  const [page, arg, sub] = path.split("/");
  function toast(text) {
    setMsg(text);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setMsg(""), 2400);
  }
  async function reload() {
    const id = ++requestId.current;
    try {
      const json = await runAction("home", {
        teacherView: route().split("/")[0] === "teacher",
      });
      if (requestId.current !== id) return;
      setData(json);
      setError("");
    } catch {
      setError("读取本机学习记录失败，请重新加载页面。");
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    const change = () => {
      setPath(route());
      setMenu(false);
      modal(null);
      setMsg("");
      window.scrollTo(0, 0);
    };
    const entry = new URLSearchParams(location.search);
    const start = entry.get("join");
    const page = entry.get("page");
    if (page && /^(teacher|me|join)(\/[A-Z2-9]{12})?$/.test(page))
      history.replaceState({}, "", location.pathname + "#" + page);
    if (start && /^[A-Za-z2-9]{12}$/.test(start))
      history.replaceState({}, "", location.pathname + "#join/" + start);
    change();
    reload();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!dialog && !menu) return;
    const exit = (e) => {
      if (e.key === "Escape") {
        modal(null);
        setMenu(false);
      }
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [dialog, menu]);
  useEffect(() => {
    if (
      ready &&
      ["teacher", "me", "join", "lesson", "example", "quiz", "home"].includes(
        page,
      )
    )
      reload();
  }, [path]);
  const profile = data.profile,
    live = data.items.filter((x) => x.status === "live");
  async function study(item) {
    if (!ready || data.read.includes(item)) return;
    if (profile) {
      try {
        await runAction("study", { item });
      } catch (e) {
        toast(e.message);
        return;
      }
    }
    setData((d) => {
      const read = [...new Set([...d.read, item])];

      return { ...d, read };
    });
  }
  function record(row) {
    setData((d) => {
      const records = [row, ...d.records.filter((x) => x.id !== row.id)];
      return { ...d, records };
    });
  }
  const api = {
    ...data,
    live,
    path,
    page,
    arg,
    sub,
    profile,
    toast,
    reload,
    ready,
    study,
    record,
    modal,
  };
  const active =
    page === "story"
      ? live.find((x) => x.id === arg)?.kind || "lesson"
      : page === "practice"
        ? "quiz"
        : page;
  const pages = {
    home: Home,
    lesson: Library,
    example: Library,
    story: Story,
    quiz: Quiz,
    practice: Practice,
    scene: Scenarios,
    me: MyStudy,
    parent: Parent,
    teacher: Teacher,
    join: Join,
  };
  let View = Object.hasOwn(pages, page) ? pages[page] : Home;
  return (
    <Context.Provider value={api}>
      <header className="topbar">
        <div className="wrap bar">
          <a className="brand" href="#home">
            <img width="43" height="45" src={logo} alt="" />
            小网民安全站
          </a>
          <nav className={menu ? "open" : ""} onClick={() => setMenu(false)}>
            {nav.map(([key, t]) => (
              <a
                key={key}
                href={"#" + key}
                aria-current={active === key ? "page" : undefined}
              >
                {t}
              </a>
            ))}
            <a className="mobile" href="#join">
              扫码加入班级
            </a>
            <a className="mobile" href="#parent">
              家长安全指南
            </a>
          </nav>
          <div className="topactions">
            <a href="#join" className="link join">
              <QrCode size={18} />
              加入班级
            </a>
            <div role="group" aria-label="切换身份" className="roleSwitch">
              <a
                href="#home"
                aria-current={page !== "teacher" ? "true" : undefined}
              >
                <School size={17} />
                学生端
              </a>
              <a
                href="#teacher"
                aria-current={page === "teacher" ? "true" : undefined}
              >
                <GraduationCap size={19} />
                教师端
              </a>
            </div>
            <button
              aria-expanded={menu}
              aria-label="打开导航"
              className="menu iconbutton"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className={"wrap main " + (page === "teacher" ? "blue" : "")}>
        {error && (
          <div className="alert">
            {error}
            <button onClick={reload}>重试</button>
          </div>
        )}
        {!ready && page !== "home" ? (
          <div className="load">正在打开安全站…</div>
        ) : (
          <View key={path} />
        )}
      </main>
      <footer>
        <div className="wrap row split">
          <span className="row">
            <ShieldCheck size={19} />
            小网民安全站
          </span>
          <div className="row">
            <a href="#parent">家长安全指南</a>
            <a href="#join">扫码加入班级</a>
            <a href="#teacher">教师管理端</a>
          </div>
        </div>
      </footer>
      {dialog && <Modal close={() => modal(null)}>{dialog}</Modal>}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
function Modal({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogbody">
        <button className="close iconbutton" onClick={close} aria-label="关闭">
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Home() {
  const { live } = useApp();
  return (
    <>
      <section className="banner">
        <img
          className="heroart"
          src={hero}
          alt="两名小学生和安全小机器人一起学习上网知识"
        />
        <div className="heroCopy">
          <div className="kicker">
            <ShieldCheck size={18} strokeWidth={2.5} />
            青少年网络安全练习站
          </div>
          <h1>
            安全上网，<em>快乐成长</em>
          </h1>
          <p>看案例、做练习，学会识别风险，保护自己。</p>
          <div className="heroBtns row">
            <a className="btn" href="#quiz">
              <ClipboardPenLine />
              在线答题
            </a>
            <a className="btn white" href="#scene">
              <Gamepad2 />
              情景模拟
            </a>
          </div>
        </div>
      </section>
      <section className="block">
        <HeaderLine icon={BookOpen} title="六大安全主题" />
        <div className="topics">
          {themes.map((t, i) => (
            <a key={i} className={"topic tint" + i} href={"#lesson/" + i}>
              <TopicIcon n={i} />
              <strong>{t}</strong>
            </a>
          ))}
        </div>
      </section>
      <section className="twocol homeLists">
        {["lesson", "example"].map((kind, i) => (
          <div className="panel list" key={kind}>
            <HeaderLine
              icon={i ? Files : Flame}
              title={i ? "典型案例" : "热门知识"}
              href={"#" + kind}
              color={i ? "violet" : "orange"}
            />
            {live
              .filter((x) => x.kind === kind)
              .slice(0, 4)
              .map((x) => (
                <ArticleCard key={x.id} item={x} small />
              ))}
            {!live.some((x) => x.kind === kind) && (
              <Empty title="暂时没有已发布的内容" />
            )}
          </div>
        ))}
      </section>
      <div className="family row split">
        <div className="row">
          <HeartHandshake size={30} />
          <div>
            <h3>家长安全指南</h3>
            <p>陪孩子一起练习，遇到麻烦时，让孩子知道可以找谁。</p>
          </div>
        </div>
        <a href="#parent" className="btn soft">
          查看指南
        </a>
      </div>
    </>
  );
}
