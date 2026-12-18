"""Browser regression test. Run with Python Playwright and Chrome installed."""

from argparse import ArgumentParser
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


CASES = {
    '凑十算一算': (['１３'], ['12']),
    '看图列式': (['３ ＋ ５ ＝ ８（只）'], ['3 + 5 = 7']),
    '画图算减法': (['9−4=5(个)'], ['9+4=5']),
    '方框里填几': (['9'], ['15']),
    '凑十再相加': (['13'], ['14']),
    '一共送了几张': (['9 张'], ['9 个']),
    '盒子里还剩几支': (['答：6 支。'], ['9－3＝5']),
    '每人一把够吗': (['8-5'], ['8+5']),
    '又放进去几块': (['10'], ['6+4=11']),
    '还剩几个气球': (['７（个）'], ['6']),
    '几个十几个一': (['1', '5'], ['5', '1']),
    '按顺序填数': (['16'], ['15']),
    '比一比': (['17'], ['14']),
    '找邻居': (['18', '20'], ['20', '18']),
    '看数位写一写': (['1', '8'], ['1', '7']),
    '他们中间有几人': (['8-4+1=5'], ['9-3=6']),
    '从左往右数': (['3', '3'], ['3', '2']),
    '她排第几': (['5'], ['4']),
    '这排有几人': (['6+4-1=9'], ['6+4=10']),
    '她前面有几人': (['5－1＝4（人）'], ['5 人']),
    '图形算式': (['5', '3'], ['3', '5']),
    '找规律接着填': (['圆形', '▲'], ['三角形', '○']),
    '谁多出来的': (['4', '5'], ['4', '6']),
    '换一换': (['3 * 2＝6 个'], ['2+3=6']),
    '先求一个': (['5', '2'], ['5', '3']),
}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve():
    handler = partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1] / 'site'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as httpd:
        thread = Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{httpd.server_port}/'
        finally:
            httpd.shutdown()
            thread.join()


