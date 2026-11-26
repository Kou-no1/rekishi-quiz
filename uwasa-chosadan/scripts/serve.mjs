import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const mime = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.html': 'text/html',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
}
export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      let path = resolve(root, '.' + pathname)
      if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) {
        res.writeHead(403).end()
        return
      }
      if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html')
      const data = await readFile(path)
      res.writeHead(200, {
        'Content-Type':
          (mime[extname(path)] || 'application/octet-stream') +
          (['.html', '.css', '.json', '.js', '.mjs'].includes(extname(path)) ? '; charset=utf-8' : ''),
        'Cache-Control': 'no-cache',
      })
      res.end(data)
    } catch {
      res.writeHead(404).end('Not found')
    }
  })
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.argv[2] || 48627),
    server = createServer()
  server.on('error', (err) => {
    console.error(err.message)
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'))
}
