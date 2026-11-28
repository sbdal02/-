import sys
import zipfile
from xml.etree import ElementTree as ET

NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def para_text(para):
    parts = []
    for node in para.iter():
        if node.tag == W + 't':
            parts.append(node.text or '')
        elif node.tag == W + 'tab':
            parts.append('\t')
        elif node.tag == W + 'br':
            parts.append('\n')
    return ''.join(parts).strip()


def cell_text(cell):
    return ' '.join(filter(None, (para_text(p) for p in cell.findall('w:p', NS)))).strip()


def walk(container, out):
    for child in container:
        if child.tag == W + 'p':
            text = para_text(child)
            if text:
                out.append(text)
        elif child.tag == W + 'tbl':
            for row in child.findall('w:tr', NS):
                cells = [cell_text(c) for c in row.findall('w:tc', NS)]
                out.append(' | '.join(cells))
            out.append('')


path = sys.argv[1]
with zipfile.ZipFile(path) as archive:
    names = archive.namelist()
    xml = archive.read('word/document.xml')
    print('== 文件结构 ==')
    print('内部条目数:', len(names))
    media = [n for n in names if n.startswith('word/media/')]
    print('图片数量:', len(media))
    for name in media:
        print('  -', name)

root = ET.fromstring(xml)
body = root.find('w:body', NS)
out = []
walk(body, out)
print('\n== 正文 ==')
print('\n'.join(out))