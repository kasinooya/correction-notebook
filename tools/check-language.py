"""Run the language notebooks and verify they leave cat points unchanged.

The browser TTS calls are intercepted to test both callbacks without depending
on the test machine's installed voices. This does not certify device audio.
"""

from argparse import ArgumentParser
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


DICTIONARY = 'https://freedictionaryapi.com/api/v1/entries/en/'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve():
    handler = partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1] / 'site'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()
            thread.join()


TTS = """
Object.defineProperty(window, 'SpeechSynthesisUtterance', {value: class {
  constructor(text) { this.text = text; }
}});
window.ttsCalls = [];
window.ttsVoices = [];
Object.defineProperty(window, 'speechSynthesis', { value: {
  cancel() {},
  getVoices() { return [
    {lang: 'zh-CN', localService: false}, {lang: 'zh-CN', localService: true},
    {name: 'Albert', lang: 'en-US', localService: true, default: true},
    {name: 'Samantha', lang: 'en-US', localService: true},
    {name: 'Cloud UK', lang: 'en-GB', localService: false},
    {name: 'Daniel', lang: 'en_GB', localService: true}
  ].filter(voice => !(window.ttsNoBritish && voice.name === 'Daniel')); },
  speak(utterance) {
    window.ttsCalls.push({text: utterance.text, lang: utterance.lang, local: utterance.voice.localService});
    window.ttsVoices.push(utterance.voice.name);
    queueMicrotask(() => { if (window.ttsFail) utterance.onerror(); else utterance.onend(); });
  }
}});
"""


def check(browser, url, directory):
    birthday = datetime(2026, 12, 21, 9, tzinfo=timezone.utc)
    key = 'little-math-notebook.school.v2'
    with browser.new_context(viewport={'width': 820, 'height': 1180}, is_mobile=True, has_touch=True,
                             timezone_id='Asia/Shanghai') as context:
        context.add_init_script(TTS)
        context.route('**/english-audio/*/*.mp3', lambda route: route.abort())
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.clock.set_fixed_time(birthday)
        page.goto(url)
        pet_key = key + '.cat'
        page.evaluate('key => localStorage.setItem(key, JSON.stringify({day:"2026-12-21", mood:65, points:8, xp:0, name:"小橘子"}))', pet_key)
        pet_state = page.evaluate('key => localStorage.getItem(key)', pet_key)
        for size in [(1366, 1024), (820, 1180), (320, 720)]:
            page.set_viewport_size(dict(zip(('width', 'height'), size)))
            expect(page.locator('.subject-nav a')).to_have_text(['数学', '语文', '英语'])
            expect(page.get_by_role('heading', name='数学错题本')).to_be_visible()
            expect(page.locator('.math-shortcuts > a')).to_have_count(4)
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.locator('.subject-nav [href="#chinese"]').tap()
        heading = page.get_by_role('heading', name='语文错题本')
        expect(heading).to_be_visible()

        def add(word, speech='', audition=False):
            page.get_by_role('button', name='错题录入').click()
            page.locator('#lang-add [name="word"]').fill(word)
            if speech:
                page.get_by_label('朗读词组').fill(speech)
            if audition:
                page.get_by_role('button', name='试听').click()
                page.wait_for_function('word => window.ttsCalls.at(-1)?.text === word', arg=speech or word)
                expect(page.locator('#lang-audio-status')).to_be_empty()
                assert page.evaluate('window.ttsCalls.at(-1)') == {
                    'text': speech or word, 'lang': 'en-US' if word.isascii() else 'zh-CN', 'local': True}
            page.get_by_role('button', name='保存错题').click()
            expect(page.locator('.lang-log')).to_contain_text(word)

        submit = page.get_by_role('button', name='提交答案')
        listen = page.get_by_role('button', name='播放声音')
        next_question = page.get_by_role('button', name='下一题')
        choice = page.locator('[data-lang-action="pick"]')

        def hear():
            listen.click()
            expect(page.locator('#lang-audio-status')).to_contain_text('播放完啦')
            return page.evaluate('window.ttsCalls.at(-1).text')

        def pick(answer):
            choice.filter(has_text=answer).click()
            submit.click()

        def answer_choices(subject, count, wrong_first=False, exam=False):
            label = '听音自检' if subject == 'chinese' else '练读自检'
            page.get_by_role('button', name=label if exam else '开始选字' if subject == 'chinese' else '开始练读', exact=True).click()
            for i in range(count):
                expect(submit).to_be_disabled()
                spoken = hear()
                answer = '长' if spoken == '长大的长' else spoken
                choice.filter(has_text=answer).click()
                expect(submit).to_be_enabled()
                if i == 0 and wrong_first:
                    choice.filter(has_not_text=answer).first.click()
                    submit.click()
                    expect(page.locator('#lang-feedback')).to_contain_text('还不对')
                    page.get_by_role('button', name='看答案').click()
                    expect(page.locator('.lang-reveal')).to_contain_text(answer)
                    hear()
                pick(answer)
                expect(page.locator('#lang-feedback')).to_contain_text('答对啦！')
                expect(page.locator('#lang-feedback')).not_to_contain_text('积分')
                next_question.click()
            expect(page.get_by_role('heading', name='这一轮练完啦！')).to_be_visible()
            page.get_by_role('button', name='回错题本').click()

        add('长', '长大的长', audition=True)
        page.get_by_role('button', name='开始选字').click()
        expect(page.locator('#lang-book-message')).to_contain_text('没有足够的错题')
        add('河')
        page.get_by_role('button', name='开始选字').click()
        expect(choice).to_have_count(2)
        page.evaluate('window.ttsFail = true')
        listen.click()
        expect(page.locator('#lang-audio-status')).to_contain_text('没有播出声音')
        choice.first.click()
        expect(submit).to_be_disabled()
        page.get_by_role('button', name='跳过').click()
        page.get_by_role('button', name='回错题本').click()
        page.evaluate('window.ttsFail = false')
        for word in ('海', '鸟', '书'):
            add(word)
        answer_choices('chinese', 5, wrong_first=True)
        expect(page.locator('.stats .stat-value')).to_have_text(['5', '0', '0', '5', '0%'])
        expect(page.locator('.lang-log .status.corrected')).to_have_count(5)
        expect(page.get_by_role('button', name='听音自检', exact=True)).to_be_disabled()

        page.goto(url + '#english')
        add('book', audition=True)
        for word in ('cat', 'dog', 'sun'):
            add(word)
        answer_choices('english', 4)
        book = page.locator('.lang-log li').filter(has_text='book')
        expect(book).to_contain_text('会读 · 已订正')
        expect(book).to_contain_text('会写 · 待复习')

        def spell_round(count, independent):
            page.evaluate('() => { Math.random = () => .9; }')
            page.get_by_role('button', name='开始默写', exact=True).click()
            page.get_by_role('button', name='完整键盘挑战' if independent else '提示字母练习', exact=True).click()
            for _ in range(count):
                word = hear()
                expect(page.locator('[data-letter]')).to_have_count(0 if independent else len(set(word)) + 2)
                if independent:
                    answer = page.get_by_role('textbox', name='你的答案', exact=True)
                    answer.fill(word)
                    answer.press('Enter')
                else:
                    for letter in word:
                        page.locator(f'[data-letter="{letter}"]').click()
                    submit.click()
                expect(page.locator('#lang-feedback')).to_contain_text('答对啦！')
                next_question.click()
            page.get_by_role('button', name='回错题本').click()

        spell_round(4, independent=False)
        expect(book).to_contain_text('会写 · 已订正')
        expect(page.locator('.stats .stat-value')).to_have_text(['0', '4', '0', '4', '0%'])
        assert page.evaluate('key => localStorage.getItem(key)', pet_key) == pet_state
        page.goto(url + '#cat')
        expect(page.locator('.pet-balance')).to_have_text('8 分')
        expect(page.locator('.pet-growth .pet-number')).to_have_text('0 经验')
        expect(page.get_by_role('progressbar', name='小猫心情')).to_have_attribute('value', '65')
        for button in page.locator('[data-action="pet-care"]').all():
            expect(button).to_be_disabled()
        expect(page.locator('[data-action="pet-replay"]')).to_have_count(0)

        page.goto(url + '#backup')
        backup = directory / '语英.json'
        with page.expect_download() as download:
            page.get_by_role('button', name='导出语英错题 JSON').click()
        download.value.save_as(backup)
        payload = json.loads(backup.read_text(encoding='utf-8'))
        assert len(payload['rows']) == 9
        assert not set(payload) & {'points', 'xp', 'cat'}

        page.goto(url + '#english')
        spell_round(4, independent=True)
        expect(book).to_contain_text('会写 · 已订正 · 通过 1/2')
        spell_round(4, independent=True)
        expect(book).to_contain_text('会写 · 已掌握')
        expect(page.locator('.stats .stat-value')).to_have_text(['0', '4', '0', '4', '0%'])
        answer_choices('english', 4, exam=True)
        expect(book).to_contain_text('会读 · 已订正 · 通过 1/2')
        answer_choices('english', 4, exam=True)
        expect(book).to_contain_text('会读 · 已掌握')
        expect(page.locator('.stats .stat-value')).to_have_text(['0', '0', '4', '4', '100%'])

        def import_backup(target):
            target.goto(url + '#backup')
            target.get_by_label('选择语英错题备份').set_input_files(backup)
            target.get_by_role('button', name='读取语英错题').click()
            expect(target.locator('#toast')).to_contain_text('已合并 9 条语英错题')

        import_backup(page)
        page.goto(url + '#english')
        expect(book).to_contain_text('会写 · 已掌握')
        expect(page.locator('.lang-log li')).to_have_count(4)
        answer_choices('english', 4)
        expect(page.locator('.stats .stat-value')).to_have_text(['0', '0', '4', '4', '100%'])
        tabs = page.get_by_role('group', name='按状态筛选')
        tabs.locator('[data-key="mastered"]').click()
        expect(page.locator('.lang-log li')).to_have_count(4)
        tabs.locator('[data-key="pending"]').click()
        expect(page.locator('.lang-log li')).to_have_count(0)
        assert not errors, errors

    with browser.new_context() as second:
        copy = second.new_page()
        import_backup(copy)
        import_backup(copy)
        copy.goto(url + '#chinese')
        expect(copy.locator('.lang-log li')).to_have_count(5)
        expect(copy.locator('.lang-log li').filter(has_text='长').locator('.hanzi-readings')).to_have_text('zhǎngcháng')
        copy.goto(url + '#cat')
        expect(copy.locator('.pet-growth .pet-number')).to_have_text('0 经验')


