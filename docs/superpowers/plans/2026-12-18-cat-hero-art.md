# 小猫主卡与三阶段形象 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把「我的小猫」主卡升级成参考图的暖色绘本风，并让小橘子在 30、75 经验时换成对应阶段的形象。

**Architecture:** 小猫立绘、深绿背景和固定手写题字分别制作，网页负责小猫名字、等级、经验和互动。等级沿用 `site/cat.js` 的经验阈值，睡醒状态沿用 `wake(state)`，两者共同决定立绘，不新增存储字段、不改玩法。

**Tech Stack:** 透明 WebP、普通 WebP、静态 HTML/CSS/JavaScript、现有 Playwright 与 Node 检查。

---

## 执行进度

- 已完成主卡排版、经验条、三阶段×两姿态选图和素材失败时的兜底。发布版不带调试入口；浏览器回归在隔离环境验证两个成长阈值。
- 2026-12-18 美术已出图并投放：六张立绘（水粉橘白虎斑，圆框棕色渐变底直接画入图内，规避透明底白边）、深绿纸纹背景（1600×640）、马善政毛笔楷书渲染的暖金题字，全部转 WebP 放入 `site/` 并登记进 `site/cat-artwork.js`。check-demo / check-cat / check-extension（Chrome+WebKit）全绿；真实素材已在手机与桌面宽度截图验收。原稿与出图脚本存于 Qoder 工作区 `art-src/`，不进站点。

## 参考拆解

- **层次而非堆元素。** 参考图先看到左边带暖色描边的圆头像，再读中间的名字和奶油色经验条，最后才看到底部暖金手写字、右侧淡猫爪与小星点。照这个视觉顺序做，但不照搬「累计陪伴 36 天」等字段。
- **猫画得软，背景画得静。** 猫用水粉绘本质感、细而不硬的边线、奶油白胸口和暖橙虎斑；底图用低对比的松绿纸纹和局部暗角。猫爪只在右侧做暗纹，不盖正文。
- **同一只猫长大。** 以「活力小猫」为母稿，固定额头三道纹、奶油白口鼻和胸毛、粉鼻与橘圈尾巴。用头身比例、耳朵大小、胸毛和轮廓区分阶段，而不是只换颜色、头饰或放大图片。

| 阶段 | 经验 | 清醒稿 | 睡觉稿 |
| --- | --- | --- | --- |
| Lv.1 团子幼猫 | 0–29 | 圆头、大耳、短爪，团团坐着 | 缩成小团，短尾贴住小爪 |
| Lv.2 活力小猫 | 30–74 | 身形稍修长、耳朵立起来，尾巴俏翘 | 侧趴，头伏前爪，尾巴弯起 |
| Lv.3 元气大猫 | ≥75 | 肩胸更饱满、胸毛丰厚，蓬松尾巴绕到身前 | 侧卧收爪，轮廓更宽、更蓬松 |

## 资产和代码边界

| 文件 | 职责 |
| --- | --- |
| `site/cat-lv1-awake.webp`、`site/cat-lv1-asleep.webp`、`site/cat-lv2-awake.webp`、`site/cat-lv2-asleep.webp`、`site/cat-lv3-awake.webp`、`site/cat-lv3-asleep.webp` | 三阶段各一对方形透明立绘；线上只请求当前状态的立绘，不预加载全部。 |
| `site/cat-hero-bg.webp` | 无字、无猫的深绿纹理和暗纹背景。 |
| `site/cat-hero-lettering.webp` | 独立透明题字，实际文案为「小可爱，今天也要开心哦！」，可附小爱心；不包含名字、等级、数字。 |
| `site/cat.js`、`site/cat.css`、`site/app.js` | 选择立绘，排版主卡，保留现在的互动和图片失败兜底。 |
| `tools/check-demo.mjs`、`tools/check-extension.py` | 维护静态文件白名单以及成长切图的浏览器断言。 |

## Task 1: 出图与美术验收

- [ ] **先定母稿。** 用附件只作构图与风格参考，不截取原图当素材。生成 Lv.2 清醒稿：正面微侧的全身橘白虎斑，竖耳、上翘尾巴、棕色圆眼和小高光；柔和水粉、细纸感、暖奶油色阴影；素净透明底，不画卡框、文字和饰品。先在圆框内以桌面约 148px、手机约 100px 检查小尺寸脸部可读性，再定其它形态。
- [ ] **用母稿做变体。** 以同一只猫为参考出 Lv.1 与 Lv.3 清醒稿，再为三阶段分别做闭眼睡姿。六张都导出为 512×512 透明 WebP：耳尖、尾尖留白，眼线高度与坐姿落脚线尽量一致，睡姿重心落在圆框下半区。逐张在深绿底上检查白边、光向、眼睛、纹路和身体比例。
- [ ] **分开做底图和题字。** 背景目标约 1600×640：松绿纸纹、右侧低对比线描猫爪和少量星点，左中保留干净文字区；不画猫、卡片边框、经验条或文字。手写字用暖金色、略有飞白，「小可爱，今天也要开心哦！」逐字校验；如生成字形有错，用人工字形重描再导出透明图，不接受错字。
- [ ] **确认投放文件。** 文件名保持上表，在 `site/` 平铺，避免更改现有发布目录规则。原稿和迭代图不进站点；作为体积预算，每张立绘 ≤120 KB、背景 ≤220 KB、题字 ≤60 KB。

