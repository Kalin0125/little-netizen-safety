import { useState } from "react";
import { Plus } from "lucide-react";
import { useApp, runAction, Empty } from "./ui.jsx";
import { themes, names } from "./data/lessons.js";
import { Confirm } from "./classroom.jsx";
export function ContentEditor({ kind }) {
  const { items, modal, toast, reload } = useApp();
  const [term, search] = useState(""),
    [topic, set] = useState(-1),
    [status, show] = useState("");
  const rows = items.filter(
    (x) =>
      x.kind === kind &&
      (topic < 0 || x.topic === topic) &&
      (!status || x.status === status) &&
      x.title.includes(term.trim()),
  );
  async function change(x, status) {
    await runAction("status", { item: { id: x.id, status } });
    await reload();
    toast(
      status === "deleted" ? "已删除" : status === "live" ? "已发布" : "已下架",
    );
  }
  function update(x) {
    modal(
      <Edit
        kind={kind}
        initial={
          x || {
            kind,
            topic: Math.max(0, topic),
            type: "单选题",
            options: ["", "", ""],
            answer: 0,
            status: "draft",
          }
        }
      />,
    );
  }
  return (
    <div>
      <div className="row split toolbar">
        <div className="row">
          <span className="select">
            <select
              aria-label="分类"
              value={topic}
              onChange={(e) => set(+e.target.value)}
            >
              <option value={-1}>全部分类</option>
              {themes.map((t, i) => (
                <option key={t} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </span>
          <span className="select">
            <select
              aria-label="发布状态"
              value={status}
              onChange={(e) => show(e.target.value)}
            >
              <option value="">全部状态</option>
              <option value="live">已发布</option>
              <option value="draft">未发布</option>
            </select>
          </span>
          <input
            placeholder="搜索标题或题干"
            aria-label="关键词"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <button className="btn small" onClick={() => update()}>
          <Plus />
          新增{names[kind]}
        </button>
      </div>
      <div className="panel roomy">
        <p className="minor">
          共 {rows.length} 条 · 发布后可切换到本浏览器的学生端查看。
        </p>
        {rows.map((x) => (
          <div className="record row split" key={x.id}>
            <div className="itemname">
              <b>{x.title}</b>
              <small>
                {themes[x.topic]}　{x.type || ""}　
                {x.status === "live" ? "已发布" : "未发布"}
              </small>
            </div>
            <div className="row">
              <button className="action" onClick={() => update(x)}>
                编辑
              </button>
              <button
                className="action"
                onClick={() =>
                  change(x, x.status === "live" ? "draft" : "live").catch((e) =>
                    toast(e.message),
                  )
                }
              >
                {x.status === "live"
                  ? kind === "question"
                    ? "停用"
                    : "下架"
                  : "发布"}
              </button>
              <button
                className="danger"
                onClick={() =>
                  modal(
                    <Confirm
                      title={"确定删除这条" + names[kind] + "？"}
                      text={x.title + "。删除后无法恢复，已有成绩将保留。"}
                      accept={() => change(x, "deleted")}
                    />,
                  )
                }
              >
                删除
              </button>
            </div>
          </div>
        ))}
        {!rows.length && <Empty title="没有找到匹配的内容" />}
      </div>
    </div>
  );
}
function Edit({ kind, initial }) {
  const { reload, toast, modal } = useApp();
  const [v, update] = useState(initial),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const q = kind === "question",
    judge = v.type === "判断题",
    lesson = kind === "lesson";
  const set = (key, value) => update((old) => ({ ...old, [key]: value }));
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    fail("");
    try {
      await runAction("save", {
        item: {
          ...v,
          status: e.nativeEvent.submitter?.value === "live" ? "live" : "draft",
        },
      });
      await reload();
      toast("保存成功");
      modal(null);
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  const field = (key, title, max = 800) => (
    <label key={key}>
      {title}
      <textarea
        rows={key === "body" ? 7 : 3}
        required
        maxLength={max}
        value={v[key] || ""}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  return (
    <form className="form" onSubmit={save}>
      <h2>
        {v.id ? "编辑" : "新增"}
        {names[kind]}
      </h2>
      <label>
        所属主题
        <span className="select">
          <select
            value={v.topic}
            onChange={(e) => set("topic", +e.target.value)}
          >
            {themes.map((t, i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
        </span>
      </label>
      {q && (
        <label>
          题型
          <span className="select">
            <select
              value={v.type}
              onChange={(e) =>
                update({
                  ...v,
                  type: e.target.value,
                  options: judge ? ["", "", ""] : ["正确", "错误"],
                  answer: 0,
                })
              }
            >
              <option>单选题</option>
              <option>判断题</option>
            </select>
          </span>
        </label>
      )}
      <label>
        {q ? "题干" : "标题"}
        <input
          required
          maxLength={120}
          value={v.title || ""}
          onChange={(e) => set("title", e.target.value)}
        />
      </label>
      {q ? (
        <>
          <div className="form">
            <b>选择正确答案</b>
            {v.options.map((opt, i) => (
              <div className="row option" key={i}>
                <label className="row">
                  <input
                    type="radio"
                    checked={v.answer === i}
                    name="correct"
                    value={i}
                    onChange={() => set("answer", i)}
                  />
                  {"ABCD"[i]}
                </label>
                <input
                  readOnly={judge}
                  required
                  aria-label={"选项" + "ABCD"[i]}
                  maxLength={100}
                  value={opt}
                  onChange={(e) =>
                    set(
                      "options",
                      v.options.map((s, j) => (i === j ? e.target.value : s)),
                    )
                  }
                />
              </div>
            ))}
            {!judge && (
              <div className="row">
                {v.options.length < 4 && (
                  <button
                    type="button"
                    className="action"
                    onClick={() => set("options", [...v.options, ""])}
                  >
                    增加选项
                  </button>
                )}
                {v.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        ...v,
                        options: v.options.slice(0, -1),
                        answer: Math.min(v.answer, v.options.length - 2),
                      })
                    }
                  >
                    移除末项
                  </button>
                )}
              </div>
            )}
          </div>
          {field("why", "答案解析")}
        </>
      ) : (
        <>
          {field("intro", lesson ? "内容简介" : "案例背景")}
          {lesson
            ? field("body", "知识正文（换行分段）", 6000)
            : [
                ["risk", "风险分析"],
                ["action", "正确处理方法"],
                ["tip", "防范建议"],
              ].map(([k, n]) => field(k, n, 1500))}
        </>
      )}
      {error && <p className="red">{error}</p>}
      <div className="row">
        <button className="btn" value="live" disabled={busy}>
          保存并发布
        </button>
        <button className="btn soft" value="draft" disabled={busy}>
          {v.status === "live" ? "保存并下架" : "保存为草稿"}
        </button>
      </div>
    </form>
  );
}