def check_hanzi(browser, url):
    with browser.new_context(viewport={'width': 820, 'height': 1180}, is_mobile=True, has_touch=True) as context:
        context.add_init_script(TTS)
        page = context.new_page()
        requests = []
        page.on('request', lambda request: requests.append(request.url))
        page.goto(url + '#chinese')
        page.get_by_role('button', name='错题录入').click()
        page.get_by_label('正确的字').fill('部')
        expect(page.locator('[data-hanzi-lookup] > span')).to_have_text(['bù', 'pǒu'])
        page.get_by_label('朗读词组').fill('部分的部')
        page.get_by_role('button', name='保存错题').click()
        expect(page.locator('.lang-log .hanzi-reading')).to_have_text(['bù', 'pǒu'])
        assert not any('strokes-' in request for request in requests), '不在总览下载笔画'
        page.clock.install()
        page.get_by_role('button', name='看字卡 部').click()
        expect(page.get_by_role('img', name='部的米字格')).to_be_visible()
        expect(page.locator('.hanzi-stroke')).to_have_count(10)
        expect(page.locator('.hanzi-meta')).to_contain_text('阝（右耳旁）')
        expect(page.locator('.hanzi-meta')).to_contain_text('10 画')
        controls = page.get_by_role('group', name='笔顺控制')
        current = page.locator('.hanzi-stroke.is-current')
        expect(controls.get_by_role('button')).to_have_text(['暂停', '上一笔', '下一笔'])
        expect(page.locator('[data-stroke-progress]')).to_have_count(0)
        expect(page.get_by_role('button', name='暂停')).to_be_visible()
        page.get_by_role('button', name='暂停').click()
        while controls.get_by_role('button', name='上一笔').is_enabled():
            controls.get_by_role('button', name='上一笔').click()
        expect(current).to_have_count(0)
        controls.get_by_role('button', name='下一笔').click()
        expect(current).to_have_attribute('data-hanzi-stroke', '1')
        page.clock.run_for(1300)
        expect(current).to_have_attribute('data-hanzi-stroke', '1')
        controls.get_by_role('button', name='播放', exact=True).click()
        page.clock.run_for(5450)
        expect(current).to_have_attribute('data-hanzi-stroke', '10')
        page.clock.run_for(1100)
        expect(current).to_have_attribute('data-hanzi-stroke', '1')
        controls.get_by_role('button', name='下一笔').click()
        expect(controls.get_by_role('button', name='播放', exact=True)).to_be_visible()
        expect(current).to_have_attribute('data-hanzi-stroke', '2')
        assert not any('/audio/' in request for request in requests), '开字卡只自动播放笔顺，不自动播放声音'
        corrected = page.get_by_role('button', name='已订正')
        expect(corrected).to_have_css('color', 'rgb(255, 255, 255)')
        expect(corrected).to_have_css('background-color', 'rgb(45, 86, 61)')
        expect(corrected).to_have_css('border-top-color', 'rgb(33, 71, 47)')
        expect(corrected).to_have_css('border-top-width', '1px')
        expect(controls.get_by_role('button', name='上一笔')).to_have_css('font-size', '12px')
        rows = page.locator('.hanzi-reading-row')
        expect(rows).to_have_count(2)
        expect(rows.nth(0)).to_contain_text('整体中的一部分')
        expect(rows.nth(0)).to_contain_text('全部')
        expect(rows.nth(1)).to_contain_text('小土丘')
        expect(rows.nth(1)).to_contain_text('不常用')
        common = rows.nth(0).get_by_role('button', name='播放例词 部分')
        ancient = rows.nth(1).get_by_role('button', name='播放例词 部娄')
        expect(common.locator('.hanzi-example-pinyin')).to_have_text('bù fen')
        assert common.locator('.hanzi-example-pinyin').bounding_box()['y'] < common.locator('.hanzi-example-word').bounding_box()['y']
        expect(ancient.locator('.hanzi-example-pinyin')).to_have_text('pǒu lóu')
        status = page.locator('#lang-audio-status')
        page.locator('[data-hanzi-audio]').evaluate('''audio => {
          window.hanziEnds = [];
          audio.addEventListener('ended', () => window.hanziEnds.push(audio.currentSrc));
        }''')
        common.tap()
        assert page.evaluate('window.ttsCalls.at(-1).text') == '部分'
        expect(status).to_be_empty()
        with page.expect_response(f'{url}hanzi/audio/lou2.mp3') as second_clip:
            ancient.tap()
        assert second_clip.value.ok
        page.wait_for_function("() => window.hanziEnds.at(-1)?.endsWith('/lou2.mp3')")
        expect(status).to_be_empty()
        for pinyin, filename in (('bù', 'bu4'), ('pǒu', 'pou3')):
            with page.expect_response(f'{url}hanzi/audio/{filename}.mp3') as response:
                page.get_by_role('button', name=f'播放 {pinyin}', exact=True).click()
            assert response.value.ok and response.value.headers['content-type'].startswith('audio/')
            expect(page.locator('[data-hanzi-audio]')).to_have_attribute('src', f'hanzi/audio/{filename}.mp3')
            page.wait_for_function('filename => window.hanziEnds.at(-1)?.endsWith(`/${filename}.mp3`)', arg=filename)
            expect(status).to_be_empty()
        page.get_by_role('button', name='试听词组').click()
        assert page.evaluate('window.ttsCalls.at(-1).text') == '部分的部'
        for width, height in ((1366, 1024), (820, 1180), (320, 720), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height})
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.get_by_role('button', name='回错题本').click()
        page.get_by_role('button', name='错题录入').click()
        page.get_by_label('正确的字').fill('魑')
        page.get_by_role('button', name='保存错题').click()
        page.emulate_media(reduced_motion='reduce')
        page.get_by_role('button', name='看字卡 魑').click()
        expect(page.locator('.hanzi-stroke')).to_have_count(19)
        expect(page.locator('.hanzi-meta')).to_contain_text('19 画')
        expect(page.locator('.hanzi-reading-row')).to_contain_text('魑魅魍魉')
        expect(page.get_by_role('group', name='笔顺控制').get_by_role('button', name='播放', exact=True)).to_be_visible()
        expect(page.get_by_role('button', name='播放 chī')).to_be_visible()
        page.get_by_role('button', name='回错题本').click()
        page.get_by_role('button', name='错题录入').click()
        page.get_by_label('正确的字').fill('龘')
        page.get_by_role('button', name='保存错题').click()
        page.get_by_role('button', name='看字卡 龘').click()
        expect(page.locator('.hanzi-reading')).to_contain_text('dá')
        expect(page.locator('.hanzi-reading-row')).to_contain_text('暂未收录这个读音的中文用法。')
        expect(page.locator('.hanzi-reading-row [lang="en"]')).to_have_count(0)
        expect(page.locator('[data-stroke-fallback]')).to_contain_text('暂未收录笔顺')
        assert all(request.startswith(url) for request in requests), requests


