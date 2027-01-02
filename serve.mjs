// Serves this folder for local previews: node waitlist/serve.mjs, then open http://127.0.0.1:5180/
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,join,normalize,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url)),port=+(process.env.PORT||5180)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.vtt':'text/vtt; charset=utf-8'}
createServer(async(req,res)=>{
  let p=decodeURIComponent(new URL(req.url,'http://x').pathname)
  if(p.endsWith('/'))p+='index.html'
  // The installers are too big for this repo. Here they come from the engine's own build folder.
  const get=/^\/downloads\/(Asemdotts-[\w-]+\.(?:exe|zip))$/.exec(p)
  const f=get?join(root,'..','engine','dist',get[1]):normalize(join(root,p))
  if(!get&&!f.startsWith(root.endsWith(sep)?root:root+sep)){res.writeHead(403).end();return}
  try{
    const b=await readFile(f),head={'content-type':types[extname(f)]||'application/octet-stream','cache-control':'no-store','accept-ranges':'bytes'}
    // Byte ranges, so the browser can seek in the intro video like on a real host.
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
    if(m){
      const start=m[1]?+m[1]:b.length-+m[2],end=m[1]&&m[2]?Math.min(+m[2],b.length-1):b.length-1
      if(start>end||start>=b.length){res.writeHead(416,{'content-range':'bytes */'+b.length}).end();return}
      res.writeHead(206,{...head,'content-range':`bytes ${start}-${end}/${b.length}`,'content-length':end-start+1}).end(b.subarray(start,end+1));return
    }
    res.writeHead(200,{...head,'content-length':b.length}).end(b)
  }
  catch{res.writeHead(404).end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('Waitlist on http://127.0.0.1:'+port+'/'))
