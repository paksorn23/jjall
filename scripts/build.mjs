import {readFileSync,writeFileSync,mkdirSync,rmSync,cpSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Derive persistent option IDs without depending on row order or prices.
const pipes=JSON.parse(readFileSync('worker/pipes.json','utf8'));
for(const [,,,,,options] of pipes){
 for(const option of options)option.push(createHash('sha256').update(option[0]).digest('hex').slice(0,12));
}
const assets={};for(const [dir,prefix] of [['frontend','/'],['demo','/demo/']]){for(const f of readdirSync(dir)){const type=f.endsWith('.png')?'image/png':f.endsWith('.webmanifest')?'application/manifest+json':f.endsWith('.jpg')?'image/jpeg':f.endsWith('.js')?'text/javascript; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8';assets[prefix+f]={type,b64:readFileSync(dir+'/'+f).toString('base64')}}}
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});cpSync('.openai/hosting.json','dist/.openai/hosting.json');cpSync('drizzle','dist/drizzle',{recursive:true});writeFileSync('dist/server/index.js','const PIPE_CATALOG = '+JSON.stringify(pipes)+';\nconst ASSETS = '+JSON.stringify(assets)+';\n'+readFileSync('worker/index.mjs','utf8'));
