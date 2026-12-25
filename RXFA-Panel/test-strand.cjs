const fs=require('fs'),vm=require('vm'),assert=require('assert');
let tick,now=0,x;
const env={performance:{now:()=>now},requestAnimationFrame:f=>{tick=f;return 1},cancelAnimationFrame:()=>tick=null,$:()=>({style:{},setAttribute:(k,v)=>x=v})};
vm.createContext(env);vm.runInContext(fs.readFileSync('controls.js','utf8').split('let jogDirection')[0],env);
env.moveStrand(630,60,false,false);env.moveStrand(578,60,true,false);
let last=630;
for(let i=1;i<=600;i++){
 if(i===40)env.moveStrand(120,60,true,false);
 if(i===400)env.moveStrand(24,185,false,false);
 if(tick){let f=tick;tick=null;f(now+=20)}
 assert(x<=last&&last-x<=3.71);last=x;
 if(i===250)assert(x>300&&x<400)
}
assert.equal(x,24);assert(!tick);console.log('PASS continuous reverse strand, sensor change and final clearance');