def check_english_card(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True) as context:
        context.add_init_script(TTS)
        context.route('**/english-audio/*/*.mp3', lambda route: route.abort())
        context.route(f'{DICTIONARY}*', lambda route: route.fulfill(status=404))
        page = context.new_page()
        requests, errors = [], []
        page.on('request', lambda request: requests.append(request.url))
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url + '#english')

        def add(word):
            page.get_by_role('button', name='错题录入').click()
            page.get_by_role('textbox', name='正确的单词').fill(word)
            if word == 'book':
                assert not any('/english-dict/' in request and request.endswith('.generated.js') for request in requests), '不在空清单或录入页预加载词典'
            page.get_by_role('button', name='保存错题').click()

        add('book')
        expect(page.locator('.english-record-title')).to_have_text('book - 书')
        page.get_by_role('button', name='看词卡 book').click()
        expect(page.locator('#english-card-title')).to_be_focused()
        expect(page.locator('#english-card-title')).to_have_text('book - 书')
        uk = page.get_by_role('button', name='播放 book 的英式读音 /bʊk/')
        us = page.get_by_role('button', name='播放 book 的美式读音 /bʊk/')
        expect(uk).to_be_visible()
        expect(us).to_be_visible()
        expect(page.locator('.english-senses li')).to_have_count(2)
        expect(page.locator('.english-senses')).to_contain_text('名词')
        expect(page.locator('.english-senses')).to_contain_text('预订')
        assert not page.evaluate('window.ttsCalls.length'), '打开词卡不能自动放音'
        for button, locale, voice in [(uk, 'en-GB', 'Daniel'), (us, 'en-US', 'Samantha')]:
            button.click()
            page.wait_for_function('locale => window.ttsCalls.at(-1)?.lang === locale', arg=locale)
            expect(page.locator('#lang-audio-status')).to_be_empty()
            assert page.evaluate('window.ttsCalls.at(-1)') == {'text': 'book', 'lang': locale, 'local': True}
            assert page.evaluate('window.ttsVoices.at(-1)') == voice
        page.evaluate('window.ttsNoBritish = true')
        uk.click()
        expect(page.locator('#lang-audio-status')).to_contain_text('暂无英式英语朗读声音')
        assert page.evaluate('window.ttsCalls.length') == 2, '英式声音缺失时不能改用美式或云端声音'
        page.evaluate('window.ttsNoBritish = false')
        page.evaluate('window.ttsFail = true')
        us.click()
        expect(page.locator('#lang-audio-status')).to_contain_text('没有播出声音')
        page.evaluate('window.ttsFail = false')
        page.get_by_role('button', name='回错题本').click()

        # Missing entry and failed asset both keep the learner's recorded word and audio control.
        add('bookcases')  # valid spelling, outside the smaller dictionary and example-audio inventories
        with page.expect_response(lambda response: response.url == DICTIONARY + 'bookcases'):
            page.get_by_role('button', name='看词卡 bookcases').click()
        expect(page.locator('[data-english-dict-status]')).to_contain_text('暂未收录')
        expect(page.locator('.english-dict-note')).to_be_hidden()
        page.get_by_role('button', name='听美式发音').click()
        assert page.evaluate('window.ttsCalls.at(-1).text') == 'bookcases'
        expect(page.locator('#lang-audio-status')).to_be_empty()
        page.get_by_role('button', name='回错题本').click()

        page.route('**/english-dict/16.generated.js', lambda route: route.abort())
        add('cat')
        page.get_by_role('button', name='看词卡 cat').click()
        expect(page.locator('[data-english-dict-status]')).to_contain_text('词典没能加载')
        expect(page.get_by_role('button', name='听英式发音')).to_be_visible()
        page.get_by_role('button', name='回错题本').click()
        page.unroute('**/english-dict/16.generated.js')
        page.get_by_role('button', name='看词卡 cat').click()
        expect(page.get_by_role('button', name='播放 cat 的英式读音 /kæt/')).to_be_visible()

        page.get_by_role('button', name='回错题本').click()
        add('water')
        page.get_by_role('button', name='看词卡 water').click()
        expect(page.get_by_role('button', name='播放 water 的英式读音 /ˈwɔːtə/')).to_be_visible()
        expect(page.get_by_role('button', name='播放 water 的美式读音 /ˈwɔtɝ/')).to_be_visible()
        assert not errors, errors
        assert [request for request in requests if not request.startswith(url)] == [DICTIONARY + 'bookcases'], requests


