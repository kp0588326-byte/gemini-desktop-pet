# 🐾 Gemini 娘 Windows 独立桌面宠物（Tauri v2 低内存重构版）

> **开源声明与项目定位**：本项目并非原版项目的简单复制，而是基于 **MIT 协议**、在完整署名致谢上游开源社区素材与灵感的基础上，**从零使用 Rust + Tauri v2 重新架构实现的独立 Windows 系统级桌面宠物**——彻底脱离 Antigravity 宿主窗口运行，并围绕**低内存常驻、任务栏自动巡逻、番茄钟与久坐提醒、饭点智能动画**进行了深度改造与功能扩展。

---

## 🤝 上游来源与致谢（明确区分：哪些复用 / 参考自谁）

本项目的美术动画、音效素材及部分交互理念源自以下优秀 **MIT 开源项目**（完整许可证全文见 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)）：

| 上游项目 | 协议 | 本项目复用或参考的具体内容 |
| :--- | :--- | :--- |
| **[Chenxuan-Xie/antigravity-gemini-pet](https://github.com/Chenxuan-Xie/antigravity-gemini-pet)** | MIT | • **复用素材**：首帧占位图 `assets/sprites/idle.png`；以及 18 款核心 + 88 款扩展（共 106 款）原生 `720p 24fps VP9-Alpha` 透明 `.webm` 动画（本仓库**不二次打包分发 `.webm`**，仅通过脚本从原作者仓库/Release 在线拉取，并支持自动复用本机已安装的 `~/.gemini/antigravity-gemini-pet/assets`）。<br>• **参考设计**：106 项动作 ID 命名规范、点击互动 / 拖拽抛掷 / 节日氛围 / 零气泡 / 贴边隐藏等基础桌宠交互理念。 |
| **[oliverpan0755/antigravity-pet](https://github.com/oliverpan0755/antigravity-pet)** | MIT | • **复用素材**：7 组定制 `.wav` 音效（`alert.wav`, `bonk.wav`, `hiss.wav`, `land.wav`, `nom.wav`, `nya.wav`, `palm.wav`）。<br>• **参考灵感**：粉金异瞳 Gemini 猫娘角色造型设定。 |
| **[PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet)** | MIT | • **参考设计**：106 项桌面宠物动作分类体系、A/B 双缓冲零闪烁播放管线思路、公历+农历节日时段感知与重力抛掷物理交互启发。 |

> **形象与非商业声明**：粉金异瞳 Gemini 猫娘为社区二次创作形象，**非 Google / Gemini 官方形象**；所有动画与音效素材仅用于开源社区非商业交流与个人桌面美化，请勿用于商业用途。

---

## 🆕 本项目的独立重构与新增改进（与原版有何不同）

本项目**未复用原版的 CDP 注入器（`boot-pet.cjs` / `launch-pet.cjs`）和 Node.js 本地服务（`pet-server.mjs`）**，所有 Rust 后端与前端代码均为独立编写：

| 对比维度 | 原版 `antigravity-gemini-pet` | 本项目 `gemini-desktop-pet`（我们的改进） |
| :--- | :--- | :--- |
| **运行形态** | 通过 CDP 注入到 **Antigravity 2.0 窗口内部**，关闭 Antigravity 即消失 | **完全独立的 Windows 系统级桌宠**（Rust + Tauri v2 + 系统 WebView2），脱离任何宿主软件，常驻桌面与系统托盘 |
| **本地服务与内存占用** | 需额外常驻一个 Node.js HTTP 服务进程（`pet-server.mjs`，额外 ~30–50 MB） | **零 Node 进程**：Rust 内置自定义 `petasset://` 协议（支持 HTTP 206 Range 流式读取与路径白名单防护） |
| **低内存专项优化** | 720p 原片直接在宿主窗口内渲染 | ① `280×340` 紧凑透明窗 + 25Hz Rust 指针命中检测实现**透明区精准鼠标穿透**；<br>② A/B 视频切完后立即 `pause + removeAttribute('src') + load()` 主动释放旧 VP9 解码缓冲；<br>③ 控制中心独立成按需窗口，关闭即销毁 WebView 释放内存；<br>④ 新增 **`optimize-assets-320p.ps1` + 320p 优先模式**，可将 720p 无损透明缩至 320p，常驻内存压至约 **40~80 MB** |
| **任务栏自动巡逻** | 无（停靠输入框或窗口内拖拽） | **新增**：Rust 读取 Windows 显示器 `work_area`（自动排除任务栏高度），沿任务栏上沿自主散步、自动水平翻转朝向、边界东张西望、3 档巡逻速度，悬停/拖拽/专注时自动暂停 |
| **番茄钟 & 久坐提醒** | 无 | **新增**：内置 25/5、45/10、50/10 预设及自定义周期、桌宠底部极简悬浮倒计时胶囊、专注期安静陪伴、完成庆祝与 Windows 原生桌面通知；独立久坐喝水提醒（默认 45 分钟）与一键「已活动」重置 |
| **饭点智能动画** | 仅手动点播或随机池 | **新增**：按早/午/下午茶/晚/深夜 5 个可自定义时段，每天每时段自动触发一次美食/关怀动画（仅装 18 核心包时自动优雅降级为 `eat_token`），并新增「今天吃什么」随机抽餐功能 |
| **Windows 原生集成与分发** | PowerShell 脚本包装快捷方式启动 | **新增**：原生 Windows 系统托盘菜单、原生开机自启（`tauri-plugin-autostart`）、原生桌面通知（`tauri-plugin-notification`），以及 **GitHub Actions 云端自动构建** NSIS 安装包与免安装便携版 |
| **AI 状态联动 / Token 消耗** | 通过 CDP 监听 Antigravity 6 态工作联动 | **纯本地离线、0 Token 消耗**（不读取或注入 Antigravity，也不调用任何大模型 API） |

---

## 🚀 在 Windows 上获取与使用

### 方式 A：直接下载 GitHub Releases 编好的 `.exe`（最省心，无需本机装 Rust / C++）
1. 打开本仓库的 **Releases** 页面，下载：
   - **安装包**：`Gemini Desktop Pet_1.0.0_x64-setup.exe`（NSIS 安装向导），或
   - **绿色便携包**：`gemini-desktop-pet-windows-portable.zip`（解压双击 `gemini-desktop-pet.exe` 即用）。
2. 如果你电脑上之前**已经装过** `antigravity-gemini-pet`，打开本桌宠后会自动识别 `~/.gemini/antigravity-gemini-pet/assets` 里的动画，无需重复下载！

### 方式 B：在 Windows 本地自行编译
确保本机已安装 [Node.js 22 LTS](https://nodejs.org/)、[Rustup](https://rustup.rs/) 与 Visual Studio C++ 生成工具：

```powershell
npm install
npm test
npm run build
```

---

## 📦 下载动画素材（从原作者公开仓库拉取）

软件内置了 `idle.png` 与 7 组 `.wav` 音效，运行下方脚本即可直接从原作者仓库下载透明 `.webm` 动画到 `%APPDATA%\com.community.gemini-desktop-pet\assets\webm`：

```powershell
# 1. 下载 18 款核心动画（约 55 MB，快速体验）
powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack core

# 2. 或下载全部 106 款高清动画（约 356 MB，解锁全部美食/节日/才艺）
powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack full
```

### ⚡ 可选：生成 320p 超低内存版素材（推荐 8GB 内存电脑）
如果本机装有 `ffmpeg`（`winget install Gyan.FFmpeg`），运行一次即可生成 320p 透明 WebM（在 72~180px 桌宠尺寸下清晰度无差异，但解码内存与硬盘占用大幅降低）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\optimize-assets-320p.ps1
```
完成后右键桌宠点击 **「🔄 重新扫描素材」** 即刻热生效。

---

## 📜 开源协议

本项目原创代码基于 **MIT License** 开源，详见 [`LICENSE`](LICENSE)；第三方素材与设计参考的完整版权声明与 MIT 协议全文详见 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)。
