"""Check design tokens and responsive layout against real notebook screens."""

from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def control(button, font, minimum):
    expect(button).to_have_css('font-size', f'{font}px')
    assert button.bounding_box()['height'] >= minimum


def home_design(page):
    page.mouse.move(0, 0)
    page.evaluate('document.fonts.ready')
    hero = page.locator('.hero')
    buttons = hero.locator('.hero-actions > .button')
    expect(buttons).to_have_text(['开始复习', '查看错题'])
    hero.locator('.hero-art').evaluate('image => image.decode()')
    return hero.evaluate('''hero => {
        const positions = [hero, ...['.eyebrow', 'h1', '.hero-copy > p', '.hero-art'].map(selector => hero.querySelector(selector)),
            ...hero.querySelectorAll('.hero-actions > .button'), ...hero.nextElementSibling.querySelectorAll('.stat')]
            .map(node => {
                const { x, y, width, height } = node.getBoundingClientRect();
                return [x + scrollX, y + scrollY, width, height];
            });
        const styles = [...hero.querySelectorAll('.hero-actions > .button')].map(node => {
            const { backgroundColor, borderColor, color, fontSize, borderRadius } = getComputedStyle(node);
            return [backgroundColor, borderColor, color, fontSize, borderRadius];
        });
        return [positions, styles];
    }''')


