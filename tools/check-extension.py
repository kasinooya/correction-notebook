"""Browser regression test. Run with Python Playwright and Chrome installed."""

from argparse import ArgumentParser
from contextlib import contextmanager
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


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true', help='also test Playwright WebKit')
    args = parser.parse_args()
    with serve() as url, sync_playwright() as playwright:
        with playwright.chromium.launch(channel='chrome') as browser:
            check(browser, url)
        print(f'Chrome：{len(CASES)} 道举一反三题通过提交判题测试。')
        if args.webkit:
            with playwright.webkit.launch() as browser:
                check(browser, url)
            print(f'WebKit：{len(CASES)} 道举一反三题通过提交判题测试。')
