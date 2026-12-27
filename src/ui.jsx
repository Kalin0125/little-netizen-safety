import { createContext, useContext, useState } from "react";
import { themes } from "./data/lessons.js";
import { CircleCheck, Inbox, CheckCircle2, XCircle } from "lucide-react";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const go = (to) => {
  location.hash = to;
};
export const route = () => location.hash.slice(1) || "home";
export const date = (n) =>
  new Date(n).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
export const avg = (rows) =>
  rows.length
    ? Math.round(rows.reduce((n, x) => n + x.score, 0) / rows.length)
    : "—";

export { runAction } from "./db/store.js";

export const TopicIcon = ({ n }) => (
  <span
    className="sprite"
    aria-hidden="true"
    style={{
      backgroundPosition: (n % 3) * 50 + "% " + (n > 2 ? 100 : 0) + "%",
    }}
  />
);
export const HeaderLine = ({ icon: Icon, title, href, color = "" }) => (
  <div className="row split line">
    <h2 className="row">
      <Icon size={25} strokeWidth={2.35} className={color} />
      {title}
    </h2>
    {href && <a href={href}>查看全部</a>}
  </div>
);
export const HeroTitle = ({ icon: Icon, title, sub, children }) => (
  <div className="pageTitle row split">
    <div>
      <h1 className="row">
        {Icon && <Icon size={30} />}
        {title}
      </h1>
      {sub && <p>{sub}</p>}
    </div>
    {children}
  </div>
);
export const Empty = ({ title = "暂无记录", children }) => (
  <div className="empty">
    <Inbox size={34} />
    <p>{title}</p>
    {children}
  </div>
);
export const Filter = ({ value, set }) => (
  <div className="tabs">
    {["全部主题", ...themes].map((t, i) => (
      <button
        key={t}
        className={value === i - 1 ? "on" : ""}
        onClick={() => set(i - 1)}
      >
        {t}
      </button>
    ))}
  </div>
);
export function ArticleCard({ item: x, small }) {
  const { read } = useApp();
  return (
    <a
      className={small ? "short row" : "panel articlecard"}
      href={"#story/" + x.id}
    >
      {small ? (
        <>
          <span className={"tag tint" + x.topic}>
            {
              ["防诈骗", "护隐私", "防欺凌", "防沉迷", "上网常识", "辨信息"][
                x.topic
              ]
            }
          </span>
          <strong>{x.title}</strong>
        </>
      ) : (
        <>
          <div className="row split">
            <span className={"tag tint" + x.topic}>{themes[x.topic]}</span>
            {read.includes(x.id) && (
              <span className="link">
                <CircleCheck size={16} />
                已学习
              </span>
            )}
          </div>
          <h3>{x.title}</h3>
          <p>{x.intro}</p>
          <span className="action">
            {x.kind === "lesson" ? "阅读知识" : "分析案例"}
          </span>
        </>
      )}
    </a>
  );
}
export function Results({ row, teacher = false }) {
  const [wrong, setWrong] = useState(false);
  const bad = row.details.filter((x) => x.answer !== x.pick);
  return (
    <div className="results">
      <div className="row split">
        <div>
          <h2>{row.title}</h2>
          <p>
            {date(row.created)} · 答对 {row.details.length - bad.length} /{" "}
            {row.details.length} 题
          </p>
        </div>
        <b className="score">{row.score} 分</b>
      </div>
      <div className="tabs">
        <button className={!wrong ? "on" : ""} onClick={() => setWrong(false)}>
          全部解析
        </button>
        <button className={wrong ? "on" : ""} onClick={() => setWrong(true)}>
          只看错题（{bad.length}）
        </button>
      </div>
      {(wrong ? bad : row.details).map((x) => (
        <div key={x.id} className="answer">
          <h3 className="row">
            {x.pick === x.answer ? (
              <CheckCircle2 className="green" />
            ) : (
              <XCircle className="red" />
            )}
            {x.title}
          </h3>
          <p>
            {teacher ? "学生" : "你的"}答案　{x.options[x.pick]}
          </p>
          <p className="green">正确答案　{x.options[x.answer]}</p>
          <div className="note">{x.why}</div>
          {!teacher && (
            <a className="action" href={"#lesson/" + x.topic}>
              回顾{themes[x.topic]}
            </a>
          )}
        </div>
      ))}
      {wrong && !bad.length && <Empty title="全部答对了！" />}
    </div>
  );
}