def check_spelling_and_removal(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True) as context:
        context.route(f'{DICTIONARY}*', lambda route: route.fulfill(status=404))
        page = context.new_page()
        errors, requests = [], []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.on('request', lambda request: requests.append(request.url))
        page.goto(url + '#english')
        expect(page.get_by_role('heading', name='英语错题本')).to_be_visible()
        assert not any(request.endswith('/english-spelling/words.generated.js') for request in requests)
        page.get_by_role('button', name='错题录入').click()
        word = page.get_by_role('textbox', name='正确的单词')
        save = page.get_by_role('button', name='保存错题')
        suggestion = page.get_by_role('group', name='拼写建议').get_by_role('button', name='apple', exact=True)
        word.fill('aplpe')
        expect(word).to_have_attribute('aria-invalid', 'true')
        expect(save).to_be_disabled()
        expect(word).to_have_value('aplpe')
        expect(suggestion).to_be_visible()
        # The submit handler also checks the spelling if a form is submitted without a button click.
        page.locator('#lang-add').evaluate('form => form.requestSubmit()')
        expect(save).to_be_disabled()
        suggestion.click()
        expect(word).to_have_value('apple')
        expect(save).to_be_enabled()
        save.click()
        expect(page.get_by_role('button', name='看词卡 apple')).to_be_visible()
        expect(page.get_by_role('button', name='看词卡 aplpe')).to_have_count(0)

        for valid in ('colour', 'color', 'bookcases'):
            page.get_by_role('button', name='错题录入').click()
            word.fill(valid)
            expect(save).to_be_enabled()
            save.click()
            expect(page.get_by_role('button', name=f'看词卡 {valid}', exact=True)).to_be_visible()

        remove = page.get_by_role('button', name='删除错题 apple', exact=True)
        remove.click()
        dialog = page.get_by_role('dialog', name='删除错题？')
        expect(dialog).to_contain_text('apple')
        expect(dialog.get_by_role('button', name='取消')).to_be_focused()
        dialog.get_by_role('button', name='取消').click()
        expect(remove).to_be_focused()
        expect(page.get_by_role('button', name='看词卡 apple')).to_be_visible()
        remove.click()
        dialog.get_by_role('button', name='确认删除').click()
        expect(page.get_by_role('button', name='看词卡 apple')).to_have_count(0)
        expect(page.locator('.lang-log li')).to_have_count(3)
        page.reload()
        expect(page.locator('.lang-log li')).to_have_count(3)
        expect(page.get_by_role('button', name='看词卡 apple')).to_have_count(0)

        page.get_by_role('button', name='看词卡 bookcases').click()
        page.get_by_role('button', name='删除错题 bookcases', exact=True).click()
        dialog.get_by_role('button', name='确认删除').click()
        expect(page.locator('#lang-log-title')).to_be_focused()
        expect(page.locator('.english-card')).to_have_count(0)
        expect(page.get_by_role('button', name='看词卡 bookcases')).to_have_count(0)
        expect(page.get_by_role('button', name='看词卡 color', exact=True)).to_be_visible()
        page.reload()
        expect(page.locator('.lang-log li')).to_have_count(2)

        page.goto(url + '#chinese')
        page.get_by_role('button', name='错题录入').click()
        page.locator('[name=word]').fill('河')
        save.click()
        page.get_by_role('button', name='看字卡 河').click()
        page.get_by_role('button', name='删除错题 河', exact=True).click()
        dialog.get_by_role('button', name='确认删除').click()
        expect(page.get_by_role('button', name='看字卡 河')).to_have_count(0)
        assert not errors, errors
        assert all(request.startswith(url) or request == DICTIONARY + 'bookcases' for request in requests), requests


