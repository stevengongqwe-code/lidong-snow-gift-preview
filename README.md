# 第一个想到你 · 立冬互动粒子祝福 H5

一款面向移动端与微信分享体验的互动祝福 Web 应用（基于 **React 18 / TypeScript / Vite 5 / Canvas 2D / Web Audio API**），支持纯静态部署，无需后端存储。

- **在线预览**：https://stevengongqwe-code.github.io/lidong-snow-gift-preview/

## 核心特性

1. **双模式闭环（制作端 + 15 秒叙事收件端）**
   - **制作页（Creator Studio）**：输入收件人昵称、署名与祝福语（支持 4 款模板一键填入），实时预览效果，生成仅编码于 URL 参数中的独立分享链接并支持一键复制或系统分享（附带微信内置浏览器手动复制引导）。
   - **收件页（15 秒粒子叙事）**：打开分享链接后由 `ViralStageCanvas` 驱动 4 段叙事动画（打字机开场 → 300+ 粒子按黄金角螺旋与弧长均匀采样收敛为双光刷爱心 → 高潮脉冲扩散与飘浮字海 → 专属祝福落款卡片），支持跳过、重播及 `prefers-reduced-motion` 无障碍适配。
2. **纯原生 Web Audio 八音盒（`src/utils/musicBox.ts`）**
   - 顶部提供手动开启/关闭的「初雪八音盒」按钮，通过浏览器原生 `AudioContext` 实时合成旋律与和声，零外部音频资源体积，兼容 iOS Safari 与微信内置浏览器。
3. **分享参数安全校验与 XSS 防护（`src/utils/shareParams.ts`）**
   - 严格过滤控制字符、零宽/双向控制字符、HTML 尖括号、反引号及 `javascript:` / `data:` / `vbscript:` 协议前缀；采用 `Array.from` 按 Unicode 码点截断长度以防 Emoji 代理对被截断；全部内容通过 React 文本节点安全渲染，且不上传服务器。

## 技术栈与目录结构

- **技术栈**：React 18、TypeScript 5.6、Vite 5、Canvas 2D、Web Audio API、Node.js 原生测试

```text
├── index.html                        # 页面入口与移动端 viewport/OG 元数据
├── src/
│   ├── App.tsx                       # 制作端/收件端状态机、15 秒时间轴与分享交互
│   ├── components/
│   │   ├── ViralStageCanvas.tsx      # 15 秒粒子爱心与梦幻字海 Canvas 2D 引擎
│   │   ├── SnowCanvas.tsx            # 飘雪与粒子层组件
│   │   └── GiftArtwork.tsx           # 礼盒/信封 SVG 插画组件
│   └── utils/
│       ├── shareParams.ts            # URL 参数编解码与安全过滤
│       └── musicBox.ts               # Web Audio API 合成八音盒
├── tests/run_tests.mjs               # shareParams 安全性、Emoji 边界与 URL 往返测试
└── .github/workflows/ci.yml          # GitHub Actions CI（typecheck / test / build）
```

## 本地开发与验证

需要 **Node.js 22+**（运行内置 TypeScript strip-types 测试）：

```bash
npm ci
npm run dev
```

执行类型检查、单元测试与生产构建：

```bash
npm run typecheck
npm test
npm run build
```

## 版权声明

本项目代码、视觉设计与原创插画保留所有权利（All Rights Reserved），仅供在线预览与个人浏览，未经授权不得商用或二次分发。
