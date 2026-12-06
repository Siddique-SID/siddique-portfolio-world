"""Convert .glb files to self-contained glTF JSON (<name>.gltf.json, buffer embedded as a data URI).

Some static hosts (including the private preview) refuse .glb uploads; the game falls back
to these files automatically.
    python tools/glb_to_gltf_json.py public/models/siddique.glb public/models/world/*.glb --out <dir>
"""
import base64, json, os, struct, sys

def convert(path, out_dir):
    data = open(path, 'rb').read()
    magic, version, length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF', path
    off = 12; doc = None; binc = b''
    while off < length:
        clen, ctype = struct.unpack_from('<I4s', data, off); chunk = data[off + 8: off + 8 + clen]
        if ctype == b'JSON': doc = json.loads(chunk.decode('utf-8'))
        elif ctype == b'BIN\x00': binc = chunk
        off += 8 + clen
    doc['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binc).decode('ascii')
    name = os.path.splitext(os.path.basename(path))[0]
    dst = os.path.join(out_dir, name + '.gltf.json')
    with open(dst, 'w') as f: json.dump(doc, f, separators=(',', ':'))
    print(dst, os.path.getsize(dst))

if __name__ == '__main__':
    args = sys.argv[1:]; out = None
    if '--out' in args: i = args.index('--out'); out = args[i + 1]; del args[i:i + 2]
    for p in args: convert(p, out or os.path.dirname(p))