def check_english_demo_audio(browser, url):
    with browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True) as context:
        context.add_init_script(TTS + """
          window.mediaEnds = [];
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function() {
            let snapshot;
            this.addEventListener('playing', () => {
              snapshot = [this.currentSrc, this.playbackRate, this.preservesPitch, document.querySelector('#lang-audio-status')?.textContent];
            }, {once: true});
            this.addEventListener('ended', () => window.mediaEnds.push(snapshot), {once: true});
            return play.call(this);
          };
        """)
        page = context.new_page()
        page.route('**/english-audio/*/*.mp3', lambda route: route.continue_())
        requests = []
        page.on('request', lambda request: requests.append(request.url))
        page.goto(url + '#english')
        for word in ('water', 'cat'):
            page.get_by_role('button', name='错题录入').click()
            page.locator('[name=word]').fill(word)
            page.get_by_role('button', name='保存错题').click()
        page.get_by_role('button', name='看词卡 water').click()
        assert not any(request.endswith('.mp3') for request in requests), '打开词卡不能预载或自动播放语音'
        status = page.locator('#lang-audio-status')
        for index, (accent, region) in enumerate([('英式', 'uk'), ('美式', 'us')]):
            with page.expect_response(f'{url}english-audio/{region}/water.mp3') as result:
                page.get_by_role('button', name=f'播放 water 的{accent}读音', exact=False).click()
            assert result.value.ok
            page.wait_for_function('count => window.mediaEnds.length === count', arg=index * 2 + 1)
            assert page.evaluate('window.mediaEnds.at(-1)') == [f'{url}english-audio/{region}/water.mp3', 1, True, '']
            expect(status).to_be_empty()
            page.get_by_role('button', name=f'{accent}慢速播放（0.8 倍）').click()
            page.wait_for_function('count => window.mediaEnds.length === count', arg=index * 2 + 2)
            assert page.evaluate('window.mediaEnds.at(-1)') == [f'{url}english-audio/{region}/water.mp3', .8, True, '']
            expect(status).to_be_empty()
        page.get_by_role('button', name='回错题本').click()
        page.get_by_role('button', name='开始练读').click()
        choice = page.locator('[data-lang-action="pick"]')
        choice.first.click()
        submit = page.get_by_role('button', name='提交答案')
        expect(submit).to_be_disabled()
        with page.expect_response(lambda response: response.url.startswith(f'{url}english-audio/us/') and response.url.endswith('.mp3')) as result:
            page.get_by_role('button', name='播放声音').click()
        assert result.value.ok
        expect(status).to_contain_text('示范音播放完啦')
        expect(submit).to_be_enabled()
        assert not page.evaluate('window.ttsCalls.length'), '有可用示范音时不应改用系统朗读'
        assert all(request.startswith(url) for request in requests), requests