def check(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("localStorage.setItem('little-math-notebook.school.v2.learning', '{\"states\":{}}')")
        page.goto(url + '#practice')
        page.get_by_role('button', name='去举一反三').click()
        seen = set()
        for _ in range(5):
            cards = page.locator('.extension-card')
            expect(cards).to_have_count(5)
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            for card in cards.all():
                title = card.locator('.extension-head strong').text_content()
                seen.add(title)
                correct, incorrect = CASES[title]
                fields = card.get_by_role('textbox')
                expect(fields).to_have_count(len(correct))
                feedback = card.get_by_role('status')
                submit = card.get_by_role('button', name='提交答案')
                for field in fields.all():
                    expect(field).to_have_value('')
                expect(feedback).to_be_empty()
                if len(correct) == 2:
                    fields.first.fill(correct[0])
                submit.click()
                expect(feedback).to_have_attribute('data-result', 'empty')
                expect(fields.last).to_be_focused()

                for field, value in zip(fields.all(), incorrect):
                    field.fill(value)
                submit.click()
                expect(feedback).to_contain_text('还不对')
                expect(card.get_by_text('参考答案', exact=True)).to_be_hidden()

                for field, value in zip(fields.all(), correct):
                    field.fill(value)
                expect(feedback).to_be_empty()
                if title == '方框里填几':
                    fields.first.press('Enter')
                    expect(feedback).to_have_text('答对啦！')
                    page.get_by_role('link', name='错题重练', exact=True).click()
                    page.get_by_role('button', name='去举一反三').click()
                    expect(fields.first).to_have_value(correct[0])
                    expect(feedback).to_have_text('答对啦！')
                    page.emulate_media(media='print')
                    expect(submit).to_be_hidden()
                    expect(feedback).to_be_hidden()
                    expect(card.locator('.answer-line')).to_be_visible()
                    page.emulate_media(media='screen')
                else:
                    submit.click()
                    expect(feedback).to_have_text('答对啦！')
            page.get_by_role('button', name='重新出题').click()
        assert seen == CASES.keys(), set(CASES) - seen
        assert not errors, errors


def check_cat(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 720}, is_mobile=True, has_touch=True, timezone_id='Asia/Shanghai') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        day = datetime(2026, 12, 18, 9, tzinfo=timezone.utc)
        page.clock.set_fixed_time(day)
        page.goto(url + '#cat')
        cat = page.get_by_role('link', name='我的小猫', exact=True)
        care = page.get_by_role('button', name='换好心情', exact=False)
        mood = page.get_by_role('progressbar', name='小猫心情')
        score = page.locator('.pet-points-card .pet-number')
        speech = page.locator('#pet-speech')
        expect(care).to_be_disabled()
        expect(mood).to_have_attribute('value', '50')
        expect(cat).to_have_attribute('aria-current', 'page')
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        sleeping_text = speech.text_content()
        page.get_by_role('img', name='小橘子在睡觉').tap()
        expect(speech).to_have_text(sleeping_text)
        expect(page.get_by_role('button', name='摸摸小橘子')).to_have_count(0)

        page.get_by_role('button', name='给小猫改名').click()
        page.get_by_label('小猫的名字').fill('小团子')
        page.get_by_role('button', name='保存名字').click()
        expect(page.get_by_role('heading', name='小团子')).to_be_visible()

        page.locator('.pet-practice-links').get_by_role('link', name='错题重练').click()
        page.get_by_role('button', name='查看答案').click()
        page.get_by_role('button', name='标记已掌握').click()
        cat.click()
        expect(score).to_have_text('0 分')

        page.locator('.pet-practice-links').get_by_role('link', name='错题重练').click()
        work = page.locator('.review-work')
        submit = work.get_by_role('button', name='提交答案')
        feedback = work.locator('.extension-feedback')
        equation = work.get_by_role('textbox', name='我的算式')
        expect(equation).to_be_visible()
        submit.click()
        expect(feedback).to_have_attribute('data-result', 'empty')
        for incorrect in ('18', '15 + 3 = 17'):
            equation.fill(incorrect)
            submit.click()
            expect(feedback).to_have_attribute('data-result', 'incorrect')
        cat.click()
        expect(score).to_have_text('0 分')
        page.locator('.pet-practice-links').get_by_role('link', name='错题重练').click()
        equation.fill('１５ ＋ ３ ＝ １８（只）')
        equation.press('Enter')
        expect(feedback).to_have_attribute('data-result', 'correct')
        submit.click()
        cat.click()
        expect(score).to_have_text('1 分')

        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(5)

        def solve(card):
            title = card.locator('.extension-head strong').text_content()
            for field, value in zip(card.get_by_role('textbox').all(), CASES[title][0]):
                field.fill(value)
            button = card.get_by_role('button', name='提交答案')
            button.click()
            expect(card.locator('.extension-feedback')).to_have_text('答对啦！')
            return title, button

        peek = cards.first.locator('summary')
        peek.click()
        expect(cards.first.get_by_text('参考答案', exact=True)).to_be_visible()
        peek.click()
        solve(cards.first)
        cat.click()
        expect(score).to_have_text('1 分')
        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()

        seen = set()
        for round_index in range(5):
            for card in cards.all()[1 if round_index == 0 else 0:]:
                title, button = solve(card)
                seen.add(title)
                button.click()
                if len(seen) == 9:
                    break
            if len(seen) == 9:
                break
            page.get_by_role('button', name='重新出题').click()
        assert len(seen) == 9

        cat.click()
        expect(score).to_have_text('10 分')
        expect(page.get_by_role('progressbar', name='今日答题目标')).to_have_attribute('value', '10')
        expect(care).to_be_enabled()
        care.click()
        expect(mood).to_have_attribute('value', '60')
        expect(score).to_have_text('0 分')
        play = page.get_by_role('button', name='摸摸小团子')
        play.click()
        expect(speech).to_contain_text('咕噜')
        page.reload()
        expect(play).to_be_visible()
        page.clock.set_fixed_time(day + timedelta(days=1))
        page.reload()
        expect(mood).to_have_attribute('value', '50')
        expect(page.get_by_role('progressbar', name='今日答题目标')).to_have_attribute('value', '0')
        expect(page.get_by_role('img', name='小团子在睡觉')).to_be_visible()
        assert not errors, errors


