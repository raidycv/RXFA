"""The standalone panel must ship with its own RX logo icon."""
import base64
import struct
from pathlib import Path
from html.parser import HTMLParser

class Head(HTMLParser):
    icons = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'icon':
            self.icons.append(attrs)

html = Path('web/index.html').read_text()
head = Head()
head.feed(html.split('</head>')[0])
assert len(head.icons) == 1
icon = head.icons[0]
assert icon['type'] == 'image/png' and icon['sizes'] == '64x64'
data = base64.b64decode(icon['href'].split(',', 1)[1], validate=True)
assert data == Path('favicon.png').read_bytes()
assert data.startswith(b'\x89PNG\r\n\x1a\n')
assert struct.unpack('>II', data[16:24]) == (64, 64)
assert '<title>RXFA 0.9.3-dev' in html
print('PASS embedded RX favicon and release version')
