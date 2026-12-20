import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const html=load('./src/index.html').replace('/* STYLE */',()=>load('./src/style.css'))
  .replace('/* CORE */',()=>load('./src/core.cjs')).replace('/* APP */',()=>load('./src/app.js'));
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/BaseLoom.html',import.meta.url),html);
