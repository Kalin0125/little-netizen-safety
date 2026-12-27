import { createRoot } from "react-dom/client";
import Station from "./App.jsx";
import { initialize } from "./db/store.js";
import "./styles.css";

const mount = document.getElementById("app");
initialize()
  .then(() => {
    createRoot(mount).render(<Station />);
  })
  .catch((error) => {
    console.error("初始化学习站失败", error);
    mount.textContent =
      "本机数据库未能打开，请用新版 Chrome 或 Edge 重新打开 index.html。";
  });
