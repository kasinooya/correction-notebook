"""Pack ECDICT glosses, Britfone UK IPA and ipa-dict US IPA for the word cards."""

import argparse
import csv
import json
import re
from pathlib import Path


OUTPUT = Path(__file__).resolve().parents[1] / 'site' / 'english-dict'
WORD = re.compile(r'[a-z]{1,24}')
PART = re.compile(r'^(aux\.\s*v|modal|interj|prep|pron|conj|adv|adj|num|art|det|int|pl|vt|vi|n|v|a)\.\s*', re.I)
LIMIT = 30_000
BUCKETS = 64
ONSETS = set('pl bl kl gl pr br tr dr kr gr fl fr θr ʃr sl sm sn sp st sk sw tw dw kw gw spr str skr spl skw'.split())
VOWELS = frozenset('aeiouæɑɒɔəɛɐɜɪʊ')

# Replace a few noisy or misleading first senses for beginning readers.
CORE = {
    'a': [['art', '一个；某一个']],
    'am': [['v', '是（和 I 连用）']],
    'apple': [['n', '苹果']],
    'are': [['v', '是（和 you、we、they 等连用）']],
    'can': [['aux. v', '能；可以'], ['n', '罐头；罐子']],
    'cat': [['n', '猫']],
    'dog': [['n', '狗']],
    'eraser': [['n', '橡皮']],
    'fish': [['n', '鱼；鱼肉'], ['v', '钓鱼；捕鱼']],
    'hello': [['interj', '你好；喂（用于打招呼）']],
    'homework': [['n', '家庭作业']],
    'i': [['pron', '我']],
    'is': [['v', '是（和 he、she、it 等连用）']],
    'monkey': [['n', '猴子']],
    'pencil': [['n', '铅笔']],
    'paint': [['n', '油漆；颜料'], ['v', '用颜料画；给……刷漆']],
    'play': [['v', '玩；参加（球类运动）；演奏（乐器）'], ['n', '游戏；戏剧']],
    'red': [['a', '红色的'], ['n', '红色']],
    'the': [['art', '这个；那个（指双方都知道的人或事物）']],
    'very': [['adv', '很；非常']],
}


def bucket(word):
    key = 0
    for letter in word:
        key = (31 * key + ord(letter)) % BUCKETS
    return f'{key:02x}'


def clean_senses(raw):
    senses = []
    # Specialty labels in brackets are not useful for this card.
    for line in raw.replace('\\n', '\n').splitlines():
        line = line.strip()
        if not line or line.startswith(('[', '【')):
            continue
        part = PART.match(line)
        gloss = line[part.end():] if part else line
        gloss = re.split(r'[\[【]', gloss, maxsplit=1)[0]
        gloss = '；'.join(piece.strip() for piece in re.split(r'[;；,，]', gloss)[:4] if piece.strip())
        if gloss and len(gloss) <= 140:
            senses.append([part.group(1).lower().replace(' ', '') if part else '', gloss])
    return senses[:4]


def us_pronunciations(path):
    result = {}
    for line in path.read_text(encoding='utf-8').splitlines():
        word, sep, raw = line.partition('\t')
        if sep and WORD.fullmatch(word):
            readings = re.findall(r'/[^/\s]{1,80}/', raw)
            if readings:
                # Prefer the full form over a reduced pronunciation shown first.
                ipa = next((reading for reading in readings if 'ˈ' in reading), readings[0])
                if ipa.startswith('/ˈ') and sum(ch in VOWELS or ch in 'ʌɝɚ' for ch in ipa) == 1:
                    ipa = ipa.replace('ˈ', '')
                # US diphthongs may still be monosyllabic. Keep other stress as printed upstream.
                result[word] = ipa.replace('ɫ', 'l')
    # In isolation the reading verb is the present tense, not the past tense.
    result['read'] = result['reed']
    return result