在 `tools/check-demo.mjs` 里用以下清单替换原 `assert.deepEqual` 清单，仍只允许普通文件：

```js
const artFiles = [
  ...[1, 2, 3].flatMap(level => ['awake', 'asleep'].map(state => `cat-lv${level}-${state}.webp`)),
  'cat-hero-bg.webp', 'cat-hero-lettering.webp'
];
const shippedFiles = ['app.js', 'book.svg', 'cat-art.svg', 'cat.css', 'cat.js', 'index.html',
  'notebook.svg', 'records.js', 'review-answers.js', 'styles.css', ...artFiles].sort();
assert.deepEqual(files.map(file => file.name).sort(), shippedFiles,
  '发布目录不能包含备份、原卷或其他非站点文件');
for (const file of artFiles) {
  const bytes = readFileSync(new URL(file, directory));
  const limit = file === 'cat-hero-bg.webp' ? 220_000 : file === 'cat-hero-lettering.webp' ? 60_000 : 120_000;
  assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', `${file} 必须是 WebP`);
  assert(bytes.length <= limit, `${file} 超出素材体积预算`);
}
```

运行 `node tools/check-demo.mjs`，预期校验通过，且错题数不变。

## Task 2: 接入阶段切图和主卡排版

- [ ] **先加浏览器断言。** 在 `tools/check-extension.py` 新增以下函数并在现有 `check_cat(browser, url)` 后分别调用（Chrome 与 WebKit）。运行 `python3 tools/check-extension.py`，预期旧页面没有 `.pet-cat-portrait`，该断言失败。

```python
def check_cat_art(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Shanghai') as context:
        page = context.new_page()
        page.clock.set_fixed_time(datetime(2026, 12, 18, 9, tzinfo=timezone.utc))
        page.goto(url + '#cat')
        key = 'little-math-notebook.school.v2.cat'
        for xp, level in ((0, 1), (29, 1), (30, 2), (74, 2), (75, 3), (100, 3)):
            for awake in (False, True):
                page.evaluate('([key, xp, awake]) => localStorage.setItem(key, JSON.stringify({'
                              'day: "2026-12-18", xp, mood: awake ? 60 : 50, cared: awake}))', [key, xp, awake])
                page.reload()
                image = page.locator('.pet-cat-portrait')
                status = 'awake' if awake else 'asleep'
                expect(image).to_have_attribute('src', f'cat-lv{level}-{status}.webp')
                assert image.evaluate('(el) => el.decode().then(() => el.naturalWidth === 512)')
                expect(page.locator('.pet-stages [aria-current="step"]')).to_contain_text(f'Lv.{level}')
                expect(page.get_by_role('button', name='摸摸小橘子')).to_have_count(int(awake))
        for width in (320, 390, 820, 1280):
            page.set_viewport_size({'width': width, 'height': 900})
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.route('**/cat-lv3-awake.webp', lambda route: route.abort())
        page.reload()
        expect(page.locator('.pet-cat-fallback')).to_be_visible()
        expect(page.get_by_role('button', name='摸摸小橘子')).to_be_visible()
```

- [ ] **替换主卡渲染。** 在 `site/cat.js` 的 `view()` 保留现有 `level`、`goal`、`awake` 计算，替换 `cat` 声明为：

```js
const pose = awake ? 'awake' : 'asleep';
const cat = `<img class="pet-cat-art pet-cat-portrait" src="cat-lv${level + 1}-${pose}.webp" width="512" height="512" alt="" aria-hidden="true">
  <svg class="pet-cat-art pet-cat-fallback" viewBox="0 0 400 300" aria-hidden="true" hidden><use href="cat-art.svg#${pose}"/></svg>`;
```

`view()` 中的 `<section class="pet-hero">…</section>` 替换为下列结构，并移去「小猫成长记」里重复的进度条（保留阶段与本机测试按钮）：

