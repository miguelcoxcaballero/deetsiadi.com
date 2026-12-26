"""Copia los PowerPoint de la carpeta pública de presentaciones. Sin cookies ni credenciales.

La más reciente es la de la pantalla. Cada una tiene además su enlace: /presentacion/?p=ID
"""
import hashlib
import io
import json
import re
import urllib.request
import zipfile
from pathlib import Path

FOLDER = '1gXveky1OsLM_Kl8PWGBH31V5dc6-dNO_'
DEST = Path('presentacion')
LIMIT = 48 * 1024 * 1024
MOST = 20

def fetch(url):
    with urllib.request.urlopen(url, timeout=40) as response:
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError('Archivo demasiado grande')
    return data

def listing(html):
    # La vista pública de Drive incluye la fecha de modificación en milisegundos.
    match = re.search(r"window\['_DRIVE_ivd'\]\s*=\s*'((?:[^'\\]|\\.)*)'", html)
    if not match:
        raise ValueError('No se pudo leer la carpeta pública')
    escaped = re.sub(r'\\x([0-9a-fA-F]{2})', r'\\u00\1', match[1])
    rows = json.loads(json.loads('"'+escaped+'"'))[0] or []
    files = [(f[10], f[0]) for f in rows if len(f)>10 and FOLDER in (f[1] or [])
             and f[3]=='application/vnd.openxmlformats-officedocument.presentationml.presentation'
             and re.fullmatch('[a-zA-Z0-9_-]+',f[0]) and isinstance(f[10],int)]
    return sorted(files, reverse=True)[:MOST]

def deck(file_id):
    data = fetch('https://drive.usercontent.google.com/download?export=download&confirm=t&id='+file_id)
    with zipfile.ZipFile(io.BytesIO(data)) as pptx:
        names = pptx.namelist()
        if 'ppt/presentation.xml' not in names or not any(re.fullmatch(r'ppt/slides/slide\d+\.xml',n) for n in names):
            raise ValueError('PowerPoint no válido')
        if sum(item.file_size for item in pptx.infolist()) > 256*1024*1024 or pptx.testzip():
            raise ValueError('Presentación demasiado grande o dañada')
    return data

def main():
    files = listing(fetch('https://drive.google.com/drive/folders/'+FOLDER).decode())
    if not files:
        raise ValueError('Sin PPTX. Se conserva el último válido.')
    store = DEST / 'archivos'
    store.mkdir(exist_ok=True)
    index = store / 'indice.json'
    before = json.loads(index.read_text()) if index.exists() else {}
    after = {}
    for modified, file_id in files:
        path = store / (file_id+'.pptx')
        known = before.get(file_id)
        if known and known['modified'] == modified and path.exists():
            after[file_id] = known
            continue
        try:
            data = deck(file_id)
        except Exception as error:
            # Un archivo dañado no impide publicar los demás ni borra su última copia buena.
            print('Se omite', file_id, '·', error)
            if known and path.exists():
                after[file_id] = known
            continue
        path.write_bytes(data)
        after[file_id] = dict(modified=modified, sha256=hashlib.sha256(data).hexdigest())
    for path in store.glob('*.pptx'):
        if path.stem not in after:
            path.unlink()
    text = json.dumps(after, indent=1, sort_keys=True)+'\n'
    if not index.exists() or index.read_text() != text:
        index.write_text(text)
    newest = next((file_id for _, file_id in files if file_id in after), None)
    if not newest:
        raise ValueError('Ningún PPTX válido. Se conserva el último.')
    manifest = DEST / 'version.json'
    entry = dict(id=newest, **after[newest])
    if not manifest.exists() or json.loads(manifest.read_text()) != entry:
        (DEST / 'pantalla-exterior.pptx').write_bytes((store / (newest+'.pptx')).read_bytes())
        manifest.write_text(json.dumps(entry)+'\n')

if __name__ == '__main__':
    main()
