// Builds the claim page for the X account in config.json. The workflow text comes from the WORKFLOW_MD variable, or a local file named by WORKFLOW_FILE.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
const here = new URL('./', import.meta.url), {user} = JSON.parse(readFileSync(new URL('config.json', here)));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[(.+?)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
const md = (process.env.WORKFLOW_MD || readFileSync(process.env.WORKFLOW_FILE, 'utf8')).split('\n').slice(1).filter((l) => !/star the repo/.test(l));
let html = '', list = false, code = null, n = 0; const end = () => { if (list) html += '</ol>'; list = false; };
for (const l of md) {
  if (l.startsWith('```')) { if (code) { html += `<div class="code"><button type="button" data-copy="c${n}">Copy</button><pre id="c${n++}" tabindex="0">${esc(code.join('\n'))}</pre></div>`; code = null; } else { end(); code = []; } continue; }
  if (code) { code.push(l); continue; } if (!l.trim()) continue;
  const li = /^\d+\. (.*)/.exec(l); if (li) { if (!list) html += '<ol>'; list = true; html += `<li>${inline(li[1])}</li>`; continue; }
  end(); html += l.startsWith('## ') ? `<h2>${inline(l.slice(3))}</h2>` : `<p>${inline(l)}</p>`;
}
end();
const page = readFileSync(new URL('page.html', here), 'utf8').replaceAll('{{USER}}', user).replace('{{WORKFLOW}}', () => html);
mkdirSync(new URL('dist/', here), {recursive: true}); writeFileSync(new URL('dist/index.html', here), page);
for (const f of ['bg.jpg', 'barlow-600.woff2', 'barlow-700.woff2', 'barlow-500.woff2']) copyFileSync(new URL(f, here), new URL('dist/' + f, here));
