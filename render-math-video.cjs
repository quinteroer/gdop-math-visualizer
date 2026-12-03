/* Deterministic 1080p MP4 renderer. Requires Playwright/Chromium and FFmpeg. */
const fs=require('node:fs/promises'),path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
let playwright;
try{playwright=require(process.env.PLAYWRIGHT_MODULE||'playwright');}
catch{playwright=require('C:/Users/equin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');}
const args=process.argv.slice(2),value=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
(async()=>{
  const options={headless:true};
  if(process.env.CHROMIUM_PATH)options.executablePath=process.env.CHROMIUM_PATH;
  else {
    const bundled='C:/Users/equin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
    try{await fs.access(bundled);options.executablePath=bundled;}catch{}
  }
  const browser=await playwright.chromium.launch(options);let ffmpeg;
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1240}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(await fs.readFile(path.join(__dirname,'index.html'),'utf8'),{waitUntil:'load'});
    await page.waitForFunction(()=>!!window.MathFilm);await page.evaluate(()=>document.fonts.ready);
    const result=await page.evaluate(()=>{
      const f=MathFilm,{M,dmin}=f.constants,problems=[];
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(Math.abs(f.demand.reduce((s,q)=>s+q.w,0)-1)>1e-10)problems.push('Demand weights');
      for(let k=0;k<6;k++){
        const sel=f.finals[k];if(sel.length!==M||new Set(sel).size!==M)problems.push('Unique sites '+k);
        if(k>=2)for(let i=0;i<M;i++)for(let j=0;j<i;j++)if(distance(f.cand[sel[i]].p,f.cand[sel[j]].p)<dmin-1e-8)problems.push('Spacing '+k);
        if(k>=4&&!f.anchors.every(i=>sel.includes(i)))problems.push('Fixed anchors '+k);
      }
      const ranked=f.cand.map((c,i)=>i).sort((a,b)=>f.cand[a].g.value-f.cand[b].g.value||a-b).slice(0,M);
      if(JSON.stringify(ranked)!==JSON.stringify(f.finals[0]))problems.push('Greedy ranking');
      for(const name of ['km','ekm']){const h=f.histories[name];for(let k=1;k<h.length;k++)if(!(h[k].newJ<h[k].oldJ))problems.push('Non-improving swap');}
      // Independent Gaussian-Jordan inverse checks the closed-form GDOP calculation.
      for(const c of f.cand){const N=c.g.N,A=N.map((r,i)=>[...r,...[0,1,2].map(j=>Number(i===j))]);
        for(let k=0;k<3;k++){const pivot=A[k][k];for(let j=0;j<6;j++)A[k][j]/=pivot;for(let i=0;i<3;i++)if(i!==k){const v=A[i][k];for(let j=0;j<6;j++)A[i][j]-=v*A[k][j];}}
        const gdop=Math.sqrt(A[0][3]+A[1][4]+A[2][5]);if(Math.abs(gdop-c.g.value)>1e-8)problems.push('GDOP inverse');
      }
      return {problems,shots:f.steps.length,candidates:f.cand.length,histories:Object.fromEntries(Object.entries(f.histories).map(([k,h])=>[k,h.length])),results:f.names.map((name,k)=>({name,...f.metrics(f.finals[k])}))};
    });
    assert.deepEqual(result.problems,[]);assert.deepEqual(errors,[]);console.log(JSON.stringify(result,null,2));
    for(let i=0;i<result.shots;i++)await page.evaluate(i=>MathFilm.render(i*3+.5,3),i);
    if(args.includes('--preview')){
      await page.evaluate(()=>MathFilm.render(15*3+1,3));
      await page.locator('#film').screenshot({path:path.resolve(value('--preview','math-preview.png'))});
    }
    if(args.includes('--check'))return;
    const fps=Number(value('--fps','12')),seconds=Number(value('--seconds','3'));
    if(!Number.isInteger(fps)||fps<1||fps>60||![1,2,3].includes(seconds))throw Error('Use integer --fps 1..60 and --seconds 1, 2 or 3');
    const chapter=value('--chapter',null);
    const range=await page.evaluate(chapter=>{const indices=MathFilm.steps.map((s,i)=>({s,i})).filter(({s})=>!chapter||s.chapter.toLowerCase()===chapter.toLowerCase()).map(({i})=>i);return indices;},chapter);
    if(!range.length)throw Error('Unknown chapter name');
    const output=path.resolve(value('--output',path.join(__dirname,'six-gcp-algorithms-1080p.mp4')));
    await fs.mkdir(path.dirname(output),{recursive:true});
    const count=range.length*seconds*fps;
    ffmpeg=spawn(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','18','-r','30','-pix_fmt','yuv420p','-movflags','+faststart',output],{windowsHide:true,stdio:['pipe','ignore','pipe']});
    let failure=null,logs='';ffmpeg.on('error',e=>failure=e);ffmpeg.stdin.on('error',e=>failure=e);ffmpeg.stderr.on('data',d=>logs+=d.toString());
    const finished=new Promise((resolve,reject)=>{ffmpeg.on('error',reject);ffmpeg.on('close',code=>code===0?resolve():reject(Error(logs||'FFmpeg exited '+code)));});finished.catch(e=>failure=e);
    for(let i=0;i<count;i++){
      if(failure)throw failure;
      const shot=range[Math.floor(i/(seconds*fps))],time=shot*seconds+(i%(seconds*fps))/fps;
      const data=await page.evaluate(({time,seconds})=>{MathFilm.render(time,seconds);return document.getElementById('film').toDataURL('image/jpeg',.92).split(',')[1];},{time,seconds});
      if(!ffmpeg.stdin.write(Buffer.from(data,'base64')))await once(ffmpeg.stdin,'drain');
      if(i%(fps*6)===0)console.log(`Rendered ${i}/${count} frames`);
    }
    ffmpeg.stdin.end();await finished;
    console.log('VIDEO_OUTPUT='+output);
  }finally{if(ffmpeg&&ffmpeg.exitCode===null)ffmpeg.kill();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
