"""Create the same-origin character-card data from the sources in site/hanzi/SOURCES.txt."""

import argparse
from collections import defaultdict
from datetime import date
import hashlib
import json
from pathlib import Path
import re
from shutil import copyfile
import unicodedata as ud
from zipfile import ZipFile


def pack(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def pinyin_table(source):
    return {chr(int(code, 16)): list(dict.fromkeys(readings.strip().split(',')))
            for code, readings in re.findall(r'^U\+([0-9A-F]+):\s*([^#\n]+)', source, flags=re.M)}


def radicals(archive, radical_table):
    lookup = {}
    for line in radical_table.splitlines():
        data = line.partition('#')[0].strip()
        if data:
            number, _, code = map(str.strip, data.split(';'))
            lookup[number] = chr(int(code, 16))
    # Familiar forms used as components in the elementary notebook.
    lookup.update({'163': '阝（右耳旁）', '170': '阝（左耳旁）'})
    with ZipFile(archive) as zipfile:
        text = zipfile.read('Unihan_IRGSources.txt').decode('utf-8')
    return {chr(int(code, 16)): lookup.get(family, lookup.get(family.rstrip("'"), ''))
            for code, family in re.findall(r"^U\+([0-9A-F]+)\tkRSUnicode\t(\d+'*)\.", text, flags=re.M)}


def graphics(source):
    for line in source.splitlines():
        if not line.strip():
            continue
        item = json.loads(line)
        word = item['character']
        if not re.fullmatch(r'[〇\u3400-\u4dbf\u4e00-\u9fff\U00020000-\U000323af]', word):
            continue
        strokes, medians = item['strokes'], item['medians']
        assert strokes and len(strokes) == len(medians), word
        assert all(re.fullmatch(r'[MLCQZmlcqz0-9,.\s+-]+', path) for path in strokes), word
        assert all(len(median) >= 2 and all(len(pair) == 2 and all(isinstance(n, int) for n in pair)
                                            for pair in median) for median in medians), word
        yield word, [strokes, medians]


def tone_id(spelling):
    marks = dict(zip('\u0304\u0301\u030c\u0300', '1234'))
    nfd = ud.normalize('NFD', spelling.lower())
    tone = next((marks[c] for c in nfd if c in marks), '5')
    return ud.normalize('NFC', ''.join(c for c in nfd if c not in marks)).replace('ü', 'v') + tone


def with_tone(numbered):
    syllable, tone = numbered[:-1].replace('v', 'ü'), int(numbered[-1])
    if tone == 5:
        return syllable
    i = (syllable.index('a') if 'a' in syllable else syllable.index('e') if 'e' in syllable else syllable.index('ou') if 'ou' in syllable
         else next((j for j in range(len(syllable) - 1, -1, -1) if syllable[j] in 'iouü'), len(syllable) - 1))
    return ud.normalize('NFC', syllable[:i + 1] + '\u0304\u0301\u030c\u0300'[tone - 1] + syllable[i + 1:])


def example_pronunciations(source, wanted):
    # Only match whole words, and require the right reading of the focus character.
    pronunciations = defaultdict(set)
    for line in source.splitlines():
        match = re.match(r'^\S+ (\S+) \[([a-zA-Z1-5: ]+)\]', line)
        if not match or match[1] not in wanted:
            continue
        syllables = tuple(match[2].lower().replace('u:', 'v').split())
        if len(syllables) == len(match[1]) and all(re.fullmatch(r'[a-z]+[1-5]', key) for key in syllables):
            pronunciations[match[1]].add(syllables)
    return pronunciations


def add_examples(curated, pronunciations, overrides, voiced):
    # These can be misread even when passed to a system voice as a whole word.
    fixed_audio = {'部娄', '道行', '高着', '绿林好汉', '博闻强识', '风吹草低见牛羊'}
    used = set()
    for char, rows in curated.items():
        for tone, detail in rows.items():
            for sentence in detail.get('sentences', []):
                assert char in sentence and len(sentence) <= 48 and sentence[-1] in '。！？', (char, sentence)
            examples = []
            for word in detail.get('words', []):
                if word in overrides:
                    readings = {tuple(overrides[word].split())}
                    used.add(word)
                else:
                    readings = pronunciations[word]
                readings = {keys for keys in readings if len(keys) == len(word)
                            and any(letter == char and keys[i] == tone for i, letter in enumerate(word))
                            and all(re.fullmatch(r'[a-z]+[1-5]', key) for key in keys)}
                assert len(readings) == 1, f'请核对例词拼音：{char} {tone} · {word} ({readings})'
                keys, = readings
                example = {'word': word, 'pinyin': ' '.join(map(with_tone, keys))}
                if word in fixed_audio:
                    assert set(keys) <= voiced, f'缺少例词音节：{word} {keys}'
                    example['audio'] = keys
                examples.append(example)
            detail['words'] = examples
    assert set(overrides) == used, f'多出的例词覆盖：{set(overrides) - used}'


def add_usage_words(curated, vocabulary, pronunciations, ids):
    # Supplement only from the child-friendly list. Do not guess pronunciations or use English glosses.
    fallback = defaultdict(dict)
    for word in vocabulary:
        if len(pronunciations[word]) != 1:
            continue
        keys, = pronunciations[word]
        for char, tone in dict.fromkeys(zip(word, keys)):
            if tone not in ids.get(char, ()) or tone in curated.get(char, {}):
                continue
            row = fallback[char].setdefault(tone, {'words': []})
            if len(row['words']) < 4:
                row['words'].append({'word': word, 'pinyin': ' '.join(map(with_tone, keys))})
    return fallback


def write_blocks(out, kind, blocks, global_name, header):
    for block, group in sorted(blocks.items()):
        target = out / f'{kind}-{block}.generated.js'
        target.write_text(f'/* {header} */\nwindow.{global_name} ??= {{}};\nwindow.{global_name}[{pack(block)}] = {{\n'
                          + ',\n'.join(f'{pack(word)}:{pack(value)}' for word, value in group.items())
                          + '\n};\n', encoding='utf-8')
    for target in out.glob(f'{kind}-*.generated.js'):
        if target.name.split('-')[1].split('.')[0] not in blocks:
            target.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sources', type=Path, help='See site/hanzi/SOURCES.txt for the source directory structure')
    parser.add_argument('--date', type=date.fromisoformat, required=True, help='date of generated adaptations (YYYY-MM-DD)')
    args = parser.parse_args()
    src = args.sources
    out = Path(__file__).resolve().parents[1] / 'site' / 'hanzi'
    out.mkdir(exist_ok=True)
    pin = src / 'pinyin' / 'pinyin.txt'
    uni = src / 'Unihan.zip'
    radical_table = src / 'CJKRadicals.txt'
    anim = src / 'anim' / 'graphicsZhHans.txt'
    cedict = src / 'cedict.txt'
    audio = src / 'audio-repo' / '18k-abr' / 'syllabs'
    readings = pinyin_table(pin.read_text(encoding='utf-8'))
    ids = {word: {tone_id(value) for value in values} for word, values in readings.items()}
    radical = radicals(uni, radical_table.read_text(encoding='utf-8'))
    glyphs = dict(graphics(anim.read_text(encoding='utf-8')))
    assert len(glyphs) == 8491 and len(glyphs['魑'][0]) == 19
    buckets = defaultdict(dict)
    for word in sorted(glyphs):
        buckets[f'{ord(word) >> 6:x}'][word] = glyphs[word]
    write_blocks(out, 'strokes', buckets, 'NOTEBOOK_HANZI_STROKES', f'{args.date}: Adapted from AnimCJK graphicsZhHans.txt by selecting Han ideographs and regrouping paths and medians for on-demand loading. See SOURCES.txt and ARPHICPL.TXT.')
    reading_buckets = defaultdict(dict)
    for word in sorted(readings.keys() | glyphs.keys()):
        reading_buckets[f'{ord(word) >> 12:x}'][word] = [readings.get(word, []), radical.get(word, ''), len(glyphs[word][0]) if word in glyphs else 0]
    write_blocks(out, 'readings', reading_buckets, 'NOTEBOOK_HANZI_READINGS', 'Generated from pinyin-data, Unicode Unihan and the lengths of AnimCJK stroke sequences; see SOURCES.txt.')
    curated = json.loads((out / 'child-glosses.json').read_text(encoding='utf-8'))
    assert all(word in ids and set(rows) <= ids[word] for word, rows in curated.items()), [k for k, v in curated.items() if not set(v) <= ids.get(k, set())]
    vocabulary = list(dict.fromkeys((out / 'usage-words.txt').read_text(encoding='utf-8').split()))
    wanted = {word for rows in curated.values() for detail in rows.values() for word in detail.get('words', [])}
    pronunciations = example_pronunciations(cedict.read_text(encoding='utf-8'), wanted | set(vocabulary))
    audio_out = out / 'audio'
    audio_out.mkdir(exist_ok=True)
    voiced = []
    for sound in sorted(set().union(*ids.values())):
        if not re.fullmatch(r'[a-z]+[1-5]', sound):
            continue
        source = audio / f'cmn-{sound}.mp3'
        if not source.is_file() and re.fullmatch(r'(?:m|n|ng|nia)[1-4]', sound):
            source = audio / f'cmn-_{sound}.mp3'
        if source.is_file():
            copyfile(source, audio_out / f'{sound}.mp3')
            voiced.append(sound)
    for target in audio_out.glob('*.mp3'):
        if target.stem not in voiced:
            target.unlink()
    add_examples(curated, pronunciations, json.loads((out / 'example-pinyin.json').read_text(encoding='utf-8')), set(voiced))
    fallback = add_usage_words(curated, vocabulary, pronunciations, ids)
    meaning_buckets = defaultdict(dict)
    for word in sorted(fallback.keys() | curated.keys()):
        meaning_buckets[f'{ord(word) >> 12:x}'][word] = fallback.get(word, {}) | curated.get(word, {})
    write_blocks(out, 'meanings', meaning_buckets, 'NOTEBOOK_HANZI_MEANINGS', 'Original Chinese glosses and sentences, with word pinyin adapted from CC-CEDICT (CC BY-SA 4.0); see SOURCES.txt.')
    (out / 'catalog.generated.js').write_text('/* On-demand Hanzi data blocks. See SOURCES.txt. */\n'
        f'window.NOTEBOOK_HANZI_BLOCKS = {pack(sorted(reading_buckets))};\n'
        f'window.NOTEBOOK_HANZI_MEANING_BLOCKS = {pack(sorted(meaning_buckets))};\n'
        f'window.NOTEBOOK_HANZI_AUDIO = {pack(voiced)};\n', encoding='utf-8')
    for source, name in [(src / 'anim' / 'ARPHICPL.TXT', 'ARPHICPL.TXT'), (src / 'pinyin' / 'LICENSE', 'pinyin-LICENSE.txt'),
                          (src / 'Unicode-License.txt', 'Unicode-LICENSE.txt')]:
        copyfile(source, out / name)
    print(f'{len(readings)} reading entries; {len(glyphs)} stroke diagrams; {len(curated)} curated child entries, {sum(map(len, meaning_buckets.values()))} characters with usage; {len(voiced)} audio files')
    for filename in (pin, uni, radical_table, anim, cedict):
        print(filename.name, hashlib.sha256(filename.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