def uk_pronunciations(path):
    candidates = {}
    with path.open(encoding='utf-8-sig', newline='') as file:
        for head, sound in csv.reader(file):
            word = re.sub(r'\(\d+\)$', '', head).lower()
            if WORD.fullmatch(word):
                candidates.setdefault(word, []).append(sound.split())
    result = {}
    for word, variants in candidates.items():
        # Britfone lists some weak forms first, e.g. can /kən/. Use a full form for the isolated word.
        phones = next((seq for seq in variants if any('ˈ' in phone for phone in seq)), variants[0])
        phones = [phone.translate(str.maketrans('ɐgɹ', 'ʌɡr')) for phone in phones]
        vowel = lambda phone: phone.lstrip('ˈˌ')[0] in VOWELS or phone.lstrip('ˈˌ')[0] == 'ʌ'
        peaks = [i for i, phone in enumerate(phones) if vowel(phone)]
        for index, i in enumerate(peaks):
            mark = phones[i][0]
            if mark not in 'ˈˌ':
                continue
            phones[i] = phones[i][1:]
            if len(peaks) == 1:
                continue
            # Britfone marks the nucleus. Move stress to the start of the syllable for display.
            start = 0 if index == 0 else i
            if index > 0:
                between = i - peaks[index - 1] - 1
                for size in range(min(3, between), 0, -1):
                    onset = ''.join(phones[i - size:i])
                    if onset in ONSETS or (size == 1 and onset not in ('ŋ', 'ʒ')):
                        start = i - size
                        break
            phones[start] = mark + phones[start]
        ipa = ''.join(phones)
        if re.fullmatch(r'[^/\s]{1,80}', ipa):
            result[word] = f'/{ipa}/'
    return result


def generate(dictionary, ipa, britfone, output):
    us, uk = us_pronunciations(ipa), uk_pronunciations(britfone)
    entries = {}
    with dictionary.open(encoding='utf-8-sig', newline='') as source:
        for row in csv.DictReader(source):
            headword = row['word']
            word = headword.lower()
            if not WORD.fullmatch(word):
                continue
            senses = CORE.get(word) or clean_senses(row['translation'])
            if not senses:
                continue
            frequency = min((int(n) for n in (row['bnc'], row['frq']) if n.isdecimal() and int(n)), default=999_999)
            rank = (word not in CORE, frequency, headword != word)
            # Keep the ordinary word rather than a same-spelled acronym.
            old = entries.get(word)
            if not old or (headword != word, rank) < (old[1] != word, old[0]):
                forms = {}
                for item in row['exchange'].split('/'):
                    kind, _, value = item.partition(':')
                    if kind in ('3', 'p', 'i', 'd', 's', 'r', 't') and re.fullmatch(r"[A-Za-z][A-Za-z' -]{0,39}", value):
                        forms[kind] = value
                entries[word] = rank, headword, senses, forms
    selected = sorted(entries, key=lambda word: (entries[word][0], word))[:LIMIT]
    blocks = {f'{i:02x}': {} for i in range(BUCKETS)}
    for word in sorted(selected):
        # Choose a single, consistent sense as in the site's isolated word audio.
        shared = {'one': '/wʌn/', 'live': '/lɪv/', 'wind': '/wɪnd/', 'the': '/ðə/'}.get(word)
        blocks[bucket(word)][word] = [shared or uk.get(word, ''), shared or us.get(word, ''), entries[word][2]]
        if entries[word][3]:
            blocks[bucket(word)][word].append(entries[word][3])
    output.mkdir(parents=True, exist_ok=True)
    for key, block in blocks.items():
        rows = ',\n'.join(f'{json.dumps(word)}:{json.dumps(value, ensure_ascii=False, separators=(",", ":"))}' for word, value in block.items())
        (output / f'{key}.generated.js').write_text(
            '// Generated by tools/generate-english-dict.py. See SOURCES.txt.\n'
            f'(window.NOTEBOOK_ENGLISH_WORDS ||= Object.create(null))["{key}"] = {{\n{rows}\n}};\n', encoding='utf-8')
    print(f'{len(selected)} 词条：英式 {sum(word in uk for word in selected)}，美式 {sum(word in us for word in selected)}，'
          f'双音标 {sum(word in uk and word in us for word in selected)}。')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dictionary', type=Path, help='ECDICT ecdict.csv')
    parser.add_argument('ipa', type=Path, help='ipa-dict data/en_US.txt')
    parser.add_argument('britfone', type=Path, help='Britfone britfone.main.3.0.1.csv')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    generate(args.dictionary, args.ipa, args.britfone, args.output)
