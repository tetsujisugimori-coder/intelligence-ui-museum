import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import ssl

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8765)
parser.add_argument('--bind', default='127.0.0.1')
parser.add_argument('--site', type=Path, default=Path(__file__).with_name('site'))
parser.add_argument('--cert')
parser.add_argument('--key')
args = parser.parse_args()
if bool(args.cert) != bool(args.key):
    parser.error('Set both --cert and --key')
directory = args.site.resolve()
if not directory.is_dir():
    parser.error('The site directory is missing')
def handler(*a, **kw):
    return SimpleHTTPRequestHandler(*a, directory=str(directory), **kw)
with ThreadingHTTPServer((args.bind, args.port), handler) as server:
    scheme = 'http'
    if args.cert:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(args.cert, args.key)
        server.socket = context.wrap_socket(server.socket, server_side=True)
        scheme = 'https'
    print(f'{scheme}://{args.bind}:{server.server_port}  |  Ctrl+C to stop', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