def check_english_dictionary_details(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True) as context:
        context.add_init_script(TTS)
        # Never hit the public service from regression tests. Individual scenarios override this route.
        context.route(f'{DICTIONARY}*', lambda route: route.fulfill(status=404))
        page = context.new_page()
        requests = []
        page.on('request', lambda request: requests.append(request) if not request.url.startswith(url) else None)
        page.goto(url + '#english')

        def add(word):
            page.get_by_role('button', name='错题录入').click()
            page.locator('[name=word]').fill(word)
            page.get_by_role('button', name='保存错题').click()

        def open_word(word):
            page.get_by_role('button', name=f'看词卡 {word}', exact=True).click()

        def reply(word, definition, examples):
            return {'word': word, 'entries': [{'language': {'code': 'en'}, 'partOfSpeech': 'noun',
                    'senses': [{'definition': definition, 'examples': examples}]}]}

        back = page.get_by_role('button', name='回错题本')
        status = page.locator('[data-english-online-status]')
        source = page.locator('[data-english-online-source]')
        note = page.locator('.english-dict-note')
        retry = page.get_by_role('button', name='重试在线查词')

        add('paint')
        expect(page.locator('.english-record-title')).to_have_text('paint - 油漆')
        open_word('paint')
        expect(page.locator('#english-card-title')).to_have_text('paint - 油漆')
        expect(page.locator('.english-pos').first).to_contain_text('n.名词')
        expect(page.locator('.english-pos').nth(1)).to_contain_text('v.动词')
        expect(page.locator('[data-english-examples]')).to_contain_text('我们把门刷成蓝色。')
        page.get_by_role('button', name='播放 blue paint', exact=True).click()
        assert page.evaluate('window.ttsCalls.at(-1).text') == 'blue paint'
        expect(page.locator('#lang-audio-status')).to_be_empty()
        expect(page.locator('[data-english-forms]')).to_contain_text('过去式painted')
        expect(page.locator('[data-english-forms]')).to_contain_text('过去分词painted')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        expect(note).to_be_hidden()
        back.click()

        add('bookcases')
        row = page.locator('.english-record-title').filter(has_text='bookcases')
        expect(row).to_have_text('bookcases', use_inner_text=True)
        assert not requests, '录入、清单和本地用法齐全的词卡都不联网'
        endpoint = DICTIONARY + 'bookcases'
        page.route(endpoint, lambda route: route.abort())
        open_word('bookcases')
        expect(status).to_have_text('暂时无法在线补充')
        expect(retry).to_be_enabled()
        expect(source).to_be_hidden()
        expect(page.locator('[data-english-examples]')).to_have_text('暂无例句')
        page.unroute(endpoint)
        page.route(endpoint, lambda route: route.fulfill(json=reply('bookcases', 'More than one bookcase.',
                   ['There are two bookcases here.', 'wooden bookcases', 'Meronyms: shelf, door'])))
        retry.click()
        expect(page.locator('[data-english-meanings]')).to_contain_text('More than one bookcase.')
        expect(page.locator('[data-english-examples]')).to_contain_text('There are two bookcases here.')
        expect(page.locator('[data-english-phrases]')).to_have_text('wooden bookcases')
        expect(source).to_have_attribute('href', 'https://en.wiktionary.org/wiki/bookcases')
        expect(source).to_be_visible()
        expect(note.get_by_role('link', name='CC BY-SA 4.0')).to_be_visible()
        expect(note).to_have_css('font-size', '12px')
        expect(note).to_have_css('line-height', '18px')
        expect(status).to_be_empty()
        expect(retry).to_be_hidden()
        back.click()
        expect(row).to_have_text('bookcases', use_inner_text=True)  # No online-only English gloss in the list.
        open_word('bookcases')
        expect(source).to_be_visible()
        back.click()
        assert [request.url for request in requests] == [endpoint, endpoint], '同一词条补充成功后复用结果'
        assert all(request.method == 'GET' and request.post_data is None and not request.headers.get('referer') for request in requests)

        # A single missing field is enough to trigger lookup; keep the translated local example.
        page.evaluate('() => { window.NOTEBOOK_ENGLISH_CLASSROOM.paint[1] = []; }')
        waiting = []
        page.route(DICTIONARY + 'paint', lambda route: waiting.append(route))
        with page.expect_request(lambda request: request.url == DICTIONARY + 'paint'):
            open_word('paint')
        expect(status).to_have_text('正在补充用法…')
        expect(page.locator('[data-english-examples]')).to_contain_text('我们把门刷成蓝色。')
        waiting[0].fulfill(json=reply('paint', 'Online definition.', ['Do not replace the local example.', 'acrylic paint']))
        expect(page.locator('[data-english-phrases]')).to_contain_text('acrylic paint')
        expect(page.locator('[data-english-examples]')).not_to_contain_text('Do not replace')
        expect(page.locator('#english-card-title')).to_have_text('paint - 油漆')
        expect(source).to_be_visible()
        back.click()

        # A response for a card that has been closed must not update the next card.
        add('triangle')
        page.route(DICTIONARY + 'triangle', lambda route: waiting.append(route))
        with page.expect_request(lambda request: request.url == DICTIONARY + 'triangle'):
            open_word('triangle')
        back.click()
        open_word('paint')
        waiting[1].fulfill(json=reply('triangle', 'A shape with three sides.', ['This triangle is blue.']))
        expect(source).to_have_attribute('href', 'https://en.wiktionary.org/wiki/paint')
        expect(page.locator('[data-english-examples]')).not_to_contain_text('This triangle is blue.')
        assert [request.url for request in requests] == [endpoint, endpoint, DICTIONARY + 'paint', DICTIONARY + 'triangle']


def check_manual_corrections(browser, url):
    with browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True) as context:
        context.add_init_script(TTS)
        context.route('**/english-audio/*/*.mp3', lambda route: route.abort())
        page = context.new_page()
        for subject, title, words in (
            ('english', '单词录入', ['cat', 'book', 'water', 'paint']),
            ('chinese', '生字录入', ['长', '河', '花', '鸟']),
        ):
            page.goto(f'{url}#{subject}')
            for word, checked in zip(words, [(), ('会读',), ('会写',), ('会读', '会写')]):
                page.get_by_role('button', name='错题录入').click()
                expect(page.get_by_role('heading', name=title, exact=True)).to_be_visible()
                page.locator('#lang-entry-word').fill(word)
                group = page.get_by_role('group', name='已经订正', exact=True)
                expect(group.get_by_role('checkbox')).to_have_count(2)
                for name in ('会读', '会写'):
                    tag = group.get_by_role('checkbox', name=name, exact=True)
                    expect(tag).not_to_be_checked()
                    if name in checked:
                        tag.check()
                page.get_by_role('button', name='保存错题').click()
                row = page.locator('.lang-record').filter(has=page.locator('.lang-word', has_text=word))
                expect(row.locator('.status')).to_have_text([
                    f'{name} · {"已订正" if name in checked else "待复习"}' for name in ('会读', '会写')
                ])
            page.reload()
            expect(page.locator('.stats .stat-value')).to_have_text(['3', '1', '0', '4', '0%'])
            word, card = ('河', '字卡') if subject == 'chinese' else ('book', '词卡')
            page.get_by_role('button', name=f'看{card} {word}', exact=True).click()
            page.get_by_role('button', name='已订正', exact=True).click()
            expect(page.get_by_role('button', name='已订正', exact=True)).to_have_count(0)
            page.get_by_role('button', name='返回错题清单').click()
            expect(page.locator('.stats .stat-value')).to_have_text(['2', '2', '0', '4', '0%'])
            page.reload()
            row = page.locator('.lang-record').filter(has=page.locator('.lang-word', has_text=word))
            expect(row.locator('.status')).to_have_text(['会读 · 已订正', '会写 · 已订正'])
            page.goto(f'{url}#cat')
            expect(page.locator('.pet-balance')).to_have_text('0 分')


