# 小小数学本 · 一年级上学期

面向一年级学生的静态数学错题本。优先适配 iPad 横竖屏，也支持电脑和手机。错题数据按「版本」管理，本地学习状态单独保存；可搜索、筛选、重练、自评掌握程度，查看考点进度，针对错的知识点生成带图形的「举一反三」练习。

## 本机打开演示版

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

在浏览器打开 `http://127.0.0.1:8765/`。初次使用只会看到虚构的示例。演示数据放在 `site/records.js`，学习状态（待复习 / 已掌握 / 待核对）保存在当前浏览器和站点地址，不会自动上传或跨设备同步；学习状态可在「数据备份」页导出或导入。

「举一反三」可逐题提交并即时判题，答错后可以修改重试。举一反三的作答只在本轮暂存，不改动原错题的掌握状态。装有 Python Playwright 和 Chrome 时，可运行 `python3 tools/check-extension.py` 验证判题；可加 `--webkit` 测试已安装的 Playwright WebKit。

## Aone Pages 发布

- 使用 Aone CI 官方模板「部署Aone Pages」（`10014197`），静态目录固定为 `site/`，发布前运行 `node tools/check-demo.mjs`，不需要安装依赖或编译。
- **严禁**把真实错题、试卷、学生信息、导出的备份或本机预览文件提交到仓库或放入站点产物。
- 维护时先执行 `node tools/check-demo.mjs` 和 `node --check site/app.js`，再提交并推送。只有正式分支 `master` 的推送会触发此发布流水线。
