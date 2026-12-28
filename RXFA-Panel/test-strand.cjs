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
const run=s=>vm.runInContext(s,env);
assert.equal(run("feedPosition(500,80,20,2)"),40);
assert.equal(run("feedPosition(500,80,20,10.25)"),500);
assert.equal(run("feedPosition(100,10,20,5)"),47.5);
assert.equal(run("feedPosition(5,80,20,1)"),5);
run("let source={speed:80,stats:{approach_distance:100,approach_speed:10,load_accel:20}};moveStrand(feedLeg(source,false,600),52,true,false)");
let start=now;
tick(now=start+2000);assert.equal(x,206);
run("moveStrand(feedLeg(source,false,600),52,true,false)");
tick(now=start+10250);assert.equal(x,505);
run("moveStrand(feedLeg(source,true,600),6.5,true,false)");
tick(now+=5000);assert.equal(x,535.875);
tick(now+=5500);assert.equal(x,570);
console.log('PASS load acceleration, slow approach and repeated status updates');
