# 字卡例词与全站设计规范 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 例词可看拼音和试听，笔顺自动循环，三科共用明确定义的按钮与文字规范。

**Architecture:** 生成端按字、读音和例词校验拼音，浏览器展示并播放词组。笔顺继续由 SVG 渲染，只修改播放器状态。全站主题和常用文字/按钮在 CSS 定义，独立 Markdown 文档记录选用规则。

**Tech Stack:** 原生 JavaScript、CSS、Python 数据生成器、Playwright（Chrome 和 WebKit）。

---

### Task 1: 例词拼音与试听

**Files:** `tools/generate-hanzi.py`, `site/hanzi/`, `site/hanzi.js`, `site/language.js`, `site/language.css`, `tools/check-demo.mjs`, `tools/check-language.py`。

- [x] 浏览器测试检查「部分」上方显示 `bù fen`，点击后使用完整词组朗读，而不是播放单字；古读例词「部娄」的 `pǒu lóu` 用同站音节录音，避免默认字音。
- [x] 生成例词时用编校的拼音覆盖或词典完整词条匹配；校验目标多音字在例词中的读音，不从单字默认音拼接。保留已有单字试听。
- [x] 运行 `node tools/check-demo.mjs` 和 `python3 tools/check-language.py --webkit`。

### Task 2: 轻量笔顺播放器

**Files:** `site/hanzi.js`, `site/language.js`, `site/language.css`, `tools/check-language.py`。

- [x] 检查点进字卡自动播放，完整字停留片刻再从第一笔循环，暂停与逐笔操作停止循环。卡片切换期间停止旧播放器；减少动态效果模式不自动播。
- [x] 页面不再显示当前笔序，只显示小字「暂停／播放」「上一笔」「下一笔」，现有「10 画」等字典信息保留。

### Task 3: 主题与组件规范

**Files:** `site/styles.css`, `site/language.css`, `site/cat.css`, `docs/网页设计规范.md`, `README.md`。

- [x] 给主绿、深浅色、语义背景、三档文字和按钮高度定义共享 CSS 变量；为「已订正」应用主题色文字按钮，不填实底色。
- [x] 文档记录主题色、交互色、主要/次要/辅助按钮、三档解释和描述文字的字号、行高、字重、用途及交互要求。
- [x] `git diff --check`、发布数据校验和浏览器回归均通过。按本地实现约定不提交或推送。