def check_dictation(browser, url):
    with browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True) as context:
        context.add_init_script(TTS)
        context.route('**/english-audio/*/*.mp3', lambda route: route.abort())
        page = context.new_page()
        external = []
        page.on('request', lambda request: external.append(request.url) if not request.url.startswith(url) else None)
        page.goto(url + '#english')
        start = page.get_by_role('button', name='开始默写', exact=True)
        hints = page.get_by_role('button', name='提示字母练习', exact=True)
        full = page.get_by_role('button', name='完整键盘挑战', exact=True)
        back = page.get_by_role('button', name='回错题本', exact=True)
        start.click()
        expect(hints).to_be_disabled()
        expect(full).to_be_disabled()
        back.click()

        for word in ('cat', 'dog', 'bookcases', 'book', 'water', 'apple'):
            page.get_by_role('button', name='错题录入').click()
            page.locator('#lang-entry-word').fill(word)
            page.get_by_role('button', name='保存错题').click()

        words_by_meaning = {'猫': 'cat', '狗': 'dog', '书': 'book', '水': 'water', '苹果': 'apple'}
        sound = page.get_by_role('button', name='播放声音', exact=True)
        submit = page.get_by_role('button', name='提交答案', exact=True)
        heading = page.locator('#lang-title')
        letters = page.locator('[data-letter]')
        answer = page.get_by_role('textbox', name='你的答案', exact=True)
        feedback = page.locator('#lang-feedback')

        def saved():
            return page.evaluate('() => Object.fromEntries(JSON.parse(localStorage.getItem("little-math-notebook.school.v2.language")).rows.map(row => [row.word, row.skills]))')

        def cue():
            expect(submit).to_be_disabled()
            expect(page.locator('.lang-reveal')).to_have_count(0)
            if page.locator('.lang-meaning-strip').count():
                expect(heading).to_have_text('看中文，默写单词')
                expect(sound).to_have_count(0)
                return words_by_meaning[page.locator('.lang-meaning-strip strong').inner_text()], 'meaning'
            expect(heading).to_have_text('听读音，默写单词')
            sound.click()
            expect(page.locator('#lang-audio-status')).to_contain_text('播放完啦')
            return page.evaluate('window.ttsCalls.at(-1).text'), 'audio'

        def type_word(word):
            if answer.count():
                answer.press_sequentially(word)
                expect(submit).to_be_enabled()
                answer.press('Enter')
            else:
                for letter in word:
                    page.locator(f'[data-letter="{letter}"]').click()
                expect(submit).to_be_enabled()
                submit.click()

        # Choose Chinese for every question with an available gloss. “bookcases” falls back to audio.
        page.evaluate('() => { Math.random = () => 0; }')
        start.click()
        hints.click()
        expect(heading).to_contain_text('默写单词')
        practiced = set()
        seen_cues = set()
        for _ in range(5):
            word, kind = cue()
            expect(letters).to_have_count(len(set(word)) + 2)
            type_word(word)
            expect(feedback).to_contain_text('答对啦！')
            page.get_by_role('button', name='下一题', exact=True).click()
            practiced.add(word)
            seen_cues.add(kind)
        assert len(practiced) == 5 and seen_cues == {'meaning', 'audio'}
        assert all(saved()[word]['spell']['status'] == 'corrected' and 'passes' not in saved()[word]['spell'] for word in practiced)
        expect(page.get_by_role('heading', name='这一轮练完啦！')).to_be_visible()

        page.evaluate('() => { Math.random = () => .99; }')
        page.get_by_role('button', name='用完整键盘挑战', exact=True).click()
        expect(answer).to_be_editable()
        expect(answer).to_have_attribute('spellcheck', 'false')
        expect(answer).to_have_attribute('autocorrect', 'off')
        answer.fill('x')
        expect(submit).to_be_disabled()  # Audio questions still require listening, even when input starts first.
        answer.clear()
        challenged = set()
        missed = None
        for index in range(5):
            word, kind = cue()
            assert kind == 'audio'
            expect(letters).to_have_count(0)
            expect(page.locator('#lang-spelled')).to_have_count(0)
            expect(answer).to_have_value('')
            if index == 0:
                type_word('z')
                expect(feedback).to_contain_text('还不对')
                expect(answer).to_have_value('z')
                expect(answer).to_be_focused()
                page.get_by_role('button', name='看答案', exact=True).click()
                expect(answer).to_have_value('')
                expect(page.locator('.lang-reveal strong')).to_have_text(word)
                missed = word
            type_word(word.upper() if index == 1 else word)
            expect(feedback).to_contain_text('答对啦！')
            expect(answer).to_have_attribute('readonly', '')
            page.get_by_role('button', name='下一题', exact=True).click()
            challenged.add(word)
        assert challenged == practiced
        expect(page.locator('.lang-finished p').first).to_contain_text('独立答对 4 / 5 题')
        assert saved()[missed]['spell']['status'] == 'corrected' and 'passes' not in saved()[missed]['spell']
        for word in challenged - {missed}:
            assert saved()[word]['spell']['status'] == 'corrected' and saved()[word]['spell']['passes'] == 1
        page.get_by_role('button', name='再挑战这一组', exact=True).click()
        for _ in range(5):
            word, _ = cue()
            assert word in practiced
            type_word(word)
            page.get_by_role('button', name='下一题', exact=True).click()
        assert saved()[missed]['spell']['passes'] == 1
        for word in challenged - {missed}:
            assert saved()[word]['spell'] == {'status': 'mastered', 'passes': 2}
        back.click()

        # Direct full-keyboard challenge works on a fresh pending word, including a Chinese cue.
        page.evaluate('() => { Math.random = () => .49; }')
        start.click()
        full.click()
        expect(heading).to_have_text('看中文，默写单词')
        pending = (set(words_by_meaning.values()) - practiced).pop()
        for _ in range(5):
            word, _ = cue()
            expect(letters).to_have_count(0)
            expect(answer).to_be_editable()
            if word == pending:
                assert saved()[word]['spell']['status'] == 'pending'
                type_word(word)
                assert saved()[word]['spell']['status'] == 'corrected' and 'passes' not in saved()[word]['spell']
                assert saved()[word]['select']['status'] == 'pending'
                break
            page.get_by_role('button', name='跳过', exact=True).click()
        else:
            raise AssertionError('随机直接挑战应包含这次的待复习单词')
        assert not external, external