```html
<section class="pet-hero" aria-labelledby="pet-name">
  <div class="pet-scene">
    ${awake ? `<button class="pet-cat-button" data-action="pet-play" aria-label="摸摸${name}">${cat}</button>`
      : `<div class="pet-cat-still" role="img" aria-label="${name}在睡觉">${cat}</div>`}
  </div>
  <div class="pet-hero-copy">
    <span class="pet-status ${awake ? 'is-awake' : ''}">${icon(awake ? 'spark' : 'moon')}${awake ? '醒来啦' : '睡觉中'}</span>
    <h2 id="pet-name">${name}</h2>
    <p class="pet-stage-label">${stages[level].name} <span>·</span> Lv.${level + 1}</p>
    ${goal ? `<div class="pet-hero-progress"><progress class="pet-meter" aria-label="下一阶段需要 ${goal.xp} 经验" value="${xp}" max="${goal.xp}"></progress><small>${xp} / ${goal.xp} 经验</small></div>`
      : `<p class="pet-hero-progress">${xp} 经验 · 已达最高阶段</p>`}
    <div class="pet-speech" id="pet-speech" role="status">${speech}</div>
  </div>
  <img class="pet-lettering" src="cat-hero-lettering.webp" alt="小可爱，今天也要开心哦！">
</section>
```

在 `site/app.js` 现有初次 `renderRoute(...)` 调用之前注册图片兜底。把 `playWithCat()` 里的选择器改为 `.pet-cat-art:not([hidden])`，退出动画逻辑不变：

```js
main.addEventListener('error', event => {
  const image = event.target;
  if (!image.matches?.('.pet-cat-portrait')) return;
  image.hidden = true;
  image.nextElementSibling.hidden = false;
}, true);
```

- [ ] **把参考图层次落到 CSS。** 在 `site/cat.css` 替换原 `.pet-hero` / `.pet-hero::before` / `.pet-hero-copy` / `.pet-scene::before` / `.pet-cat-button, .pet-cat-still` / `.pet-cat-art` 声明（删去旧伪元素与手机上的旧主卡覆盖）；保留原 `.pet-cat-art.is-playing` 与 reduced-motion 声明。

```css
.pet-hero { display: grid; grid-template-columns: clamp(92px, 18vw, 174px) minmax(0, 1fr);
  align-items: center; gap: 12px clamp(12px, 3vw, 30px); padding: clamp(14px, 2.4vw, 26px);
  border: 1px solid #2b4d3c; border-radius: 22px; color: #fff4df;
  background: linear-gradient(90deg, #213b30 12%, #213b30aa 62%, #213b3020),
    url('cat-hero-bg.webp') center right / cover no-repeat #213b30; }
.pet-hero-copy { min-width: 0; }
.pet-hero h2 { margin: 5px 0 3px; font-size: clamp(25px, 4vw, 43px); overflow-wrap: anywhere; }
.pet-scene { min-width: 0; }
.pet-cat-button, .pet-cat-still { display: grid; place-items: center; overflow: hidden; width: 100%; aspect-ratio: 1;
  padding: 0; border: 2px solid #aa966c; border-radius: 50%; background: radial-gradient(#856443, #493a2d);
  box-shadow: 0 3px 12px #101f18a0, inset 0 0 0 4px #d1bb7924; }
.pet-cat-art { display: block; width: 100%; height: auto; transition: transform .22s ease-out; }
.pet-cat-art[hidden] { display: none; }
.pet-hero-progress { display: flex; align-items: center; gap: 8px; max-width: 320px; margin-top: 7px; }
.pet-hero-progress .pet-meter { --meter-color: #f2d8ac; --meter-track: #132a21; flex: 1; min-width: 0; margin: 0; }
.pet-hero-progress small { flex: none; font-size: 12px; }
.pet-lettering { grid-column: 1 / -1; width: min(100%, 270px); height: auto; }
@media (max-width: 485px) {
  .pet-hero h2 { font-size: 25px; }
  .pet-hero-progress { flex-wrap: wrap; }
  .pet-hero-progress .pet-meter { flex: 1 0 100%; }
  .pet-hero .pet-speech { margin-top: 7px; }
}
```

- [ ] **回归并交付本机预览。** 在 `correction-notebook/` 运行 `node tools/check-demo.mjs && node tools/check-cat.mjs && python3 tools/check-extension.py --webkit`。预期旧积分与跨天测试全绿，新测试覆盖 30/75 阈值、六种形态、手机宽度、图片兜底。真实成长在隔离测试浏览器验证：把状态设到 25 或 70 经验、70 心情、10 积分且当天还未成长，点击「换好心情」后应该分别显示 Lv.2、Lv.3 的清醒稿。再在 `数学错题本/` 运行 `python3 prepare.py`，确认本机预览正常。刷新和跨天时级别不回退，睡醒只更换同一阶段的姿态。确认长名字不把文字推出卡片、右侧暗纹不和字抢注意力、花体题字没有错字。
