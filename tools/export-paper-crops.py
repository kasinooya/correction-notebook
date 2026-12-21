"""Stage explicitly selected, reviewed question crops from a local backup.

Outputs only WebP question regions and their version metadata. Never writes to
the deployment directory: inspect the outputs before adding them to a release.
"""

import argparse
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
import re


def export(backup: Path, version_id: str, output: Path, ids: list[str]) -> None:
    data = json.loads(backup.read_text(encoding='utf-8'))
    if data.get('edition') != 'local':
        raise ValueError('请选择本地生成的原卷备份')
    version = next((item for item in data['versions'] if item['id'] == version_id), None)
    if not version:
        raise ValueError(f'找不到版本：{version_id}')
    records = {item['id']: item for item in version['records']}
    assets = {}
    for item_id in set(ids):
        paper = records.get(item_id, {}).get('paper')
        if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', item_id) or not paper:
            raise ValueError(f'未找到指定的原卷裁图：{item_id}')
        prefix = 'data:image/webp;base64,'
        if not paper['src'].startswith(prefix):
            raise ValueError(f'不是内嵌 WebP：{item_id}')
        image = b64decode(paper['src'][len(prefix):], validate=True)
        if not (12 < len(image) < 112_500 and image[:4] == b'RIFF' and image[8:12] == b'WEBP'):
            raise ValueError(f'图片格式或大小不正确：{item_id}')
        digest = sha256(image).hexdigest()[:12]
        path = f'paper-crops/{item_id}-{digest}.webp'
        metadata = {key: paper[key] for key in ('width', 'height', 'page', 'text', 'scope') if key in paper}
        assets[item_id] = ({'src': path, **metadata}, image)

    output = output.resolve()
    site = Path(__file__).resolve().parents[1] / 'site'
    if output == site or site in output.parents:
        raise ValueError('请输出到独立审查目录，不要直接输出到站点')
    (output / 'paper-crops').mkdir(parents=True, exist_ok=True)
    for metadata, image in assets.values():
        (output / metadata['src']).write_bytes(image)
    links = {'version': version_id, 'papers': {key: assets[key][0] for key in sorted(assets)}}
    (output / 'paper-links.json').write_text(json.dumps(links, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('backup', type=Path)
    parser.add_argument('version')
    parser.add_argument('output', type=Path)
    parser.add_argument('ids', nargs='+', help='只传入经过人工审查、允许公开的错题 ID')
    args = parser.parse_args()
    export(args.backup, args.version, args.output, args.ids)
