"""Actualiza solo el PowerPoint público de la pantalla. Sin cookies ni credenciales."""
import hashlib
import io
import json
import re
import urllib.request
import zipfile
from pathlib import Path

FOLDER = '1SCbpa_15CcrqFd78lb9fSyuxnvwG-2oW'
DEST = Path('presentacion')
LIMIT = 48 * 1024 * 1024

def fetch(url):
    with urllib.request.urlopen(url, timeout=40) as response:
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError('Archivo demasiado grande')
    return data

def latest(html):
    # La vista pública de Drive incluye la fecha de modificación en milisegundos.
    match = re.search(r"window\['_DRIVE_ivd'\]\s*=\s*'((?:[^'\\]|\\.)*)'", html)
    if not match:
        raise ValueError('No se pudo leer la carpeta pública')
    escaped = re.sub(r'\\x([0-9a-fA-F]{2})', r'\\u00\1', match[1])
    rows = json.loads(json.loads('"'+escaped+'"'))[0] or []
    files = [(f[10], f[0]) for f in rows if len(f)>10 and FOLDER in (f[1] or [])
             and f[3]=='application/vnd.openxmlformats-officedocument.presentationml.presentation'
             and re.fullmatch('[a-zA-Z0-9_-]+',f[0]) and isinstance(f[10],int)]
    return max(files) if files else None

def main():
    entry = latest(fetch('https://drive.google.com/drive/folders/'+FOLDER).decode())
    if not entry:
        raise ValueError('Sin PPTX. Se conserva el último válido.')
    modified, file_id = entry
    manifest = DEST / 'version.json'
    if manifest.exists():
        previous = json.loads(manifest.read_text())
        if (previous['modified'],previous['id']) == entry:
            return
    data = fetch('https://drive.usercontent.google.com/download?export=download&confirm=t&id='+file_id)
    with zipfile.ZipFile(io.BytesIO(data)) as deck:
        if 'ppt/presentation.xml' not in deck.namelist() or not any(re.fullmatch(r'ppt/slides/slide\d+\.xml',n) for n in deck.namelist()):
            raise ValueError('PowerPoint no válido')
        if sum(item.file_size for item in deck.infolist()) > 256*1024*1024 or deck.testzip():
            raise ValueError('Presentación demasiado grande o dañada')
    (DEST / 'pantalla-exterior.pptx').write_bytes(data)
    manifest.write_text(json.dumps(dict(id=file_id,modified=modified,sha256=hashlib.sha256(data).hexdigest()))+'\n')

if __name__ == '__main__':
    main()
