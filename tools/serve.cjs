const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
http
  .createServer((req, res) => {
    if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    fs.createReadStream(path.join(__dirname, '../index.html')).pipe(res);
  })
  .listen(5187, '127.0.0.1', () => console.log('Dotline http://127.0.0.1:5187/'));
