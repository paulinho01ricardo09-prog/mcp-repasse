// Repasse simples: recebe HTTPS (o Render fornece) e encaminha para o plugin
// DeveloperMCP em HTTP. O token (Authorization) continua sendo a unica protecao:
// ele e repassado e NAO e gravado em nenhum log.
const http = require('http');

const TARGET = new URL(process.env.TARGET || 'http://190.115.197.194:11002');
const PORT = process.env.PORT || 10000;

const server = http.createServer((req, res) => {
  // Saude do Render (nao toca no servidor de Minecraft)
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  // So repassa o caminho do MCP; qualquer outra coisa e recusada
  if (!(req.url === '/mcp' || req.url.startsWith('/mcp?') || req.url.startsWith('/mcp/'))) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('not found');
  }

  const headers = { ...req.headers, host: TARGET.host };
  delete headers['x-forwarded-for'];
  delete headers['x-forwarded-proto'];

  const upstream = http.request(
    { hostname: TARGET.hostname, port: TARGET.port || 80, path: req.url, method: req.method, headers },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res); // streaming (SSE funciona)
    }
  );
  upstream.setTimeout(120000, () => upstream.destroy(new Error('timeout')));
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('upstream error');
  });
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
});

server.listen(PORT, () => console.log('repasse ouvindo na porta ' + PORT));
