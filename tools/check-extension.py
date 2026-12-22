"""Browser regression test. Run with Python Playwright and Chrome installed."""

import re
from argparse import ArgumentParser
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from json import dumps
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
        materials = page.locator('.version-list > div').filter(has=page.locator('input[data-key="2026-12-22"]')).locator('.version-materials')
        materials.locator('summary').click()
        review_ids = page.evaluate('NOTEBOOK_DATA.versions.at(-1).records.filter(record => record.paper).map(record => record.id)')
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
            page.goto(url + '#overview')
            title = page.evaluate('(id) => window.NOTEBOOK_DATA.versions.at(-1).records.find(record => record.id === id).title', record_id)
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
        correct = page.get_by_role('button', name='已订正', exact=True)
        submit = page.get_by_role('button', name='提交答案')

        for width, height in [(1366, 1024), (1024, 1366), (320, 760)]:
            page.set_viewport_size({'width': width, 'height': height})
            expect(panel.locator('[data-figure="chair-dialogue"]')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            assert abs(panel.bounding_box()['width'] - page.locator('.main').bounding_box()['width']) < 1
        expect(answer).to_have_count(0)
        expect(correct).to_have_count(0)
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
        expect(correct).to_be_in_viewport()
        expect(page.locator('#toast')).to_contain_text('订正或重练')
        assert page.evaluate("""() => !JSON.parse(localStorage.getItem('little-math-notebook.school.v2.learning'))
                                    ?.states?.['park16-a8-4']""")
        correct.click()
        expect(panel.locator('[data-figure="swan-pond"]')).to_be_visible()
        expect(answer).to_have_count(0)
        assert page.evaluate("""() => JSON.parse(localStorage.getItem('little-math-notebook.school.v2.learning'))
                                    .states['park16-a8-4'].status === 'corrected'""")

        redo('park16-a8-4')
        page.get_by_role('radio', name='A. 够了').check()
        submit.click()
        expect(answer).to_contain_text('答对啦！')
        expect(page.locator('#toast')).to_contain_text('订正或重练')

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
        expect(correct).to_be_visible()
        assert not errors, errors


def check_park17(browser, url):
    samples = {
        'park17-a1-1-1': ('6', '10'),
        'park17-a2-3-max': ('0', '11'),
        'park17-a2-3-min': ('11', '0'),
        'park17-a5-7': ('11－3', '11＋3－4＝10（条）'),
        'park17-b2-2': ('阳', '阳阳'),
    }
    with browser.new_context(viewport={'width': 390, 'height': 844}) as context:
        page = context.new_page()
        page.add_init_script('localStorage.setItem("little-math-notebook.school.v2.versionSelection", "2026-12-22")')
        panel = page.locator('.practice-shell')
        for record_id, (wrong, right) in samples.items():
            page.goto(url + '#overview')
            page.get_by_role('searchbox', name='搜索错题').fill('数学乐园（17）')
            expect(page.locator('[data-record]')).to_have_count(5)
            row = page.locator(f'[data-record="{record_id}"]')
            row.locator(':scope > summary').click()
            row.get_by_role('button', name='重做这题').click()
            expect(panel.locator('.paper-image')).to_be_visible()
            field = panel.get_by_role('textbox')
            submit = panel.get_by_role('button', name='提交答案')
            field.fill(wrong)
            submit.click()
            expect(panel.locator('[data-result="incorrect"]')).to_be_visible()
            field.fill(right)
            submit.click()
            expect(panel.locator('#practice-answer')).to_contain_text('答对啦！')

        page.goto(url + '#extension')
        page.get_by_role('checkbox', name='只练手动勾选的错题').check()
        for record_id in samples:
            page.locator(f'[name="selected"][value="{record_id}"]').check()
        page.get_by_role('button', name='生成 10 道题').click()
        cards = page.locator('.extension-card')
        expect(cards.locator('.extension-source-paper')).to_have_text(['数学乐园（17）'] * 10)
        expect(cards.locator('.extension-response:visible')).to_have_count(10)
        page.emulate_media(media='print')
        expect(cards.locator('.extension-response:visible')).to_have_count(0)
        expect(cards.locator('.worksheet-blank:visible')).to_have_count(6)
        expect(cards.locator('.answer-line:visible')).to_have_count(4)
        expect(cards.locator('.extension-answer:visible')).to_have_count(0)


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
                    page.locator('.math-back').click()
                    page.locator('.math-shortcut[href="#practice"]').click()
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
    with browser.new_context(viewport={'width': 1376, 'height': 1032}, has_touch=True) as context:
        page = context.new_page()
        page.goto(url + '#extension')
        setup = page.locator('.extension-setup')
        expect(setup).to_be_visible()
        assert abs(setup.bounding_box()['width'] - page.locator('.main').bounding_box()['width']) < 1
        setup.get_by_role('checkbox', name='只练手动勾选的错题').check()
        setup.locator('input[value="park9-q4-6"]').check()
        setup.get_by_role('button', name='生成 10 道题').click()
        figure = page.locator('.extension-card .figure-svg').first
        assert 520 < figure.bounding_box()['width'] <= 640
        for width, height in [(1376, 1032), (1032, 1376), (1194, 834), (834, 1194), (700, 950), (390, 844)]:
            page.set_viewport_size({'width': width, 'height': height})
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            main = page.locator('.main').bounding_box()
            for panel in page.locator('.extension-tools, .extension-list, .extension-card').all():
                rect = panel.bounding_box()
                assert abs(rect['x'] - main['x']) < 1 and abs(rect['width'] - main['width']) < 1, (width, height, rect, main)
        page.emulate_media(media='print')
        expect(page.locator('.extension-tools')).to_be_hidden()
        expect(page.locator('.extension-card .extension-response').first).to_be_hidden()
        expect(page.locator('.extension-card .answer-line').first).to_be_visible()
        assert 0 < figure.bounding_box()['height'] <= 150


def check_extension_scope(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        page.add_init_script('localStorage.setItem("little-math-notebook.school.v2.learning", JSON.stringify({states: {'
                             '"park14-a4-4": {status: "mastered", passes: 2, lastVariant: "extension:v:line-other:0"}, "park15-b3": {status: "verify"}}}))')
        page.goto(url + '#extension')
        choose = page.get_by_role('button', name='调整出题范围')
        generate = page.get_by_role('button', name='生成 10 道题')
        cards = page.locator('.extension-card')
        prompts = cards.locator('.extension-prompt')
        tags = cards.locator('.extension-head > .tag')
        source = cards.locator('.extension-source > span')
        ranges = page.get_by_role('group', name='错题范围', exact=True)
        pending = ranges.get_by_role('checkbox', name='待复习')
        corrected = ranges.get_by_role('checkbox', name='已订正')
        mastered = ranges.get_by_role('checkbox', name='已掌握')
        expect(page.get_by_role('radio', name='按错题出题')).to_be_checked()
        expect(pending).to_be_checked()
        expect(corrected).to_be_checked()
        expect(mastered).not_to_be_checked()
        ranges.get_by_role('button', name='全选').click()
        expect(pending).to_be_checked()
        expect(mastered).to_be_checked()
        ranges.get_by_role('button', name='反选').click()
        expect(pending).not_to_be_checked()
        expect(corrected).not_to_be_checked()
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
        expect(picker.get_by_role('checkbox', name='小华和小兰之间有几人？', exact=False)).to_be_visible()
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
        previous = picker.locator('input[value="park6-b2-2"]')
        expect(previous).to_be_checked()  # 普通练习不改变错题状态
        previous.uncheck()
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
        play_card = page.locator('[data-care-kind="play"]')
        care = play_card.get_by_role('button', name='陪玩换好心情', exact=True)
        mood = page.get_by_role('progressbar', name='小猫心情')
        score = page.locator('.pet-balance')
        math_practice = page.locator('.pet-practice-links').get_by_role('link', name='错题重练', exact=True)
        points_list = page.get_by_role('region', name='我的积分')
        goal = points_list.get_by_role('progressbar', name='今日答题目标')
        speech = page.locator('#pet-speech')
        expect(points_list).not_to_contain_text(re.compile(r'语文|英语|测试'))
        mood_options = page.get_by_role('region', name='小猫心情').get_by_role('group', name='换好心情')
        expect(mood_options.get_by_role('button')).to_have_text(['陪玩换好心情', '喂饭加好心情', '洗澡加好心情'])
        expect(goal).to_have_attribute('value', '0')
        expect(goal).to_have_attribute('max', '5')
        expect(care).to_be_disabled()
        expect(mood).to_have_attribute('value', '50')
        expect(page.locator('.pet-daily-note')).to_contain_text('每天回落 10')
        expect(cat).to_have_attribute('aria-current', 'page')
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        expect(page.locator('.pet-cat-portrait')).to_have_attribute('src', 'cat-lv1-asleep.webp')
        page.get_by_role('button', name='摸摸小橘子').tap()
        expect(speech).to_contain_text('咕噜')

        page.get_by_role('button', name='给小猫改名').click()
        page.get_by_label('小猫的名字').fill('小团子')
        page.get_by_role('button', name='保存名字').click()
        expect(page.get_by_role('heading', name='小团子')).to_be_visible()

        math_practice.click()
        page.get_by_role('button', name='查看答案').click()
        page.get_by_role('button', name='已订正', exact=True).click()
        cat.click()
        expect(score).to_have_text('0 分')

        math_practice.click()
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
        math_practice.click()
        equation.fill('１５ ＋ ３ ＝ １８（只）')
        equation.press('Enter')
        expect(page.locator('#practice-answer [data-result="correct"]')).to_have_text('答对啦！')
        expect(page.locator('#toast')).to_contain_text('订正或重练')
        expect(submit).to_have_count(0)
        cat.click()
        expect(score).to_have_text('0 分')

        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()
        page.get_by_role('radio', name='按知识点出题').check()
        choose_topics(page, 'calc')
        page.get_by_role('button', name='生成 10 道题').click()
        cards = page.locator('.extension-card')
        expect(cards).to_have_count(10)

        def solve(card):
            title = card.locator('.extension-head strong').text_content()
            answer = card.locator('.extension-answer .answer-block > p').first.text_content().split('。', 1)[0]
            values = CASES[title][0] if title in CASES else re.findall(r'\d+|[＋－]', answer)
            fields = card.get_by_role('textbox').all()
            assert len(fields) == len(values), (title, answer)
            for field, value in zip(fields, values):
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
        expect(score).to_have_text('0 分')
        page.locator('.pet-practice-links').get_by_role('link', name='举一反三').click()

        expect(cards).to_have_count(10)
        for card in cards.all()[1:6]:
            _, button = solve(card)
            expect(page.locator('#toast')).to_contain_text('积分 +2')
            button.click()
        solve(cards.nth(6))
        expect(page.locator('#toast')).to_contain_text('积分已攒满')

        cat.click()
        expect(score).to_have_text('10 分')
        expect(goal).to_have_attribute('value', '5')
        expect(points_list).to_contain_text('已完成')
        for button in page.locator('[data-action="pet-care"]').all():
            expect(button).to_be_enabled()
        care.click()
        expect(mood).to_have_attribute('value', '60')
        expect(page.locator('.pet-growth .pet-number')).to_have_text('0 经验')
        expect(page.locator('#toast')).to_have_text('心情 +10')
        expect(score).to_have_text('0 分')
        expect(speech).to_contain_text('毛线球')
        expect(play_card.get_by_role('button', name='今天已陪玩', exact=True)).to_be_disabled()
        play = page.get_by_role('button', name='摸摸小团子')
        play.click()
        expect(speech).to_contain_text('一起加油')
        page.reload()
        expect(play).to_be_visible()
        page.clock.set_fixed_time(day + timedelta(days=1))
        page.reload()
        expect(mood).to_have_attribute('value', '50')
        expect(score).to_have_text('0 分')
        expect(goal).to_have_attribute('value', '0')
        expect(play_card.get_by_role('button', name='重播陪玩', exact=True)).to_be_enabled()
        expect(page.locator('.pet-cat-portrait')).to_have_attribute('src', 'cat-lv1-asleep.webp')
        assert not errors, errors


def check_cat_navigation(browser, url):
    with browser.new_context(is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        for width, height, compact in ((1280, 900, False), (820, 1180, False), (390, 844, True), (320, 720, True), (844, 390, True)):
            page.set_viewport_size({'width': width, 'height': height})
            page.goto(url)
            group = page.locator('.compact-tools' if compact else '.management')
            assert group.get_by_role('link').all_text_contents() == ['我的小猫', '数据备份']
            assert page.locator('.subject-nav').get_by_role('link').all_text_contents() == ['数学', '语文', '英语']
            expect(page.locator('.side-nav .nav-group:not(.management) [data-route="cat"]')).to_have_count(0)
            for title, route in (('我的小猫', 'cat'), ('数据备份', 'backup')):
                link = group.get_by_role('link', name=title)
                expect(link).to_be_visible()
                link.click()
                expect(link).to_have_attribute('aria-current', 'page')
                expect(page).to_have_url(f'{url}#{route}')
                assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
                if route == 'cat':
                    mood = page.get_by_role('region', name='小猫心情').bounding_box()
                    points = page.get_by_role('region', name='我的积分').bounding_box()
                    if width >= 820:
                        assert mood['x'] < points['x'] and mood['y'] == points['y']
                    else:
                        assert mood['y'] < points['y']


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
                expect(play).to_be_visible()
                if level < 3:
                    expect(progress).to_have_attribute('value', str(xp))
                    expect(progress).to_have_attribute('max', '30' if level == 1 else '75')
                else:
                    expect(page.locator('.pet-hero-progress')).to_contain_text('已达最高阶段')

        seed(72, mood=70, points=10)
        page.get_by_role('button', name='陪玩换好心情', exact=True).click()
        expect(image).to_have_attribute('src', 'cat-lv3-awake.webp')
        expect(tier).to_contain_text('Lv.3')
        seed(27, mood=70, points=20)
        page.get_by_role('button', name='陪玩换好心情', exact=True).click()
        expect(image).to_have_attribute('src', 'cat-lv2-awake.webp')
        expect(tier).to_contain_text('Lv.2')
        expect(progress).to_have_attribute('value', '30')
        expect(page.locator('#toast')).to_have_text('心情 +10 · 成长经验 +3')
        expect(page.locator('.pet-growth')).to_contain_text('今天已获得成长经验')
        page.reload()
        page.get_by_role('button', name='喂饭加好心情', exact=True).click()
        expect(page.locator('#toast')).to_have_text('心情 +10')
        expect(progress).to_have_attribute('value', '30')
        page.clock.set_fixed_time(day + timedelta(days=1))
        page.reload()
        expect(image).to_have_attribute('src', 'cat-lv2-awake.webp')
        expect(progress).to_have_attribute('value', '33')
        page.reload()
        expect(progress).to_have_attribute('value', '33')
        page.clock.set_fixed_time(day + timedelta(days=4))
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
            route.fulfill(response=response, body=response.text() + "\nwindow.NOTEBOOK_DATA.edition = 'local';\n"
                          "for (const version of window.NOTEBOOK_DATA.versions) for (const record of version.records) delete record.paper;\n")

        page.unroute('**/cat-lv3-awake.webp')
        page.route('**/records.js', use_local_edition)
        page.reload()
        expect(image).to_have_attribute('src', 'cat-lv1-asleep.webp')
        expect(page.locator('.pet-balance')).to_have_text('0 分')
        expect(page.locator('.pet-growth .pet-number')).to_have_text('0 经验')
        expect(page.get_by_role('dialog', name='小猫测试工具')).not_to_be_visible()


def check_cat_animations(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Shanghai') as context:
        page = context.new_page()
        day = datetime(2026, 12, 21, 9, tzinfo=timezone.utc)
        key = 'little-math-notebook.school.v2.cat'
        page.clock.install(time=day)
        page.clock.pause_at(day + timedelta(seconds=1))
        requested = []
        errors = []
        page.on('request', lambda request: requested.append(request.url))
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url + '#cat')
        scene = page.locator('.pet-scene')
        clip = scene.locator('.pet-care-animation')
        mood = page.get_by_role('progressbar', name='小猫心情')
        score = page.locator('.pet-balance')
        read = lambda: page.evaluate('key => localStorage.getItem(key)', key)
        button = lambda action, kind: page.locator(f'[data-action="pet-{action}"][data-key="{kind}"]')

        for level, xp in ((1, 0), (2, 30), (3, 75)):
            page.evaluate('([key, state]) => localStorage.setItem(key, JSON.stringify(state))',
                          [key, dict(version=3, day='2026-12-21', points=30, xp=xp, mood=50)])
            requested.clear()
            page.reload()
            assert not any(re.search(r'cat-lv\d-(play|feed|bath)\.webp$', url) for url in requested)
            expect(page.locator('[data-action="pet-replay"]')).to_have_count(0)
            for index, kind in enumerate(('play', 'feed', 'bath'), 1):
                filename = f'cat-lv{level}-{kind}.webp'
                with page.expect_response(url + filename) as image:
                    button('care', kind).evaluate('(el) => el.click()')
                assert image.value.ok
                expect(scene).to_have_attribute('data-effect', kind)
                expect(clip).to_be_visible()
                expect(clip).to_have_attribute('data-frame', '0')
                assert clip.evaluate('''async (el, filename) => {
                  const style = getComputedStyle(el);
                  const image = new Image();
                  image.src = filename;
                  await image.decode();
                  return style.backgroundImage.includes(filename) && style.backgroundSize === '400% 300%'
                    && image.naturalWidth === 1344 && image.naturalHeight === 1008;
                }''', filename)
                expect(mood).to_have_attribute('value', str(50 + 10 * index))
                expect(score).to_have_text(f'{30 - 10 * index} 分')
                expect(button('care', kind)).to_be_disabled()

                clip.evaluate('''(el) => {
                  window.catFrames = [Number(el.dataset.frame)];
                  new MutationObserver(() => {
                    if (!el.hidden) window.catFrames.push(Number(el.dataset.frame));
                  }).observe(el, {attributes: true, attributeFilter: ['data-frame']});
                }''')
                page.clock.run_for(1910)
                expect(clip).to_have_attribute('data-frame', '11')
                assert page.evaluate('window.catFrames') == list(range(12))
                page.clock.run_for(125)
                expect(clip).to_be_hidden()

                state = read()
                button('replay', kind).evaluate('(el) => el.click()')
                expect(clip).to_have_attribute('data-frame', '0')
                assert read() == state, '重播不能扣分、加心情或加经验'
                page.clock.run_for(2040)
                expect(clip).to_be_hidden()

        page.clock.set_system_time(day + timedelta(days=1))
        page.reload()
        expect(score).to_have_text('0 分')
        expect(mood).to_have_attribute('value', '70')
        for kind in ('play', 'feed', 'bath'):
            expect(button('replay', kind)).to_be_enabled()

        page.emulate_media(reduced_motion='reduce')
        button('replay', 'feed').evaluate('(el) => el.click()')
        expect(clip).to_have_attribute('data-frame', '10')
        page.clock.run_for(1500)
        expect(clip).to_have_attribute('data-frame', '10')
        page.clock.run_for(550)
        expect(clip).to_be_hidden()

        page.route('**/cat-lv3-bath.webp', lambda route: route.abort())
        with page.expect_event('requestfailed'):
            button('replay', 'bath').evaluate('(el) => el.click()')
        expect(clip).to_be_hidden()
        expect(scene.locator('.pet-cat-portrait')).to_be_visible()
        assert not errors, errors


def check_cat_test_mode(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Shanghai') as context:
        page = context.new_page()
        page.clock.set_fixed_time(datetime(2026, 12, 21, 9, tzinfo=timezone.utc))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        key = 'little-math-notebook.school.v2.cat'
        read = lambda suffix='': page.evaluate('key => JSON.parse(localStorage.getItem(key))', key + suffix)
        page.goto(url + '#cat')
        page.evaluate('key => localStorage.setItem(key, JSON.stringify({day:"2026-12-21", xp:25, points:8, name:"正式小猫"}))', key)
        page.reload()
        sandbox = page.get_by_role('dialog', name='小猫测试工具')
        xp = page.locator('.pet-growth .pet-number')
        score = page.locator('.pet-balance')
        replay = page.get_by_role('button', name='重播喂饭')
        expect(sandbox).not_to_be_visible()
        expect(page.locator('.pet-page')).not_to_contain_text('测试')
        expect(score).to_have_text('8 分')
        official = read()

        page.goto(url + '#backup')
        expect(page.locator('#main-content')).not_to_contain_text('小猫测试')
        page.goto(url + '?pet-test=1#cat')
        expect(sandbox).to_be_visible()
        expect(page).to_have_url(url + '#cat')
        expect(sandbox.locator('#pet-test-counts')).to_have_text('积分 0 · 经验 0')
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        sandbox.get_by_role('button', name='+10 积分', exact=True).click()
        for _ in range(6):
            sandbox.get_by_role('button', name='+5 经验', exact=True).click()
        expect(sandbox.locator('#pet-test-counts')).to_have_text('积分 10 · 经验 30')
        sandbox.get_by_role('button', name='关闭', exact=True).click()
        expect(sandbox).not_to_be_visible()
        expect(page.locator('.pet-page')).not_to_contain_text('测试')
        expect(score).to_have_text('10 分')
        expect(xp).to_have_text('30 经验')
        expect(page.locator('.pet-scene')).to_have_attribute('data-level', '2')
        page.get_by_role('button', name='喂饭加好心情', exact=True).click()
        expect(page.locator('.pet-scene')).to_have_attribute('data-effect', 'feed')
        expect(replay).to_be_enabled()
        expect(score).to_have_text('0 分')
        assert read() == official

        page.reload()
        expect(sandbox).not_to_be_visible()
        expect(xp).to_have_text('30 经验')
        expect(replay).to_be_enabled()
        page.goto(url + '#overview')
        page.get_by_role('searchbox', name='搜索错题').fill('天鹅')
        record = page.locator('[data-record="park16-a10"]')
        record.locator(':scope > summary').click()
        record.get_by_role('button', name='重做这题').click()
        page.get_by_role('textbox', name='我的算式').fill('15 + 3 = 18')
        page.locator('.review-work').get_by_role('button', name='提交答案').click()
        expect(page.locator('#toast')).to_contain_text('数学积分 +2')
        assert read()['points'] == 10
        assert read('.test')['points'] == 0
        page.goto(url + '#cat')
        expect(page.get_by_role('progressbar', name='今日答题目标')).to_have_attribute('value', '1')
        page.goto(url + '?pet-test=0#cat')
        expect(page).to_have_url(url + '#cat')
        expect(sandbox).not_to_be_visible()
        expect(replay).to_have_count(0)
        expect(page.get_by_role('heading', name='正式小猫')).to_be_visible()
        expect(score).to_have_text('10 分')
        expect(xp).to_have_text('25 经验')
        official = read()

        page.goto(url + '?pet-test=1#cat')
        expect(page).to_have_url(url + '#cat')
        expect(sandbox).to_be_visible()
        expect(sandbox.locator('#pet-test-counts')).to_have_text('积分 0 · 经验 30')
        sandbox.get_by_role('button', name='重置测试数据').click()
        expect(sandbox.locator('#pet-test-counts')).to_have_text('积分 0 · 经验 0')
        assert read() == official
        sandbox.get_by_role('button', name='关闭测试模式', exact=True).click()
        expect(sandbox).not_to_be_visible()
        page.reload()
        expect(sandbox).not_to_be_visible()
        expect(score).to_have_text('10 分')
        assert not errors, errors


def check_math_progress(browser, url):
    key = 'little-math-notebook.school.v2.learning'
    with browser.new_context(viewport={'width': 1032, 'height': 1376}, has_touch=True) as context:
        page = context.new_page()
        page.goto(url + '#overview')
        page.evaluate('''key => localStorage.setItem(key, JSON.stringify({states: {
          'park16-a8-4': {status: 'mastered', tested: true, note: '旧笔记'}, 'park15-b3': {status: 'verify'},
          'park14-a4-4': {status: 'pending'}
        }}))''', key)
        page.reload()

        def saved():
            return page.evaluate('key => JSON.parse(localStorage.getItem(key)).states', key)

        def state(id, status):
            page.get_by_role('searchbox', name='搜索错题').fill({
                'park14-a4-4': '右边有几人', 'park16-a8-4': '还缺 14 把', 'park15-b3': '小华和小兰'
            }[id])
            row = page.locator(f'[data-record="{id}"]')
            expect(row.locator('.status')).to_have_text(status)
            return row

        filters = page.get_by_role('group', name='按状态筛选')
        expect(filters.get_by_role('button')).to_have_text(['全部59', '待复习58', '已订正1', '已掌握0'])
        state('park16-a8-4', '已订正')
        state('park15-b3', '待复习')
        id = 'park14-a4-4'
        row = state(id, '待复习')
        row.locator(':scope > summary').click()
        row.get_by_role('button', name='已订正', exact=True).click()
        expect(row.locator('.status')).to_have_text('已订正')
        expect(filters.get_by_role('button')).to_have_text(['全部59', '待复习57', '已订正2', '已掌握0'])
        expect(page.locator('.stats .stat-value')).to_have_text(['57', '2', '0', '59', '0%'])
        page.locator('.stats [data-key="corrected"]').click()
        expect(filters.locator('[data-key="corrected"]')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#record-list .record')).to_have_count(2)
        page.locator('.stats [data-key="all"]').click()
        expect(filters.locator('[data-key="all"]')).to_have_attribute('aria-pressed', 'true')
        assert saved()[id]['status'] == 'corrected'
        assert saved()['park16-a8-4'] == {'status': 'corrected', 'note': '旧笔记'}

        page.goto(url + '#extension')
        page.get_by_role('radio', name='按错题出题').check()
        ranges = page.get_by_role('group', name='错题范围', exact=True)
        ranges.get_by_role('checkbox', name='待复习').uncheck()
        page.get_by_role('checkbox', name='只练手动勾选的错题').check()
        page.locator(f'[name="selected"][value="{id}"]').check()
        page.get_by_role('button', name='生成 10 道题').click()
        cards = page.locator('.extension-card')

        def submit(card, wrong=False, exam=False):
            prompt = card.locator('.extension-prompt').inner_text()
            total, one_side = [int(x) for x in prompt.split() if x.isdecimal()]
            card.get_by_role('textbox').fill('999' if wrong else str(total - one_side - 1))
            card.get_by_role('button', name='提交答案').click()
            if not exam:
                expect(card.get_by_role('status')).to_have_text('还不对，再想一想。改好可以再提交。' if wrong else '答对啦！')
            return prompt

        cards.nth(0).locator('.extension-answer summary').click()
        submit(cards.nth(0))
        assert saved()[id] == {'status': 'corrected', 'note': ''}
        submit(cards.nth(1), wrong=True)
        submit(cards.nth(1))
        submit(cards.nth(2))
        assert saved()[id] == {'status': 'corrected', 'note': ''}, '同一轮的多个变式练习不累积通过次数'
        expect(page.locator('#toast')).to_contain_text('积分 +2')

        def self_check(status, correct_first=False):
            page.goto(url + '#overview')
            row = state(id, status)
            if row.get_attribute('open') is None:
                row.locator(':scope > summary').click()
            if correct_first:
                row.get_by_role('button', name='已订正', exact=True).click()
            row.get_by_role('button', name='单题自检', exact=True).click()
            expect(cards).to_have_count(1)
            expect(cards.first.locator('.extension-answer')).to_have_count(0)

        self_check('已订正')
        submit(cards.first, exam=True)
        expect(cards.first.get_by_role('status')).to_contain_text('1 / 2 次')
        expect(cards.first.get_by_role('button', name='提交答案')).to_have_count(0)
        assert saved()[id]['passes'] == 1
        page.get_by_role('button', name='开始下一轮自检').click()
        submit(cards.first, wrong=True, exam=True)
        expect(cards.first.get_by_role('status')).to_contain_text('连续次数已清零')
        assert id not in saved()

        self_check('待复习', correct_first=True)
        first = submit(cards.first, exam=True)
        assert saved()[id]['passes'] == 1
        page.get_by_role('button', name='开始下一轮自检').click()
        cards.first.get_by_role('button', name='跳过这题').click()
        assert saved()[id]['passes'] == 1
        progress = saved()[id]
        page.goto(url + '#backup')
        backup = {'app': 'little-math-notebook-learning', 'version': 1, 'states': {id: progress}}
        for _ in range(2):
            page.get_by_label('选择学习数据备份').set_input_files({
                'name': 'progress.json', 'mimeType': 'application/json', 'buffer': dumps(backup).encode()
            })
            page.get_by_role('button', name='读取学习数据').click()
            expect(page.locator('#toast')).to_contain_text('已合并 1 条学习状态')
            assert saved()[id] == progress
        for version in ('2026-12-22', '2026-12-18'):
            page.locator(f'.version-item:has(input[data-key="{version}"])').click()
            page.get_by_role('button', name='融合并切换').click()
            assert saved()[id] == progress
            assert saved()['park16-a8-4']['note'] == '旧笔记'
        page.reload()
        self_check('已订正')
        assert submit(cards.first, exam=True) != first, '刷新后要出不同的变式'
        expect(cards.first.get_by_role('status')).to_contain_text('连续通过 2 次，已掌握')
        assert saved()[id]['status'] == 'mastered' and saved()[id]['passes'] == 2

        page.goto(url + '#overview')
        page.reload()
        state(id, '已掌握')
        expect(page.get_by_role('group', name='按状态筛选').get_by_role('button')).to_have_text(['全部59', '待复习57', '已订正1', '已掌握1'])
        # A source outside the paper filter can still be tested from its own record.
        page.goto(url + '#overview')
        page.get_by_role('searchbox', name='搜索错题').fill('一上数学单元自习题（第二版）')
        outside = page.locator('[data-record="self2-b1"]')
        outside.locator(':scope > summary').click()
        outside.get_by_role('button', name='已订正', exact=True).click()
        outside.get_by_role('button', name='单题自检', exact=True).click()
        assert page.url.endswith('#assessment')
        expect(cards.locator('.extension-source-paper')).to_have_text(['一上数学单元自习题（第二版）'])


def check_place_value_exam(browser, url):
    record_id = 'park13-a3-3'
    with browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True) as context:
        # Keep random fixed so this test can detect missing history, not just get lucky on a reroll.
        context.add_init_script('Math.random = () => .5;')
        page = context.new_page()
        page.goto(url + '#overview')
        page.evaluate('''id => localStorage.setItem('little-math-notebook.school.v2.learning', JSON.stringify({states: {
          [id]: {status: 'mastered', passes: 2, lastVariant: 'extension:v:tens:7', note: '保留这条笔记'}
        }}))''', record_id)
        page.reload()

        def open_record(status):
            page.goto(url + '#overview')
            page.get_by_role('searchbox', name='搜索错题').fill('十位上是 1 的数')
            row = page.locator(f'[data-record="{record_id}"]')
            expect(row.locator('.status')).to_have_text(status)
            if row.get_attribute('open') is None:
                row.locator(':scope > summary').click()
            return row

        row = open_record('已订正')
        expect(row.locator('.record-note')).to_have_text('保留这条笔记')
        expect(row.get_by_text('自检已连续通过 1 / 2 次。')).to_have_count(0)
        row.get_by_role('button', name='重做这题').click()
        image = page.locator('.paper-image')
        expect(image).to_have_attribute('src', re.compile(f'^paper-crops/{record_id}-'))
        assert image.evaluate('async img => { await img.decode(); return img.naturalWidth > 0; }')
        page.get_by_role('textbox', name='所有符合条件的数').fill('10、11、12、13、14、15、16、17、18、19')
        page.get_by_role('textbox', name='一共有几个').fill('10')
        page.get_by_role('button', name='提交答案').click()
        expect(page.locator('#practice-answer')).to_contain_text('一共 10 个')

        def start(status, correct_first=False):
            row = open_record(status)
            if correct_first:
                row.get_by_role('button', name='已订正', exact=True).click()
            row.get_by_role('button', name='单题自检', exact=True).click()

        prompts = set()
        card = page.locator('.extension-card')
        feedback = card.get_by_role('status')

        def check_variant():
            expect(card).to_have_count(1)
            expect(card.locator('.figure-box')).to_have_count(0)
            expect(card.locator('.extension-source')).to_contain_text('参考错题：十位上是 1 的数')
            expect(card.locator('.worksheet-line')).to_have_count(2)
            expect(card.locator('.worksheet-slot.is-line')).to_have_count(2)
            expect(card.get_by_role('textbox', name='所有符合条件的数')).to_be_visible()
            expect(card.get_by_role('textbox', name='一共有几个')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            prompt = card.locator('.extension-prompt').inner_text()
            assert prompt not in prompts, '未作答、跳过、答错或刷新后都要换变式'
            prompts.add(prompt)
            start, end = map(int, re.fullmatch(r'在 (\d+)～(\d+) 中，十位上是“1”的数有：', prompt).groups())
            return [n for n in range(start, end + 1) if n // 10 == 1]

        def submit(numbers, count):
            card.get_by_role('textbox', name='所有符合条件的数').fill('，'.join(map(str, reversed(numbers))))
            card.get_by_role('textbox', name='一共有几个').fill(str(count))
            card.get_by_role('button', name='提交答案').click()

        start('已订正')
        check_variant()
        page.emulate_media(media='print')
        expect(card.locator('.worksheet-slot.is-line .worksheet-blank').first).to_be_visible()
        expect(card.get_by_role('textbox', name='所有符合条件的数')).to_be_hidden()
        page.emulate_media(media='screen')
        page.get_by_role('button', name='换一轮自检').click()
        check_variant()
        card.get_by_role('button', name='跳过这题').click()
        page.get_by_role('button', name='开始下一轮自检').click()
        check_variant()
        page.reload()
        start('已订正')
        numbers = check_variant()
        submit(numbers, len(numbers) + 1)
        expect(feedback).to_contain_text('连续次数已清零')
        start('待复习', correct_first=True)
        numbers = check_variant()
        submit(numbers, len(numbers))
        expect(feedback).to_contain_text('1 / 2 次')
        page.get_by_role('button', name='开始下一轮自检').click()
        numbers = check_variant()
        submit(numbers, len(numbers))
        expect(feedback).to_contain_text('连续通过 2 次，已掌握')
        expect(open_record('已掌握').locator('.record-note')).to_have_text('保留这条笔记')


def check_exam_scope_regression(browser, url):
    with browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True) as context:
        context.add_init_script('Math.random = () => .5;')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url + '#overview')
        shortcut = page.locator('.math-shortcut[href="#assessment"]')
        cards = page.locator('.extension-card')
        scope = page.locator('#math-exam-title')
        start = page.get_by_role('button', name='开始批量自检', exact=True)
        overview = page.locator('.subject-nav [href="#overview"]')
        first_id, second_id = 'park13-a3-3', 'park16-b4-1'
        first = cards.filter(has=page.get_by_text('参考错题：十位上是 1 的数', exact=True))
        second = cards.filter(has=page.get_by_text('参考错题：□ 和 ☆ 各是多少？', exact=True))
        submit_name = '提交答案'

        def record(record_id, search):
            page.get_by_role('searchbox', name='搜索错题').fill(search)
            row = page.locator(f'[data-record="{record_id}"]')
            if row.get_attribute('open') is None:
                row.locator(':scope > summary').click()
            return row

        def correct(record_id, search):
            row = record(record_id, search)
            row.get_by_role('button', name='已订正', exact=True).click()
            expect(row.locator('.status')).to_have_text('已订正')
            return row

        row = correct(first_id, '十位上是 1 的数')
        row.get_by_role('button', name='单题自检', exact=True).click()
        expect(scope).to_have_text('单题自检 · 本轮 1 道')
        expect(cards).to_have_count(1)
        expect(first).to_have_count(1)
        overview.click()
        correct(second_id, '□ 和 ☆ 各是多少？')
        page.locator('.notebook-tools [data-key="corrected"]').click()
        expect(page.locator('#record-list [data-record]')).to_have_count(1)  # 搜索只显示第二题，不限制考试范围。
        shortcut.click()
        expect(scope).to_have_text('批量自检 · 可考 2 道')
        expect(cards).to_have_count(0)  # 首页入口不允许恢复刚离开的单题试卷。

        def check_round():
            expect(scope).to_have_text('批量自检 · 本轮 2 道')
            expect(cards).to_have_count(2)
            assert set(cards.evaluate_all('cards => cards.map(card => card.dataset.sourceId)')) == {first_id, second_id}
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
            return [card.locator('.worksheet-lines').inner_text() + card.locator('.extension-prompt').inner_text() for card in (first, second)]

        def fill_list(wrong=False):
            start_at, end_at = map(int, re.fullmatch(r'在 (\d+)～(\d+) 中，十位上是“1”的数有：', first.locator('.extension-prompt').inner_text()).groups())
            matching = [n for n in range(start_at, end_at + 1) if n // 10 == 1]
            first.get_by_role('textbox', name='所有符合条件的数').fill('、'.join(map(str, matching)))
            first.get_by_role('textbox', name='一共有几个').fill(str(len(matching) + wrong))

        def fill_symbols():
            prompt = second.locator('.extension-prompt').inner_text()
            left, right = re.fullmatch(r'每个(.)、(.)都代表一个数。两个图形各表示几？', prompt).groups()
            equations = second.locator('.worksheet-line').all_text_contents()
            assert len(equations) == 2
            total = int(re.fullmatch(rf'{left}＋{right}＝(\d+)', equations[0])[1])
            doubled = int(re.fullmatch(rf'{left}＋{left}＋{right}＝(\d+)', equations[1])[1])
            answer = doubled - total
            second.get_by_role('textbox', name=f'{left} 表示几').fill(str(answer))
            second.get_by_role('textbox', name=f'{right} 表示几').fill(str(total - answer))

        start.click()
        round_one = check_round()
        expect(cards.locator('.extension-answer')).to_have_count(0)
        first.get_by_role('button', name=submit_name).click()
        expect(first.get_by_role('status')).to_have_attribute('data-result', 'empty')
        expect(page.locator('#math-exam-progress')).to_have_text('已提交 0 / 2 道')
        fill_symbols()
        drafts = [field.input_value() for field in second.get_by_role('textbox').all()]
        fill_list()
        first.get_by_role('button', name=submit_name).click()
        expect(first.get_by_role('status')).to_contain_text('1 / 2 次')
        expect(first.get_by_role('button', name=submit_name)).to_have_count(0)
        assert drafts == [field.input_value() for field in second.get_by_role('textbox').all()]
        second.get_by_role('button', name=submit_name).click()
        expect(second.get_by_role('status')).to_contain_text('1 / 2 次')
        expect(page.locator('#math-exam-progress')).to_have_text('已提交 2 / 2 道')

        page.get_by_role('button', name='开始下一轮自检').click()
        round_two = check_round()
        assert all(new != old for new, old in zip(round_two, round_one))
        page.reload()
        expect(scope).to_have_text('批量自检 · 可考 2 道')
        start.click()
        assert all(new not in (one, two) for new, one, two in zip(check_round(), round_one, round_two))
        fill_list(wrong=True)
        first.get_by_role('button', name=submit_name).click()
        expect(first.get_by_role('status')).to_contain_text('连续次数已清零')
        expect(second.get_by_role('button', name=submit_name)).to_be_enabled()
        fill_symbols()
        second.get_by_role('button', name=submit_name).click()
        expect(second.get_by_role('status')).to_contain_text('连续通过 2 次，已掌握')
        expect(page.get_by_role('button', name='开始下一轮自检')).to_have_count(0)

        page.get_by_role('link', name='回错题清单', exact=True).click()
        page.locator('.notebook-tools [data-key="all"]').click()
        expect(record(first_id, '十位上是 1 的数').locator('.status')).to_have_text('待复习')
        mastered = record(second_id, '□ 和 ☆ 各是多少？')
        expect(mastered.locator('.status')).to_have_text('已掌握')
        mastered.get_by_role('button', name='单题自检', exact=True).click()
        expect(scope).to_have_text('单题自检 · 本轮 1 道')
        expect(second).to_have_count(1)
        page.get_by_role('button', name='返回批量自检').click()
        expect(scope).to_have_text('批量自检 · 可考 0 道')
        expect(start).to_have_count(0)
        assert not errors, errors


def check_exam_batch_limits(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True) as context:
        context.add_init_script('Math.random = () => .5;')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url + '#assessment')
        stable, added = page.evaluate('''() => {
            const [first, last] = NOTEBOOK_DATA.versions;
            const ids = first.records.map(item => item.id);
            return [ids, last.records.map(item => item.id).filter(id => !ids.includes(id))];
        }''')
        assert (len(stable), len(added)) == (59, 5)
        scope = page.locator('#math-exam-title')
        start = page.get_by_role('button', name='开始批量自检', exact=True)
        change = page.get_by_role('button', name='换一轮自检', exact=True)
        cards = page.locator('.extension-card')

        def install_states(ids):
            page.evaluate('''ids => localStorage.setItem('little-math-notebook.school.v2.learning', JSON.stringify({states:
                Object.fromEntries(ids.map(id => [id, { status: 'corrected' }]))}))''', ids)
            page.reload()

        def round_ids(count):
            expect(scope).to_have_text(f'批量自检 · 本轮 {count} 道')
            expect(cards).to_have_count(count)
            ids = cards.evaluate_all('cards => cards.map(card => card.dataset.sourceId)')
            assert len(set(ids)) == count, ids
            return set(ids)

        def cover(ids, count):
            expect(scope).to_have_text(f'批量自检 · 可考 {len(ids)} 道')
            start.click()
            seen = round_ids(count)
            assert seen <= set(ids)
            for _ in range((len(ids) - 1) // count):
                change.click()
                seen.update(round_ids(count))
            assert seen == set(ids), (set(ids) - seen, seen - set(ids))

        expect(scope).to_have_text('批量自检 · 可考 0 道')
        expect(start).to_have_count(0)
        for size in (1, 2, 10, 11, 59):
            # Also seed a corrected item from the inactive version: it must not enter the default exam.
            install_states(stable[:size] + added)
            cover(stable[:size], min(size, 10))
        expect(page.locator('#math-exam-progress')).to_have_text('已提交 0 / 10 道')

        page.goto(url + '#backup')
        page.locator('.version-item:has(input[data-key="2026-12-22"])').click()
        page.get_by_role('button', name='融合并切换').click()
        page.goto(url + '#assessment')
        cover(stable + added, 10)
        assert not errors, errors


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true', help='also test Playwright WebKit')
    parser.add_argument('--assessment-only', action='store_true', help='run math assessment regressions only')
    args = parser.parse_args()
    with serve() as url, sync_playwright() as playwright:
        engines = [('Chrome', playwright.chromium, {'channel': 'chrome'})]
        if args.webkit:
            engines.append(('WebKit', playwright.webkit, {}))
        for name, engine, options in engines:
            with engine.launch(**options) as browser:
                for case in (check_exam_scope_regression, check_exam_batch_limits, check_math_progress, check_place_value_exam):
                    case(browser, url)
                    print(f'{name}：{case.__name__} 通过', flush=True)
                if name == 'Chrome':
                    local_file = Path(__file__).resolve().parents[1] / 'site' / 'index.html'
                    check_exam_scope_regression(browser, local_file.as_uri())
                    print(f'{name}：file:// 批量入口回归通过', flush=True)
                if not args.assessment_only:
                    for case in (check_review, check_park17, check, check_extension_layout, check_extension_scope, check_extension_papers,
                                 check_two_step, check_illustrated_variants, check_cat, check_cat_navigation, check_cat_art,
                                 check_cat_animations, check_cat_test_mode):
                        case(browser, url)
                    print(f'{name}：错题重练、举一反三 {len(CASES)} 个题型、iPad 布局及小猫流程通过。', flush=True)
