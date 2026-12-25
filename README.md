# 🐾 Gemini 娘 Windows 独立桌面宠物（Tauri v2 低内存版）

基于 **Tauri v2 + Windows 原生 WebView2 + 零框架原生前端** 构建的轻量级 Windows 独立桌面宠物，完全脱离 Antigravity 窗口独立运行在系统桌面上。

- **零 Token 消耗**：纯本地运行，不调用任何大模型 API，离线可用。
- **超低内存占用**：无独立 Electron 内核、无额外 Node.js 后端进程；主窗口紧凑尺寸 + A/B 视频播完即释放解码器 + 按需销毁控制面板窗口 + 可选 `320p` 透明动画优化，常驻内存约 **40 ~ 80 MB**。
- **100% 兼容 106 款动画素材**：复用 MIT 开源仓库 [Chenxuan-Xie/antigravity-gemini-pet](https://github.com/Chenxuan-Xie/antigravity-gemini-pet) 的原生 VP9-Alpha 透明 `.webm` 动画与 7 组 `.wav` 音效，如果你电脑上之前已经装过 Antigravity 桌宠，程序会自动识别 `~/.gemini/antigravity-gemini-pet/assets` 直接免重复下载！

---

## ✨ 核心功能

1. **桌面透明置顶 & 精准鼠标穿透**
   - 仅桌宠本体、文字气泡与悬浮菜单响应点击，其余透明区域 100% 穿透不遮挡正常办公。
   - 左键轻戳触发 5 组互动动画 + 萌音 + 好感度；长按全屏拖拽与重力抛掷弹跳；`Ctrl + 滚轮` 无级缩放（`72~200px`）；支持贴边藏起小露头与零文字气泡模式。
2. **🐾 任务栏自动巡逻**
   - 自动读取 Windows 显示器 `work_area`（精准贴齐任务栏上沿），定时左右散步、自动翻转朝向、到边界东张西望或随机做日常动作；鼠标悬停、拖拽、勿扰或番茄钟专注时自动暂停。
3. **🍅 番茄钟 & 💧 久坐提醒**
   - 内置 25/5、45/10、50/10 预设及自定义专注/短休/长休周期；专注期间底部显示极简迷你倒计时胶囊，结束后播放庆祝动画 + 提示音 + Windows 系统通知。
   - 独立久坐提醒（默认 45 分钟），到点触发伸懒腰/敲桌动画提醒起身喝水，点击气泡「已活动」一键重置。
4. **🍜 饭点智能动画 & 「今天吃什么」**
   - 自动感知早/午/下午茶/晚/深夜 5 个时段（均可自定义时间），每天每时段温柔提醒一次并自动播放对应美食动画（如火锅、大闸蟹、面条、早餐等；仅装 18 核心包时自动优雅回退到 `eat_token`）。
   - 右键或托盘随时点「今天吃什么」，帮你随机抽一顿美食！
5. **🏮 公历 + 农历节日氛围 & 控制中心**
   - 零依赖中国农历引擎，自动识别春节、元宵、端午、七夕、中秋、情人节、万圣节、圣诞节、深夜暖灯。
   - 系统托盘常驻、支持开机自启；右键打开独立的「106 动作图鉴与设置中心」，关闭面板窗口即彻底释放 WebView 内存。

---

## 🚀 在 Windows 上构建与使用

### 方式 A：通过 GitHub Actions 云端一键编译（无需本机装 Rust，最省心）
1. 将本项目上传到你自己的 GitHub 仓库。
2. 打开仓库的 **Actions -> Build Windows Installer (Tauri v2)**，点击 **Run workflow**。
3. 等待约 3~5 分钟后，在 Artifacts 中下载 `gemini-desktop-pet-windows-x64`（包含 NSIS 安装包 `.exe` 与绿色单文件 `gemini-desktop-pet.exe`）。

### 方式 B：在 Windows 本地直接编译
确保本机已安装：
- [Node.js 22 LTS](https://nodejs.org/)
- [Rustup](https://rustup.rs/) 与 Visual Studio C++ 生成工具（Desktop development with C++）

```powershell
npm install
npm run build
```
构建产物位于 `src-tauri\target\release\bundle\nsis\`（安装包）与 `src-tauri\target\release\gemini-desktop-pet.exe`（绿色版）。

---

## 📦 下载动画素材（18 款核心 / 106 款完整包）

软件已自带 `idle.png` 与全部 7 组 `.wav` 音效，运行下方脚本即可一键下载透明 `.webm` 动画到 `%APPDATA%\com.community.gemini-desktop-pet\assets\webm`：

```powershell
# 1. 下载 18 款核心动画（约 55 MB，快速体验）
powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack core

# 2. 或下载全部 106 款高清动画（约 356 MB，解锁全部美食/节日/才艺）
powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack full
```

### ⚡ 进阶：生成 320p 低内存版素材（可选，强烈推荐 8GB 内存电脑）
如果本机装有 `ffmpeg`（`winget install Gyan.FFmpeg`），运行一次即可把 720p 素材缩放到 320p 透明 WebM（桌宠 `96~160px` 下观感一致，但解码内存和磁盘占用大幅下降）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\optimize-assets-320p.ps1
```
完成后在桌宠右键或托盘点击 **「🔄 重新扫描素材」** 即刻热生效！

---

## 📜 开源协议与致谢

本项目基于 **MIT License** 开源，详见 [`LICENSE`](LICENSE) 与 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)。  
感谢 [Chenxuan-Xie/antigravity-gemini-pet](https://github.com/Chenxuan-Xie/antigravity-gemini-pet)、[oliverpan0755/antigravity-pet](https://github.com/oliverpan0755/antigravity-pet) 与 [PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 提供的优秀开源素材与设计灵感。粉金异瞳 Gemini 猫娘为社区二次创作形象，仅供开源非商业交流与个人桌面美化。