def check_chinese_usage(browser, url):
    with browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True) as context:
        context.add_init_script(TTS)
        page = context.new_page()
        requests = []
        page.on('request', lambda request: requests.append(request.url))
        page.goto(f'{url}#chinese')
        back = page.get_by_role('button', name='返回错题清单', exact=True)
        for word in ('变', '梯', '龘'):
            page.get_by_role('button', name='错题录入').click()
            page.get_by_role('textbox', name='正确的字').fill(word)
            page.get_by_role('button', name='保存错题').click()
            before = len(requests)
            page.get_by_role('button', name=f'看字卡 {word}', exact=True).click()
            usage = page.locator('[data-hanzi-readings]')
            if word == '变':
                expect(usage.locator('.hanzi-definition')).to_have_text('变得和原来不一样。')
                expect(usage.get_by_role('button', name='播放 biàn', exact=True)).to_be_visible()
                example = usage.get_by_role('button', name='播放例词 变成', exact=True)
                expect(example.locator('.hanzi-example-pinyin')).to_have_text('biàn chéng')
                example.tap()
                assert page.evaluate('window.ttsCalls.at(-1).text') == '变成'
                expect(usage.locator('.hanzi-example-sentences li')).to_have_text(['秋天到了，树叶变黄了。', '小蝌蚪慢慢变成了青蛙。'])
            elif word == '梯':
                expect(usage.get_by_role('button', name='播放例词 滑梯', exact=True)).to_be_visible()
            else:
                expect(usage).to_contain_text('暂未收录这个读音的中文用法。')
            expect(usage.locator('[lang="en"]')).to_have_count(0)
            assert all(request.startswith(url) for request in requests[before:]), requests[before:]
            back.click()


def check_language_assessment(browser, url):
    with browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True) as context:
        context.add_init_script(TTS)
        context.route('**/english-audio/*/*.mp3', lambda route: route.abort())
        page = context.new_page()
        page.goto(url + '#chinese')
        page.get_by_role('button', name='错题录入').click()
        page.get_by_role('textbox', name='正确的字').fill('河')
        for mode in ('会读', '会写'):
            page.get_by_role('checkbox', name=mode).check()
        page.get_by_role('button', name='保存错题').click()

        def answer(correct=True):
            page.get_by_role('button', name='播放声音').click()
            expect(page.locator('#lang-audio-status')).to_contain_text('播放完啦')
            choice = page.locator('[data-lang-action="pick"]')
            expect(choice).to_have_count(3)
            (choice.filter(has_text='河') if correct else choice.filter(has_not_text='河').first).click()
            page.get_by_role('button', name='提交答案').click()

        start = page.get_by_role('button', name='听音自检', exact=True)
        next_question = page.get_by_role('button', name='下一题', exact=True)
        next_round = page.get_by_role('button', name='开始下一轮自检', exact=True)
        feedback = page.locator('#lang-feedback')
        start.click()
        answer()
        expect(feedback).to_contain_text('1 / 2 次')
        next_question.click()
        next_round.click()
        answer(False)
        expect(feedback).to_contain_text('连续次数已清零')
        page.get_by_role('button', name='看答案').click()
        answer()
        expect(feedback).to_contain_text('只算订正')
        next_question.click()
        next_round.click()
        answer()
        expect(feedback).to_contain_text('1 / 2 次')
        page.reload()
        expect(page.locator('.lang-log .status.corrected')).to_have_count(2)
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.get_by_role('button', name='看字卡 河', exact=True).click()
        start.click()
        answer()
        expect(feedback).to_contain_text('连续通过 2 次，已掌握')
        next_question.click()
        page.get_by_role('button', name='回错题本').click()
        expect(page.locator('.stats .stat-value')).to_have_text(['0', '0', '1', '1', '100%'])

        page.goto(url + '#english')
        page.get_by_role('button', name='错题录入').click()
        page.locator('#lang-entry-word').fill('cat')
        page.get_by_role('checkbox', name='会写').check()
        page.get_by_role('button', name='保存错题').click()
        expect(page.get_by_role('button', name='练读自检', exact=True)).to_be_disabled()
        page.evaluate('() => { Math.random = () => .9; }')
        page.get_by_role('button', name='默写自检', exact=True).click()
        for count in (1, 2):
            page.get_by_role('button', name='播放声音').click()
            expect(page.locator('#lang-audio-status')).to_contain_text('播放完啦')
            expect(page.locator('[data-letter]')).to_have_count(0)
            answer = page.get_by_role('textbox', name='你的答案', exact=True)
            answer.press_sequentially('cat')
            answer.press('Enter')
            expect(feedback).to_contain_text('1 / 2 次' if count == 1 else '连续通过 2 次，已掌握')
            next_question.click()
            if count == 1:
                next_round.click()
        page.get_by_role('button', name='回错题本').click()
        expect(page.locator('.lang-log .status')).to_have_text(['会读 · 待复习', '会写 · 已掌握'])
        expect(page.locator('.stats .stat-value')).to_have_text(['1', '0', '0', '1', '0%'])


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true')
    args = parser.parse_args()
    with serve() as url, TemporaryDirectory() as folder, sync_playwright() as playwright:
        with playwright.chromium.launch(channel='chrome') as browser:
            check(browser, url, Path(folder))
            check_hanzi(browser, url)
            check_english_card(browser, url)
            check_english_demo_audio(browser, url)
            check_english_dictionary_details(browser, url)
            check_spelling_and_removal(browser, url)
            check_manual_corrections(browser, url)
            check_dictation(browser, url)
            check_language_assessment(browser, url)
            check_chinese_usage(browser, url)
        print('Chrome：三科导航、语文字卡、英语词卡、语言练习、本地备份与小猫流程通过。')
        if args.webkit:
            with playwright.webkit.launch() as browser:
                check(browser, url, Path(folder))
                check_hanzi(browser, url)
                check_english_card(browser, url)
                check_english_demo_audio(browser, url)
                check_english_dictionary_details(browser, url)
                check_spelling_and_removal(browser, url)
                check_manual_corrections(browser, url)
                check_dictation(browser, url)
                check_language_assessment(browser, url)
                check_chinese_usage(browser, url)
            print('WebKit：三科导航、语文字卡、英语词卡、语言练习、本地备份与小猫流程通过。')
