// node preview/build.mjs
// ファイルを直接開けるように、相対参照しているモジュールとサムネイルを一つにまとめる。
// 外部サーバー、パッケージマネージャー、開発用ツールは不要。
import { readFileSync, writeFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../',import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8');
const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('favicon.svg')).toString('base64');

function modules(entry) {
  const sources = new Map();
  const seen = new Set();
  function add(file) {
    if (sources.has(file)) return;
    if (seen.has(file)) throw new Error('循環参照 '+file);
    seen.add(file);
    const source = read(file).replace(/(["'])(\.\.?\/[^"'\n]*?\.js)\1/g, (s,q,name)=>{
      const id=path.join(path.dirname(file),name);
      add(id);
      return q+'model-file:'+id+q;
    });
    sources.set(file,source);
  }
  add(entry);
  // script 要素や HTML のコメントとして解釈される文字列を避ける
  const payload = JSON.stringify([...sources]).replaceAll('<','\\u003c');
  return String.raw`<script type="module">
    const urls=new Map();
    for(const [id,src] of ${payload}) {
      const code=src.replace(/model-file:([a-z\d._\/-]+\.js)/gi,(_,key)=>urls.get(key));
      urls.set(id,URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
    }
    await import(urls.get('${entry}'));
  </script>`;
}

const html = read('preview/index.html')
  .replace('../favicon.svg', icon)
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('preview/style.css')+'</style>')
  .replace(/\.\/thumbs\/([a-z]+\.jpg)/g,(_,file)=>{
    const data=readFileSync(new URL('preview/thumbs/'+file,root));
    return 'data:image/jpeg;base64,'+data.toString('base64');
  })
  .replace('<script type="module" src="./viewer.js"></script>',()=>modules('preview/viewer.js'));
const out = new URL('模型の見本帳.html',root);
writeFileSync(out,html);
console.log(fileURLToPath(out));

// 試作の村も同じモジュールから生成する。ネット接続が不要なようにフォントは端末標準を使う。
const game=read('index.html')
  .replace('./favicon.svg', icon)
  .replace(/^<meta name="claude:search".*\n/gm,'')
  .replace(/^<link .*https:\/\/fonts\..*\n/gm,'')
  .replace('<link rel="stylesheet" href="css/style.css">',()=>'<style>'+read('css/style.css')+'</style>')
  .replace('<script type="module" src="js/main.js"></script>',()=>modules('js/main.js'));
const main=new URL('こもれび村.html',root);
writeFileSync(main,game);
console.log(fileURLToPath(main));
const trial=game.replace('<html lang="ja">','<html lang="ja" data-models="sample">')
  .replace('<title>こもれび村</title>','<title>こもれび村　模型の試作版</title>');
const village = new URL('試作の村.html',root);
writeFileSync(village,trial);
console.log(fileURLToPath(village));
