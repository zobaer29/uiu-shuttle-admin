// Builds must run first. Stage the exact standalone image file layout under /tmp.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
async function main() {
 const root=path.resolve(__dirname,'..');
 const stage=await fs.mkdtemp(path.join(os.tmpdir(),'shuttle-admin-runtime-'));
 await fs.cp(path.join(root,'.next-build/standalone'),stage,{recursive:true});
 await fs.cp(path.join(root,'.next-build/static'),path.join(stage,'.next-build/static'),{recursive:true});
 await fs.cp(path.join(root,'public'),path.join(stage,'public'),{recursive:true});
 assert.equal(await fs.stat(path.join(stage,'next.config.ts')).then(()=>true,()=>false),false);
 const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
 const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const child=spawn(process.execPath,['server.js'],{cwd:stage,env:{...process.env,NODE_ENV:'production',HOSTNAME:'127.0.0.1',PORT:String(port)},stdio:['ignore','ignore','ignore']});
 const exited=once(child,'exit');
 try {
  let response;
  for(let attempt=0;attempt<100;attempt++) {
   if(child.exitCode!==null) throw new Error('Standalone server exited before responding');
   response=await fetch(`http://127.0.0.1:${port}/login`,{signal:AbortSignal.timeout(1000)}).catch(()=>null);
   if(response)break;
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(response,'No HTTP response within startup window');
  assert.equal(response.status,200);
  const html=await response.text();assert.match(html,/Admin sign in/);
  const asset=html.match(/src="(\/_next\/static\/[^\"]+)"/);assert.ok(asset,'No generated script asset found');
  const assetResponse=await fetch(`http://127.0.0.1:${port}${asset[1]}`);assert.equal(assetResponse.status,200);await assetResponse.arrayBuffer();
  const home=await fetch(`http://127.0.0.1:${port}/`);assert.equal(home.status,200);await home.text();
  console.log(JSON.stringify({standaloneStartup:'passed',loginHttpStatus:200,homeHttpStatus:200,staticAssetHttpStatus:200,sourceConfigRequiredAtRuntime:false,dockerTest:false},null,2));
 } finally {
  child.kill('SIGTERM');
  await Promise.race([exited,new Promise(resolve=>setTimeout(resolve,5000))]);
  if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await exited;}
 }
}
main().catch(error=>{console.error('Standalone smoke test failed:',error.message);process.exitCode=1;});
