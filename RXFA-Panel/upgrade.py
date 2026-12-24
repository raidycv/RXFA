"""Produce a separate API 5 configuration from a stock 0.4 file, retaining wiring and tuning."""
from pathlib import Path
import argparse, difflib, re
base=Path(__file__).resolve().parent
def upgrade(raw):
    old=(base/'v04.cfg').read_text().splitlines(True)
    new=(base/'examples/RXFA.cfg').read_text().splitlines(True)
    text=raw.replace('\r\n','\n')
    if re.search(r'(?im)^\s*(variable_(?:panel_api|service|clamped|loads|unloads|failures|attempts|feed_mm)\s*:|\[.*RXFA_SERVICE)',text):
        raise ValueError('Already upgraded or conflicting service fields.')
    if not re.search(r'(?m)^variable_hot_load:\s*[01]\s*$',text):
        raise ValueError('Requires a 0.4 configuration with hot_load.')
    marker='# 3. OPERATING MACROS'
    if marker not in text or text.split(marker,1)[1].rstrip()!=''.join(old).split(marker,1)[1].rstrip():
        raise ValueError('Custom operating macros. Merge changes manually.')
    for tag,i,j,a,b in difflib.SequenceMatcher(None,old,new,autojunk=False).get_opcodes():
        if tag=='equal':continue
        if i==len(old):
            text=text.rstrip()+'\n'+''.join(new[a:b])
            continue
        prefix=''.join(old[max(0,i-1):i])
        suffix=''.join(old[j:j+1])
        before=prefix+''.join(old[i:j])+suffix
        if text.count(before)!=1:raise ValueError('Custom or ambiguous block near line '+str(i+1))
        text=text.replace(before,prefix+''.join(new[a:b])+suffix)
    return text.replace('\n','\r\n') if '\r\n' in raw else text
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    result=upgrade(args.source.read_bytes().decode())
    with args.output.open('xb') as f:f.write(result.encode())
    print('Review',args.output,'before installation. Original unchanged.')
