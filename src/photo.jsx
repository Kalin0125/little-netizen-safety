import { useState } from "react";
import { Check, Gift, Phone, PackageOpen, School } from "lucide-react";
import { useApp } from "./ui.jsx";

const objects = [
  [
    PackageOpen,
    "快递单",
    "彩虹小区 3 栋 201 室",
    "小禾 收",
    "地址和收件人能暴露住处。把快递单完全裁掉。",
  ],
  [
    Gift,
    "生日贺卡",
    "生日快乐！",
    "愿你每天开心",
    "只有普通祝福，不包含身份信息，可以保留。",
  ],
  [
    School,
    "校园卡",
    "向日葵小学",
    "五（2）班 · 小禾",
    "校名、班级和昵称组合起来，可能让人找到你。",
  ],
  [
    Phone,
    "联系电话",
    "138 00•• ••••",
    "记得回电",
    "电话便签上有联系方式。即使部分数字模糊，也要完整遮住。",
  ],
];
export function Photo() {
  const { study } = useApp();
  const [selected, set] = useState([]),
    [done, finish] = useState(false);
  const correct = selected.length === 3 && !selected.includes(1);
  return (
    <div className="reading">
      <a className="back" href="#scene">
        返回情景列表
      </a>
      <div className="panel roomy">
        <h2>照片里的隐私，找到了吗？</h2>
        <p>
          小禾想分享刚收到的生日礼物。点选桌上需要遮住的物品，再检查自己的判断。
        </p>
        <div className="desk">
          {objects.map(([I, title, a, b], i) => (
            <button
              key={title}
              disabled={done}
              aria-pressed={selected.includes(i)}
              onClick={() =>
                set(
                  selected.includes(i)
                    ? selected.filter((x) => x !== i)
                    : [...selected, i],
                )
              }
            >
              <span>
                <I size={22} />
                {title}
              </span>
              <b>{a}</b>
              {b}
              {selected.includes(i) && (
                <i>
                  <Check />
                </i>
              )}
            </button>
          ))}
        </div>
        <p className="minor">
          模拟照片，信息均为虚构。已选择 {selected.length} 处。
        </p>
        {done ? (
          <>
            <div className={"feedback " + (correct ? "" : "caution")}>
              <h3>{correct ? "三处隐私都找到了！" : "再看看这几处"}</h3>
              {objects.map(
                ([, title, , , tip], i) =>
                  (correct ? i !== 1 : selected.includes(i) !== (i !== 1)) && (
                    <p key={title}>
                      <b>{title}　</b>
                      {tip}
                    </p>
                  ),
              )}
            </div>
            <div className="row">
              <button
                className="btn soft"
                onClick={() => {
                  set([]);
                  finish(false);
                }}
              >
                再找一次
              </button>
              <a className="btn" href="#quiz/1">
                隐私保护答题
              </a>
              <a className="action" href="#lesson/1">
                复习相关知识
              </a>
            </div>
          </>
        ) : (
          <button
            className="btn"
            disabled={!selected.length}
            onClick={() => {
              finish(true);
              if (correct) study("photo");
            }}
          >
            检查答案
          </button>
        )}
      </div>
    </div>
  );
}