def check_cat_navigation(browser, url):
    with browser.new_context(is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        for width, height, compact in ((1280, 900, False), (820, 1180, False), (390, 844, True), (320, 720, True), (844, 390, True)):
            page.set_viewport_size({'width': width, 'height': height})
            page.goto(url)
            group = page.locator('.compact-tools' if compact else '.management')
            assert group.get_by_role('link').all_text_contents() == ['我的小猫', '数据备份']
            expect(page.locator('.side-nav .nav-group:not(.management) [data-route="cat"]')).to_have_count(0)
            for title, route in (('我的小猫', 'cat'), ('数据备份', 'backup')):
                link = group.get_by_role('link', name=title)
                expect(link).to_be_visible()
                link.click()
                expect(link).to_have_attribute('aria-current', 'page')
                expect(page).to_have_url(f'{url}#{route}')
                assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')


def check_cat_art(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Shanghai') as context:
        page = context.new_page()
        day = datetime(2026, 12, 18, 9, tzinfo=timezone.utc)
        page.clock.set_fixed_time(day)
        page.goto(url + '#cat')
        image = page.locator('.pet-cat-portrait')
        tier = page.locator('.pet-stages [aria-current="step"]')
        play = page.get_by_role('button', name='摸摸小橘子')
        progress = page.locator('.pet-hero-progress progress')

        def seed(xp, awake=False, **extra):
            state = dict(day='2026-12-18', xp=xp, mood=60 if awake else 50, cared=awake)
            page.evaluate('state => localStorage.setItem("little-math-notebook.school.v2.cat", JSON.stringify(state))', state | extra)
            page.reload()

        for xp, level in ((0, 1), (29, 1), (30, 2), (74, 2), (75, 3), (100, 3)):
            for awake in (False, True):
                seed(xp, awake)
                pose = 'awake' if awake else 'asleep'
                expect(image).to_have_attribute('src', f'cat-lv{level}-{pose}.webp', timeout=2000)
                assert image.evaluate('(el) => el.decode().then(() => el.naturalWidth === 512)')
                expect(tier).to_contain_text(f'Lv.{level}')
                expect(play).to_have_count(int(awake))
                if level < 3:
                    expect(progress).to_have_attribute('value', str(xp))
                    expect(progress).to_have_attribute('max', '30' if level == 1 else '75')
                else:
                    expect(page.locator('.pet-hero-progress')).to_contain_text('已达最高阶段')

        seed(70, True, mood=70, points=10)
        page.get_by_role('button', name='换好心情', exact=False).click()
        expect(image).to_have_attribute('src', 'cat-lv3-awake.webp')
        expect(tier).to_contain_text('Lv.3')
        seed(25, True, mood=70, points=10)
        page.get_by_role('button', name='换好心情', exact=False).click()
        expect(image).to_have_attribute('src', 'cat-lv2-awake.webp')
        expect(tier).to_contain_text('Lv.2')
        expect(progress).to_have_attribute('value', '30')
        page.clock.set_fixed_time(day + timedelta(days=1))
        page.reload()
        expect(image).to_have_attribute('src', 'cat-lv2-asleep.webp')
        expect(tier).to_contain_text('Lv.2')
        page.clock.set_fixed_time(day)

        seed(75, True, name='十二个字的名字用来测试啦')
        expect(page.locator('.pet-hero')).to_have_class('pet-hero has-painted-background')
        assert page.locator('.pet-lettering-art').evaluate('(el) => el.decode().then(() => el.naturalWidth > 0)')
        assert page.request.get(url + 'cat-hero-bg.webp').ok
        for width in (320, 390, 820, 1280):
            page.set_viewport_size({'width': width, 'height': 900})
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')

        page.route('**/cat-hero-lettering.webp', lambda route: route.abort())
        page.route('**/cat-lv3-awake.webp', lambda route: route.abort())
        seed(75, True)
        expect(page.locator('.pet-cat-fallback')).to_be_visible()
        expect(page.locator('.pet-lettering-copy')).to_be_visible()
        play.click()
        expect(page.locator('#pet-speech')).to_contain_text('咕噜')

        def use_local_edition(route):
            response = route.fetch()
            route.fulfill(response=response, body=response.text().replace('"edition": "school"', '"edition": "local"', 1))

        page.unroute('**/cat-lv3-awake.webp')
        page.route('**/records.js', use_local_edition)
        page.reload()
        expect(image).to_have_attribute('src', 'cat-lv1-asleep.webp')
        expect(page.locator('.pet-points-card .pet-number')).to_have_text('0 分')
        expect(page.locator('.pet-growth .pet-number')).to_have_text('0 经验')
        expect(page.get_by_role('group', name='成长经验测试工具')).to_have_count(0)


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true', help='also test Playwright WebKit')
    args = parser.parse_args()
    with serve() as url, sync_playwright() as playwright:
        with playwright.chromium.launch(channel='chrome') as browser:
            check(browser, url)
            check_cat(browser, url)
            check_cat_navigation(browser, url)
            check_cat_art(browser, url)
        print(f'Chrome：{len(CASES)} 道举一反三题通过判题测试，小猫通过积分、互动、跨天与成长换图测试。')
        if args.webkit:
            with playwright.webkit.launch() as browser:
                check(browser, url)
                check_cat(browser, url)
                check_cat_navigation(browser, url)
                check_cat_art(browser, url)
            print(f'WebKit：{len(CASES)} 道举一反三题通过判题测试，小猫通过积分、互动、跨天与成长换图测试。')
