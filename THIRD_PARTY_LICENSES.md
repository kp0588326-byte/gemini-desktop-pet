# Third-Party Licenses & Attribution

本项目（`gemini-desktop-pet`）为基于 **Tauri v2** 从零编写的独立 Windows 系统级桌面宠物，遵循 MIT 协议并完整保留以下所有上游开源项目的署名与许可证声明。

## 1. 上游来源明细

### (1) `Chenxuan-Xie/antigravity-gemini-pet`
- **Repository**: https://github.com/Chenxuan-Xie/antigravity-gemini-pet
- **Author**: Chenxuan Xie and Contributors
- **License**: MIT License
- **使用范围**：
  - 复用静态占位立绘 `assets/sprites/idle.png`；
  - 通过在线脚本 `scripts/download-assets.ps1` 从原作者公开仓库及 Release（`pet-pack-v4.0`）按需下载 18 款核心 / 106 款 `1280×720 @ 24fps` VP9-Alpha 透明 `.webm` 动画素材（本仓库源码中不包含 `.webm` 文件）；
  - 参考 106 项动作 ID 命名规范、点击互动、拖拽抛掷、节日氛围、零文字气泡与贴边隐藏等基础交互体验设计。

### (2) `oliverpan0755/antigravity-pet`
- **Repository**: https://github.com/oliverpan0755/antigravity-pet
- **Author**: Pangloss (`oliverpan0755`)
- **License**: MIT License
- **使用范围**：
  - 复用 7 组定制 `.wav` 音效文件（`assets/sounds/alert.wav`, `bonk.wav`, `hiss.wav`, `land.wav`, `nom.wav`, `nya.wav`, `palm.wav`）；
  - 参考粉金异瞳 Gemini 猫娘角色造型设定灵感。

### (3) `PC2005-cloud/dsh-pet`
- **Repository**: https://github.com/PC2005-cloud/dsh-pet
- **License**: MIT License
- **使用范围**：
  - 参考 106 项桌面宠物动作分类架构、A/B 双缓冲零闪烁播放管线思路、公历/农历节日时段感知与桌面物理拖拽抛掷机制启发。

> **免责与非商业声明**：粉金异瞳 Gemini 猫娘为社区二次创作形象，**非 Google / Gemini 官方形象**；所有动画与音效素材仅用于开源社区非商业交流与个人桌面美化，请勿用于任何商业用途。

---

## 2. 上游 MIT License 全文

### MIT License (`Chenxuan-Xie/antigravity-gemini-pet`)

```text
MIT License

Copyright (c) 2026 Chenxuan Xie and Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### MIT License (`oliverpan0755/antigravity-pet`)

```text
MIT License

Copyright (c) 2026 Pangloss

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
