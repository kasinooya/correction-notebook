"""Browser regression test. Run with Python Playwright and Chrome installed."""

import re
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
TOPICS = {'calc': '加减计算', 'reading': '读题理解', 'numbers': '数的认识', 'position': '排队与位置', 'logic': '规律与推理'}
TWO_STEP = '20 以内两步运算'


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


def choose_topics(page, *ids):
    group = page.get_by_role('group', name='知识点', exact=True)
    group.get_by_role('button', name='全选').click()
    group.get_by_role('button', name='反选').click()
    for topic in ids:
        group.get_by_role('checkbox', name=TWO_STEP if topic == 'two-step' else TOPICS[topic], exact=True).check()
    return group


def check_review(browser, url):
    with browser.new_context(viewport={'width': 1366, 'height': 1024}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url + '#backup')
        materials = page.locator('.version-list > div').filter(has=page.locator('input[data-key="2026-12-18"]')).locator('.version-materials')
        materials.locator('summary').click()
        review_ids = page.evaluate('NOTEBOOK_DATA.versions[0].records.map(record => record.id)')
        expect(materials.get_by_role('link')).to_have_count(len(review_ids))
        for record_id in review_ids:
            expect(materials.locator(f'a[href^="paper-crops/{record_id}-"]')).to_have_count(1)
        for record_id in ('park11-a6-3-3', 'park11-b2', 'park12-a6-3-3', 'unit2-b2'):
            crop_link = materials.locator(f'a[href^="paper-crops/{record_id}-"]')
            expect(crop_link).to_be_visible()
            response = page.request.get(url + crop_link.get_attribute('href'))
            assert response.ok and response.headers.get('content-type') == 'image/webp', record_id
        chair_link = materials.get_by_role('link', name='椅子够不够？')
        src = chair_link.get_attribute('href')
        assert src.startswith('paper-crops/park16-a8-4-')
        assert page.request.get(url + src).headers.get('content-type') == 'image/webp'
        page.goto(url + '#practice')
        panel = page.locator('.practice-shell')
        paper = panel.locator('.paper-image')
        expect(paper).to_have_attribute('src', src)
        assert paper.evaluate('async image => { await image.decode(); return image.naturalWidth; }') == 882
        page.get_by_role('button', name='放大原题').click()
        expect(page.get_by_role('dialog').locator('.paper-image')).to_have_attribute('src', src)
        page.get_by_role('button', name='关闭').click()

        def redo(record_id):
            page.goto(url)
            title = page.evaluate('(id) => window.NOTEBOOK_DATA.versions[0].records.find(record => record.id === id).title', record_id)
            page.get_by_role('searchbox', name='搜索错题').fill(title)
            row = page.locator(f'[data-record="{record_id}"]')
            row.locator(':scope > summary').click()
            row.get_by_role('button', name='重做这题').click()

        for record_id in ('variant9-q6-2', 'mixed1-q8-2', 'comprehensive1-c2-4'):
            redo(record_id)
            expect(paper).to_have_attribute('src', re.compile(f'^paper-crops/{record_id}-'))
            assert paper.evaluate('async image => { await image.decode(); return image.naturalWidth; }') > 0

        # A missing crop should not prevent anyone from practising the question.
        page.route('**/paper-crops/*.webp', lambda route: route.abort())
        page.reload()
        expect(paper).to_be_hidden()
        answer = page.locator('#practice-answer')
        master = page.get_by_role('button', name='标记已掌握')
        submit = page.get_by_role('button', name='提交答案')

        for width, height in [(1366, 1024), (1024, 1366), (320, 760)]:
            page.set_viewport_size({'width': width, 'height': height})
            expect(panel.locator('[data-figure="chair-dialogue"]')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            assert abs(panel.bounding_box()['width'] - page.locator('.main').bounding_box()['width']) < 1
        expect(answer).to_have_count(0)
        expect(master).to_have_count(0)
        page.get_by_role('radio', name='B. 不够').check()
        submit.click()
        expect(panel.locator('[data-result="incorrect"]')).to_be_visible()
        expect(answer).to_have_count(0)
        page.get_by_role('radio', name='A. 够了').check()
        submit.click()
        expect(answer).to_contain_text('参考答案')
        expect(answer).to_contain_text('9＋6＝15')
        expect(page.locator('#practice-result')).to_be_focused()
        expect(answer).to_be_in_viewport()
        expect(master).to_be_in_viewport()
        expect(page.locator('#toast')).to_contain_text('积分 +2')
        assert page.evaluate("""() => !JSON.parse(localStorage.getItem('little-math-notebook.school.v2.learning'))
                                    ?.states?.['park16-a8-4']""")
        master.click()
        expect(panel.locator('[data-figure="swan-pond"]')).to_be_visible()
        expect(answer).to_have_count(0)
        assert page.evaluate("""() => JSON.parse(localStorage.getItem('little-math-notebook.school.v2.learning'))
                                    .states['park16-a8-4'].status === 'mastered'""")

        redo('park16-a8-4')
        page.get_by_role('radio', name='A. 够了').check()
        submit.click()
        expect(answer).to_contain_text('答对啦！')
        expect(page.locator('#toast')).to_contain_text('已经拿过积分')

        redo('park8-b3')
        expect(panel.locator('[data-object="strawberry"]')).to_have_count(5)
        page.get_by_role('checkbox', name='2 个', exact=True).check()
        submit.click()
        expect(panel.locator('[data-result="incorrect"]')).to_be_visible()
        expect(answer).to_have_count(0)
        page.get_by_role('checkbox', name='8 个', exact=True).check()
        submit.click()
        expect(answer).to_contain_text('答对啦！')

        redo('park13-a9-2')
        expect(panel.locator('[data-figure="letter-number-line"]').locator('text')).to_have_text(['0', '5', 'A', '10', 'C', '15', 'D', 'B', '20'])
        expect(panel.locator('.practice-question')).not_to_contain_text('19')
        expect(answer).to_have_count(0)

        redo('park6-b2-2')
        expect(panel.locator('[data-figure="subtraction-choices"]')).to_be_visible()
        expect(submit).to_have_count(0)
        page.get_by_role('button', name='查看答案').click()
        expect(answer).to_be_visible()
        expect(master).to_be_visible()
        assert not errors, errors


def check(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("localStorage.setItem('little-math-notebook.school.v2.learning', '{\"states\":{}}')")
        page.goto(url + '#practice')
        page.get_by_role('button', name='去举一反三').click()
        generate = page.get_by_role('button', name='生成 10 道题')
        cards = page.locator('.extension-card')
        expect(generate).to_be_visible()
        expect(cards).to_have_count(0)
        page.get_by_role('group', name='错题范围', exact=True).get_by_role('button', name='反选').click()
        expect(generate).to_be_disabled()
        seen = set()
        for i, (topic, label) in enumerate(TOPICS.items()):
            if i:
                page.get_by_role('button', name='调整出题范围').click()
            page.get_by_role('radio', name='按知识点出题').check()
            choose_topics(page, topic)
            generate.click()
            expect(cards).to_have_count(10)
            expect(cards.locator('.extension-head > .tag')).to_have_text([label] * 10)
            signatures = cards.evaluate_all('cards => cards.map(card => card.querySelector(".extension-prompt").textContent + '
                                            '(card.querySelector(".figure-box")?.innerHTML ?? card.querySelector(".worksheet-lines")?.textContent ?? ""))')
            assert len(set(signatures)) == 10
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            for card in cards.all()[:5]:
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
        assert seen == CASES.keys(), set(CASES) - seen
        assert not errors, errors


def check_extension_layout(browser, url):
    tablet_sizes = [(1376, 1032), (1032, 1376), (1194, 834), (834, 1194), (700, 950), (390, 844)]
    for touch, sizes in [(True, tablet_sizes), (False, tablet_sizes[:1])]:
        width, height = sizes[0]
        with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=touch, has_touch=touch) as context:
            page = context.new_page()
            page.goto(url + '#extension')

            def check_widths(selectors):
                for width, height in sizes:
                    page.set_viewport_size({'width': width, 'height': height})
                    assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'), (width, height)
                    main = page.locator('.main').bounding_box()
                    for selector in selectors:
                        for panel in page.locator(selector).all():
                            rect = panel.bounding_box()
                            assert abs(rect['x'] - main['x']) < 1, (selector, width, height, rect, main)
                            assert abs(rect['width'] - main['width']) < 1, (selector, width, height, rect, main)

            expect(page.locator('.extension-setup')).to_be_visible()
            check_widths(['.extension-setup'])
            page.set_viewport_size({'width': width, 'height': height})
            page.get_by_role('checkbox', name='只练手动勾选的错题').check()
            page.locator('#extension-setup input[value="park9-q4-6"]').check()
            page.get_by_role('button', name='生成 10 道题').click()
            expect(page.locator('.extension-card')).to_have_count(10)
            check_widths(['.extension-tools', '.extension-list', '.extension-card'])

            page.set_viewport_size({'width': width, 'height': height})
            figure = page.locator('.extension-card .figure-svg').first
            assert 520 < figure.bounding_box()['width'] <= 640
            page.emulate_media(media='print')
            expect(page.locator('.extension-tools')).to_be_hidden()
            expect(page.locator('.extension-card .extension-response').first).to_be_hidden()
            expect(page.locator('.extension-card .answer-line').first).to_be_visible()
            assert 0 < figure.bounding_box()['height'] <= 150


def check_extension_scope(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        page.add_init_script('localStorage.setItem("little-math-notebook.school.v2.learning", JSON.stringify({states: {'
                             '"park14-a4-4": {status: "mastered"}, "park15-b3": {status: "verify"}}}))')
        page.goto(url + '#extension')
        choose = page.get_by_role('button', name='调整出题范围')
        generate = page.get_by_role('button', name='生成 10 道题')
        cards = page.locator('.extension-card')
        prompts = cards.locator('.extension-prompt')
        tags = cards.locator('.extension-head > .tag')
        source = cards.locator('.extension-source > span')
        ranges = page.get_by_role('group', name='错题范围', exact=True)
        pending = ranges.get_by_role('checkbox', name='待复习')
        mastered = ranges.get_by_role('checkbox', name='已掌握')
        expect(page.get_by_role('radio', name='按错题出题')).to_be_checked()
        expect(pending).to_be_checked()
        expect(mastered).not_to_be_checked()
        ranges.get_by_role('button', name='全选').click()
        expect(pending).to_be_checked()
        expect(mastered).to_be_checked()
        ranges.get_by_role('button', name='反选').click()
        expect(pending).not_to_be_checked()
        expect(mastered).not_to_be_checked()
        expect(generate).to_be_disabled()
        expect(page.locator('#extension-setup-hint')).to_contain_text('至少选择一个错题范围')
        mastered.press('Space')
        expect(mastered).to_be_checked()
        expect(mastered).to_be_focused()
        choose_topics(page, 'logic')
        expect(generate).to_be_disabled()
        expect(page.locator('#extension-setup-hint')).to_contain_text('没有匹配的错题')
        choose_topics(page, 'position')
        generate.click()
        expect(cards).to_have_count(10)
        expect(source).to_have_text(['参考错题：小华右边有几人？'] * 10)
        expect(cards.locator('.extension-head strong')).to_have_text(['队伍另一边的人'] * 10)
        first_round = set(prompts.all_text_contents())
        assert len(first_round) == 10

        prompt = prompts.first.text_content()
        nums = [int(x) for x in prompt.split() if x.isdecimal()]
        answer = str(nums[0] - nums[1] - 1)
        fields = cards.first.get_by_role('textbox')
        fields.fill(answer)
        cards.first.get_by_role('button', name='提交答案').click()
        expect(cards.first.get_by_role('status')).to_have_text('答对啦！')
        choose.click()
        expect(mastered).to_be_checked()
        expect(pending).not_to_be_checked()
        expect(page.get_by_role('checkbox', name=TOPICS['position'])).to_be_checked()
        page.get_by_role('button', name='继续本轮').click()
        expect(fields).to_have_value(answer)
        page.get_by_role('button', name='重新出题').click()
        expect(cards).to_have_count(10)
        assert first_round.isdisjoint(prompts.all_text_contents())
        expect(fields).to_have_value('')

        choose.click()
        ranges.get_by_role('button', name='全选').click()
        page.get_by_role('checkbox', name='只练手动勾选的错题').check()
        picker = page.get_by_role('group', name='指定错题')
        expect(generate).to_be_disabled()
        expect(picker.get_by_role('checkbox', name='小华和小兰之间有几人？', exact=False)).to_have_count(0)
        expect(picker.get_by_role('checkbox', name='小华右边有几人？', exact=False)).to_be_visible()
        choose_topics(page, 'reading', 'logic')
        expect(picker.get_by_role('checkbox', name='小华右边有几人？', exact=False)).to_have_count(0)
        picker.get_by_role('button', name='全选').click()
        expect(generate).to_be_enabled()
        picker.get_by_role('button', name='反选').click()
        expect(generate).to_be_disabled()
        picker.get_by_role('checkbox', name='椅子够不够？', exact=False).check()
        picker.get_by_role('checkbox', name='三个图形各代表几？', exact=False).check()
        expect(page.locator('#extension-setup-hint')).to_contain_text('已选 2 道错题')
        generate.click()
        expect(cards).to_have_count(10)
        assert set(tags.all_text_contents()) == {'读题理解', '规律与推理'}
        assert set(source.all_text_contents()) == {'参考错题：椅子够不够？', '参考错题：三个图形各代表几？'}
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')

        choose.click()
        page.get_by_role('radio', name='按知识点出题').check()
        topic_group = page.get_by_role('group', name='知识点', exact=True)
        expect(topic_group.get_by_role('checkbox', name=TOPICS['reading'])).to_be_checked()
        topic_group.get_by_role('button', name='反选').click()
        expect(topic_group.get_by_role('checkbox', name=TOPICS['reading'])).not_to_be_checked()
        expect(topic_group.get_by_role('checkbox', name=TOPICS['numbers'])).to_be_checked()
        generate.click()
        expect(cards).to_have_count(10)
        assert set(tags.all_text_contents()) == {TOPICS[topic] for topic in ('calc', 'numbers', 'position')} | {TWO_STEP}
        expect(source).to_have_count(0)

        choose.click()
        choose_topics(page)
        expect(generate).to_be_disabled()
        expect(page.locator('#extension-setup-hint')).to_contain_text('至少选择一个知识点')
        topic_group.get_by_role('button', name='全选').click()
        generate.click()
        expect(cards).to_have_count(10)
        assert set(tags.all_text_contents()) == set(TOPICS.values()) | {TWO_STEP}
        expect(source).to_have_count(0)


def check_extension_papers(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        page.goto(url + '#extension')
        locator = page.locator('.extension-paper-scope')
        body = locator.get_by_role('group', name='试卷范围', exact=True)
        generate = page.get_by_role('button', name='生成 10 道题')
        unit_one = body.get_by_role('checkbox', name='一上数学单元练习单（一）', exact=False)
        unit_two = body.get_by_role('checkbox', name='一上数学单元练习单（二）', exact=True)
        math14 = body.get_by_role('checkbox', name='数学乐园（14）', exact=True)
        extra_paper = body.get_by_role('checkbox', name='数学乐园（9）举一反三练习卷', exact=True)
        expect(locator).not_to_have_attribute('open', '')
        locator.locator('summary').click()
        expect(math14).to_be_checked()
        expect(extra_paper).to_have_count(0)
        expect(body.get_by_text('其他来源', exact=True)).to_have_count(0)
        body.get_by_role('button', name='反选').click()
        expect(math14).not_to_be_checked()
        expect(generate).to_be_disabled()
        expect(page.locator('#extension-setup-hint')).to_contain_text('至少选择一份试卷')
        body.get_by_role('button', name='全选').click()
        expect(math14).to_be_checked()
        body.get_by_role('button', name='清空').click()
        expect(math14).not_to_be_checked()
        unit_one.check()
        expect(body.get_by_text('未收录错题')).to_be_visible()
        expect(generate).to_be_disabled()
        body.get_by_role('button', name='选下周考试范围').click()
        expect(math14).to_be_checked()
        expect(body.get_by_role('checkbox', name='数学乐园（7）', exact=True)).not_to_be_checked()
        expect(body.locator('input:checked')).to_have_count(11)
        expect(unit_one).to_be_checked()
        expect(unit_two).to_be_checked()
        expect(page.locator('#extension-paper-summary')).to_have_text('下周考试范围')

        generate.click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(10)
        expected = {f'数学乐园（{i}）' for i in range(8, 17)} | {'一上数学单元练习单（二）'}
        assert set(cards.locator('.extension-source-paper').all_text_contents()) == expected
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')

        page.get_by_role('button', name='调整出题范围').click()
        expect(unit_one).to_be_checked()
        expect(unit_two).to_be_checked()
        body.get_by_role('button', name='清空').click()
        math14.check()
        unit_two.check()
        choose_topics(page, 'calc')
        generate.click()
        expect(cards).to_have_count(10)
        expect(cards.locator('.extension-head > .tag')).to_have_text(['加减计算'] * 10)
        expect(cards.locator('.extension-source-paper')).to_have_text(['数学乐园（14）'] * 10)

        page.get_by_role('button', name='调整出题范围').click()
        choose_topics(page, 'two-step')
        generate.click()
        expect(cards).to_have_count(10)
        expect(cards.locator('.extension-head > .tag')).to_have_text([TWO_STEP] * 10)
        expect(cards.locator('.extension-source-paper')).to_have_text(['数学乐园（14）'] * 10)
        assert len(set(cards.locator('.extension-source > span').all_text_contents())) >= 2


def check_two_step(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}) as context:
        page = context.new_page()
        page.goto(url + '#extension')
        page.get_by_role('radio', name='按知识点出题').check()
        choose_topics(page, 'two-step')
        page.get_by_role('button', name='生成 10 道题').click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(10)
        expect(cards.locator('.extension-head > .tag')).to_have_text([TWO_STEP] * 10)
        kinds = set()
        for card in cards.all():
            equation = card.locator('.worksheet-line > .visually-hidden').text_content().replace('空格', '□')
            sides = equation.split('＝')
            if not re.search(r'[＋－]', sides[0]):
                sides.reverse()
            match = re.fullmatch(r'(\d+|□)([＋－])(\d+|□)([＋－])(\d+|□)＝(\d+|□)', '＝'.join(sides))
            assert match, equation
            a, first, b, second, c, d = match.groups()
            kinds.add((first, second))
            expected = []
            for guess in range(21):
                x, y, z, total = [guess if token == '□' else int(token) for token in (a, b, c, d)]
                intermediate = x + (y if first == '＋' else -y)
                if intermediate + (z if second == '＋' else -z) == total:
                    assert 0 <= intermediate <= 20 and 0 <= total <= 20, equation
                    expected.append(guess)
            assert len(expected) == 1, equation
            field = card.get_by_role('textbox')
            expect(field).to_have_class(re.compile(r'\bworksheet-input\b'))
            field.fill(str(expected[0]))
            card.get_by_role('button', name='提交答案').click()
            expect(card.get_by_role('status')).to_have_text('答对啦！')
        assert len(kinds) == 4
        page.emulate_media(media='print')
        expect(cards.first.locator('.worksheet-blank')).to_be_visible()
        expect(cards.first.get_by_role('textbox')).to_be_hidden()


def check_illustrated_variants(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        page.goto(url + '#extension')
        choose = page.get_by_role('button', name='调整出题范围')
        generate = page.get_by_role('button', name='生成 10 道题')
        page.get_by_role('checkbox', name='只练手动勾选的错题').check()
        picker = page.get_by_role('group', name='指定错题')
        source = picker.locator('input[value="park9-q4-6"]')
        source.check()
        generate.click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(10)
        drawings = cards.locator('svg[data-figure="objects"]')
        expect(drawings).to_have_count(10)
        assert set(drawings.evaluate_all('(nodes) => nodes.map(node => node.dataset.layout)')) == {'part-book-bar', 'part-book-brace'}
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.emulate_media(media='print')
        expect(drawings.first).to_be_visible()
        expect(cards.first.locator('.answer-line')).to_be_visible()
        page.emulate_media(media='screen')

        choose.click()
        source.uncheck()
        picker.locator('input[value="park6-b2-2"]').check()
        generate.click()
        expect(cards).to_have_count(10)
        card = cards.first
        diagram = card.locator('svg[data-layout^="subtraction-options"]')
        description = diagram.get_attribute('aria-label')
        removed = re.search(r'－(\d+)＝', card.locator('.extension-prompt').text_content())[1]
        right = re.search(rf'第 (\d+) 幅 [^；]*划去 {removed} 个', description)[1]
        card.get_by_role('textbox').fill(right)
        card.get_by_role('button', name='提交答案').click()
        expect(card.get_by_role('status')).to_have_text('答对啦！')

        choose.click()
        picker.locator('input[value="park6-b2-2"]').uncheck()
        picker.locator('input[value="park9-q2-2"]').check()
        generate.click()
        expect(cards).to_have_count(10)
        expect(cards.first.locator('.worksheet-input.is-circle')).to_be_visible()
        expect(cards.first.locator('.figure-box')).to_have_count(0)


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
        expect(page.locator('.pet-daily-note')).to_contain_text('心情 −20')
        expect(page.get_by_role('progressbar', name='今日答题目标')).to_have_attribute('max', '5')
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
        expect(page.locator('#practice-answer [data-result="correct"]')).to_have_text('答对啦！')
        expect(page.locator('#toast')).to_contain_text('积分 +2')
        expect(submit).to_have_count(0)
        cat.click()
        expect(score).to_have_text('2 分')

        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()
        page.get_by_role('radio', name='按知识点出题').check()
        choose_topics(page, 'calc')
        page.get_by_role('button', name='生成 10 道题').click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(10)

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
        expect(score).to_have_text('2 分')
        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()

        expect(cards).to_have_count(10)
        for card in cards.all()[1:5]:
            _, button = solve(card)
            expect(page.locator('#toast')).to_contain_text('积分 +2')
            button.click()

        cat.click()
        expect(score).to_have_text('10 分')
        expect(page.get_by_role('progressbar', name='今日答题目标')).to_have_attribute('value', '5')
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
        mood = page.get_by_role('progressbar', name='小猫心情')
        expect(mood).to_have_attribute('value', '80')
        page.clock.set_fixed_time(day + timedelta(days=1))
        page.reload()
        expect(mood).to_have_attribute('value', '60')
        expect(image).to_have_attribute('src', 'cat-lv2-awake.webp')
        play.click()
        expect(page.locator('#pet-speech')).to_contain_text('咕噜')
        page.clock.set_fixed_time(day + timedelta(days=2))
        page.reload()
        expect(mood).to_have_attribute('value', '50')
        expect(image).to_have_attribute('src', 'cat-lv2-asleep.webp')
        expect(play).to_have_count(0)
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
            route.fulfill(response=response, body=response.text() + "\nwindow.NOTEBOOK_DATA.edition = 'local';\n"
                          "for (const version of window.NOTEBOOK_DATA.versions) for (const record of version.records) delete record.paper;\n")

        page.unroute('**/cat-lv3-awake.webp')
        page.route('**/records.js', use_local_edition)
        page.reload()
        expect(image).to_have_attribute('src', 'cat-lv1-asleep.webp')
        expect(page.locator('.pet-points-card .pet-number')).to_have_text('0 分')
        expect(page.locator('.pet-growth .pet-number')).to_have_text('0 经验')
        expect(page.get_by_role('group', name='成长经验测试工具')).to_have_count(0)


def check_park17_assets_and_versions(browser, url):
    key = 'little-math-notebook.school.v2'
    states = {
        'park6-b1-1': {'status': 'mastered', 'note': '本机笔记'},
        'park16-a8-4': {'status': 'verify', 'note': '保留我'},
    }
    with browser.new_context(viewport={'width': 1024, 'height': 1366}) as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate('''([key, states]) => {
            localStorage.clear();
            localStorage.setItem(key + '.learning', JSON.stringify({app: 'little-math-notebook-learning', version: 1, states}));
        }''', [key, states])
        page.reload()
        page.goto(url + '#backup')
        expect(page.locator('.version-item')).to_have_count(2)
        expect(page.locator('.version-copy strong')).to_have_text(['2026 年 12 月 22 日版本', '2026 年 12 月 18 日版本'])
        expect(page.get_by_text('当前生效：2026 年 12 月 18 日版本 · 59 道', exact=False)).to_be_visible()
        expect(page.locator('input[name="notebook-version"][data-key="2026-12-08"]')).to_have_count(0)

        page.locator('input[name="notebook-version"][data-key="2026-12-22"]').check()
        dialog = page.get_by_role('dialog', name='切换版本并融合数据？')
        expect(dialog).to_contain_text('本机已保存 2 条学习记录')
        dialog.get_by_role('button', name='取消').click()
        expect(page.locator('input[name="notebook-version"][data-key="2026-12-18"]')).to_be_checked()
        assert page.evaluate("key => JSON.parse(localStorage.getItem(key + '.learning')).states", key) == states

        page.locator('input[name="notebook-version"][data-key="2026-12-22"]').check()
        page.get_by_role('dialog', name='切换版本并融合数据？').get_by_role('button', name='融合并切换').click()
        expect(page.get_by_text('当前生效：2026 年 12 月 22 日版本 · 64 道', exact=False)).to_be_visible()
        assert page.evaluate("key => JSON.parse(localStorage.getItem(key + '.learning')).states", key) == states

        page.goto(url + '#overview')
        page.get_by_role('searchbox', name='搜索错题').fill('数学乐园（17）')
        rows = page.locator('[data-record]')
        expect(rows).to_have_count(5)
        for record_id in ['park17-a1-1-1', 'park17-a2-3-max', 'park17-a2-3-min', 'park17-a5-7', 'park17-b2-2']:
            row = page.locator(f'[data-record="{record_id}"]')
            row.locator(':scope > summary').click()
            image = row.locator('.paper-image')
            expect(image).to_be_visible()
            assert image.evaluate('async image => { await image.decode(); return image.naturalWidth; }') > 0
            expect(row.get_by_role('button', name='重做这题')).to_be_visible()
        assert not errors, errors


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true', help='also test Playwright WebKit')
    args = parser.parse_args()
    with serve() as url, sync_playwright() as playwright:
        with playwright.chromium.launch(channel='chrome') as browser:
            check_review(browser, url)
            check_park17_assets_and_versions(browser, url)
            check(browser, url)
            check_extension_layout(browser, url)
            check_extension_scope(browser, url)
            check_extension_papers(browser, url)
            check_two_step(browser, url)
            check_illustrated_variants(browser, url)
            check_cat(browser, url)
            check_cat_navigation(browser, url)
            check_cat_art(browser, url)
        print(f'Chrome：错题重练图示、答对展开答案、iPad 布局通过；举一反三 {len(CASES)} 个题型及小猫流程通过。')
        if args.webkit:
            with playwright.webkit.launch() as browser:
                check_review(browser, url)
                check_park17_assets_and_versions(browser, url)
                check(browser, url)
                check_extension_layout(browser, url)
                check_extension_scope(browser, url)
                check_extension_papers(browser, url)
                check_two_step(browser, url)
                check_illustrated_variants(browser, url)
                check_cat(browser, url)
                check_cat_navigation(browser, url)
                check_cat_art(browser, url)
            print(f'WebKit：错题重练图示、答对展开答案、iPad 布局通过；举一反三 {len(CASES)} 个题型及小猫流程通过。')
