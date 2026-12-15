// Copia en dist/ solo lo que necesita la web (para Cloudflare Pages).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['index.html', 'js', 'images']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
console.log('dist listo');