def check(browser, url, layout, shots):
    name, width, height, touch = layout
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch,
                             reduced_motion='reduce') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))

        def check_layout(screen):
            expect(page.get_by_role('heading', level=1)).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), (name, screen)
            assert not errors, errors
            if shots and (name in ('desktop', 'phone') or (name.startswith('tablet') and screen.endswith('-review'))):
                page.screenshot(path=str(shots / f'{screen}-{name}.png'), animations='disabled')

        def check_stats(values):
            expect(page.locator('.stats .stat-label')).to_have_text(['待复习', '已订正', '已掌握', '收录错题', '掌握率'])
            expect(page.locator('.stats .stat-value')).to_have_text(values)
            layout = page.locator('.stats').evaluate('''stats => {
                const rows = new Map();
                const box = stats.getBoundingClientRect();
                const practice = stats.nextElementSibling.querySelector('.math-shortcut, .lang-mode');
                const practiceInset = practice.querySelector('.stat-icon').getBoundingClientRect().left - practice.getBoundingClientRect().left;
                let insetError = 0, centerError = 0;
                for (const card of stats.children) {
                    const top = card.offsetTop;
                    rows.set(top, (rows.get(top) || 0) + 1);
                    const box = card.getBoundingClientRect();
                    const icon = card.querySelector('.stat-icon').getBoundingClientRect();
                    const textStart = icon.right + parseFloat(getComputedStyle(card).columnGap);
                    const center = (textStart + box.right - practiceInset) / 2;
                    insetError = Math.max(insetError, Math.abs(icon.left - box.left - practiceInset));
                    for (const text of card.querySelectorAll('.stat-value, .stat-label')) {
                        const range = document.createRange();
                        range.selectNodeContents(text);
                        const rect = range.getBoundingClientRect();
                        centerError = Math.max(centerError, Math.abs(rect.left + rect.width / 2 - center));
                    }
                }
                const last = stats.lastElementChild.getBoundingClientRect();
                return { rows: [...rows.values()], insetError, centerError, width: box.width, rightGap: box.right - last.right };
            }''')
            assert layout['rows'] == ([5] if width >= 540 else [3, 2]), (name, layout)
            assert layout['insetError'] <= 1 and layout['centerError'] <= 1 and abs(layout['rightGap']) <= 1, (name, layout)
            assert page.locator('.stats .stat-copy').evaluate_all('''copies => copies.every(copy =>
                copy.scrollWidth <= copy.clientWidth + 1 && copy.querySelector('.stat-label').offsetHeight <= 18)''')
            assert page.locator('.stats .stat').last.evaluate('''card => {
                const value = card.querySelector('.stat-value');
                const old = value.textContent;
                value.textContent = '100%';
                const fits = value.parentElement.scrollWidth <= value.parentElement.clientWidth + 1;
                value.textContent = old;
                return fits;
            }'''), (name, '100% 掌握率溢出')

        page.goto(f'{url}#overview')
        check_layout('overview')
        initial_math_total = str(page.evaluate('''() => {
            const { versions, defaultVersion } = window.NOTEBOOK_DATA;
            return (versions.find(version => version.id === defaultVersion) ?? versions.at(-1)).records.length;
        }'''))
        check_stats([initial_math_total, '0', '0', initial_math_total, '0%'])
        math_positions, math_styles = home_design(page)
        for route in ('garden', 'analysis', 'backup', 'cat', 'extension', 'assessment', 'practice'):
            page.goto(f'{url}#{route}')
            check_layout(route)
        paper = page.locator('.paper-sheet').first
        zoom = paper.get_by_role('button', name='放大原题')
        expect(zoom).to_be_visible()
        control(zoom, 12, 44)
        assert zoom.bounding_box()['width'] >= 44
        expect(zoom.locator('.float-face')).to_have_css('height', '28px')
        assert zoom.bounding_box()['y'] + zoom.bounding_box()['height'] <= paper.locator('img').bounding_box()['y']
        zoom.focus()
        page.keyboard.press('Enter')
        expect(page.get_by_role('dialog')).to_be_visible()
        page.keyboard.press('Escape')
        expect(zoom).to_be_focused()

        for subject, word, label in [('chinese', '长', '语文'), ('english', 'cat', '英语')]:
            page.goto(f'{url}#{subject}')
            expect(page.get_by_role('heading', name=f'{label}错题本')).to_be_visible()
            check_stats(['0', '0', '0', '0', '—'])
            positions, styles = home_design(page)
            assert styles == math_styles
            for actual, expected in zip(positions, math_positions):
                assert all(abs(a - b) <= 1 for a, b in zip(actual, expected)), (name, subject, actual, expected)
            page.get_by_role('button', name='开始复习').click()
            expect(page.get_by_role('heading', name='听音练习' if subject == 'chinese' else '英语练习')).to_be_focused()
            page.get_by_role('button', name='查看错题').click()
            expect(page.get_by_role('heading', name='错题清单')).to_be_focused()
            assert page.url.endswith(f'#{subject}')
            notebook = page.get_by_role('region', name='错题清单')
            tabs = notebook.get_by_role('group', name='按状态筛选')
            expect(tabs.get_by_role('button')).to_have_text(['全部0', '待复习0', '已订正0', '已掌握0'])
            expect(notebook.get_by_role('searchbox')).to_have_count(0)
            expect(notebook.get_by_role('combobox')).to_have_count(0)
            add = notebook.get_by_role('button', name='错题录入')
            page.mouse.move(0, 0)
            control(add, 13, 44 if touch else 36)
            expect(add).to_have_css('color', 'rgb(45, 86, 61)')
            expect(add).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
            add.click()
            check_layout(f'{subject}-add')
            expect(page.get_by_role('heading', level=1)).to_have_text('生字录入' if subject == 'chinese' else '单词录入')
            word_input = page.locator('#lang-entry-word')
            listen = page.get_by_role('button', name='试听', exact=True)
            field, button = word_input.bounding_box(), listen.bounding_box()
            assert abs(field['y'] - button['y']) < 1 and abs(field['height'] - button['height']) < 1, (name, subject, field, button)
            assert 0 < button['x'] - field['x'] - field['width'] <= 9
            mastered = page.get_by_role('group', name='已经订正', exact=True)
            expect(mastered.get_by_role('checkbox')).to_have_count(2)
            for skill in ('会读', '会写'):
                expect(mastered.get_by_role('checkbox', name=skill)).not_to_be_checked()
            save = page.get_by_role('button', name='保存错题')
            expect(save).to_be_disabled()
            word_input.fill(word)
            save.click()
            expect(page.get_by_role('heading', name=f'{label}错题本')).to_be_visible()
            # 一个字词的两项技能只计一条错题。
            check_stats(['1', '0', '0', '1', '0%'])
            expect(tabs.get_by_role('button')).to_have_text(['全部1', '待复习1', '已订正0', '已掌握0'])
            page.locator('.stats [data-key="mastered"]').click()
            expect(tabs.locator('[data-key="mastered"]')).to_have_attribute('aria-pressed', 'true')
            expect(page.locator('.lang-log .empty')).to_contain_text('没有已掌握')
            pending = tabs.locator('[data-key="pending"]')
            pending.focus()
            page.keyboard.press('Enter')
            expect(pending).to_be_focused()
            expect(pending).to_have_attribute('aria-pressed', 'true')
            expect(page.locator('.lang-log li')).to_have_count(1)
            tabs.locator('[data-key="corrected"]').click()
            expect(page.locator('.lang-log .empty')).to_contain_text('没有已订正')
            page.get_by_role('button', name='查看错题').click()
            expect(tabs.locator('[data-key="all"]')).to_have_attribute('aria-pressed', 'true')
            page.evaluate('window.scrollTo(0, 0)')
            if subject == 'english':
                expect(page.locator('.english-record-title')).to_have_text('cat - 猫')
            check_layout(subject)
            pending.click()
            preview = page.get_by_role('button', name=f'{"看字卡" if subject == "chinese" else "看词卡"} {word}', exact=True)
            control(preview, 13, 44 if touch else 36)
            preview.click()
            card = page.locator('.hanzi-card' if subject == 'chinese' else '.english-card')
            workspace, card_box = page.locator('.workspace').bounding_box(), card.bounding_box()
            left = card_box['x'] - workspace['x']
            right = workspace['x'] + workspace['width'] - card_box['x'] - card_box['width']
            topbar = page.locator('.topbar').bounding_box()
            top = card_box['y'] - topbar['y'] - topbar['height']
            assert 11.5 <= left <= 20.5 and abs(left - right) <= 1 and 9.5 <= top <= 14.5, (name, subject, left, right, top)
            back = card.get_by_role('button', name='返回错题清单', exact=True)
            control(back, 13, 44)
            back_box = back.bounding_box()
            assert 14 <= card_box['x'] + card_box['width'] - back_box['x'] - back_box['width'] <= 24, (name, subject, back_box)
            assert 14 <= back_box['y'] - card_box['y'] <= 24, (name, subject, back_box)
            expect(card.locator('a[href$="SOURCES.txt"]')).to_have_count(0)
            actions = card.locator('.word-card-actions > .button')
            sizes = actions.evaluate_all('buttons => buttons.map(({offsetWidth, offsetHeight}) => [offsetWidth, offsetHeight])')
            assert len(sizes) == 3, sizes
            assert all(size == sizes[0] and size[1] >= 44 for size in sizes), sizes
            if subject == 'chinese':
                content_width = card.locator('.hanzi-card-grid').bounding_box()['width']
                areas = '"drawing info"' if content_width > 520 else '"drawing" "info"'
                expect(card.locator('.hanzi-card-grid')).to_have_css('grid-template-areas', areas)
                expect(page.locator('.hanzi-reading-play')).not_to_have_count(0)
                control(page.get_by_role('button', name='上一笔'), 12, 44)
                corrected = page.get_by_role('button', name='已订正', exact=True)
                control(corrected, 14, 44)
                expect(corrected).to_have_css('background-color', 'rgb(45, 86, 61)')
            else:
                expect(page.locator('#english-card-title')).to_be_focused()
                expect(page.locator('#english-card-title')).to_have_text('cat - 猫')
                expect(card.locator('.english-dict-note')).to_be_hidden()
                expect(page.get_by_role('button', name='播放 cat 的英式读音 /kæt/')).to_be_visible()
                expect(page.get_by_role('button', name='播放 cat 的美式读音 /kæt/')).to_be_visible()
                expect(page.locator('.english-senses li')).to_have_text('n.名词猫')
            check_layout(f'{subject}-review')
            corrected = card.get_by_role('button', name='已订正', exact=True)
            expect(corrected).to_have_count(1)
            expect(corrected).to_have_css('background-color', 'rgb(45, 86, 61)')
            corrected.click()
            expect(corrected).to_have_count(0)
            back.click()
            expect(page.get_by_role('heading', name='错题清单')).to_be_focused()
            expect(page.get_by_role('heading', name='错题清单')).to_be_in_viewport()
            expect(pending).to_have_attribute('aria-pressed', 'true')
            expect(page.locator('.lang-log li')).to_have_count(0)
            expect(tabs.get_by_role('button')).to_have_text(['全部1', '待复习0', '已订正1', '已掌握0'])
            check_stats(['0', '1', '0', '1', '0%'])
            done = tabs.locator('[data-key="corrected"]')
            page.locator('.stats [data-key="corrected"]').click()
            expect(done).to_have_attribute('aria-pressed', 'true')
            expect(page.get_by_role('heading', name='错题清单')).to_be_focused()
            expect(page.locator('.lang-log li')).to_have_count(1)
            expect(page.locator('.lang-log .status')).to_have_text(['会读 · 已订正', '会写 · 已订正'])
            preview.click()
            card.get_by_role('button', name='回错题本', exact=True).click()
            expect(done).to_have_attribute('aria-pressed', 'true')
            expect(page.get_by_role('heading', name='错题清单')).to_be_focused()
            if subject == 'chinese':
                add.click()
                page.locator('[name=word]').fill('花')
                page.get_by_role('button', name='保存错题').click()
            page.get_by_role('button', name='开始选字' if subject == 'chinese' else '开始默写', exact=True).click()
            if subject == 'english':
                check_layout('dictation-setup')
                page.get_by_role('button', name='完整键盘挑战', exact=True).click()
                answer = page.get_by_role('textbox', name='你的答案', exact=True)
                expect(answer).to_be_editable()
                assert answer.bounding_box()['height'] >= 44
                expect(page.locator('[data-letter]')).to_have_count(0)
            check_layout(f'{subject}-practice')
            expect(page.get_by_role('button', name='提交答案')).to_be_disabled()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--webkit', action='store_true')
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1] / 'site'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = playwright.webkit.launch() if args.webkit else playwright.chromium.launch(channel='chrome')
        try:
            for layout in [('desktop', 1440, 1000, False), ('tablet', 820, 1180, True), ('tablet-compact', 768, 1024, True),
                           ('tablet-landscape', 1180, 820, True), ('tablet-pro-portrait', 1032, 1376, True),
                           ('tablet-pro-landscape', 1376, 1032, True), ('phone', 390, 844, True), ('narrow', 320, 720, True)]:
                check(browser, url, layout, args.screenshots)
                print(f'{layout[0]}: 全站页面、按钮尺寸、键盘弹窗与触控区域通过', flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
