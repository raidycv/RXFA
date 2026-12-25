const fs=require('fs'),vm=require('vm'),assert=require('assert');
const env={};vm.createContext(env);
vm.runInContext(fs.readFileSync('controls.js','utf8').split('function retryAnimation')[1].split('let retryVisual')[0].replace(/^/,'function retryAnimation'),env);
let r={seen:0,queue:0,leg:0,end:0},d={a:4,retries:0,stats:{retry_speed:20,retry_retract:10,retry_advance:30}},legs=[];
for(let i=1;i<=4;i++){
 d.retries=i;r=env.retryAnimation(r,d,i*4000);legs.push(r.leg);
 r=env.retryAnimation(r,d,i*4000+100);assert.equal(r.leg,-1);
 r=env.retryAnimation(r,d,i*4000+500);legs.push(r.leg);
 r=env.retryAnimation(r,d,i*4000+2000);assert.equal(r.leg,0);
}
assert.deepEqual(legs,[-1,1,-1,1,-1,1,-1,1]);
d.retries=5;r=env.retryAnimation(r,d,25000);assert.equal(r.leg,-1);
d.tool=true;r=env.retryAnimation(r,d,25100);assert.equal(r.leg,0);assert.equal(r.queue,0);
console.log('PASS four actual retries, no duplicates, stop at toolhead');
vm.runInContext('function servoPose'+fs.readFileSync('controls.js','utf8').split('function servoPose')[1].split('let servoSocket')[0],env);
const cfg={minimum_pulse_width:0.0005,maximum_pulse_width:0.0025,maximum_servo_angle:180};
assert.equal(env.servoPose(0.025,cfg,{grip_angle:0,release_angle:180}),true);
assert.equal(env.servoPose(0.125,cfg,{grip_angle:0,release_angle:180}),false);
assert.equal(env.servoPose(0.125,cfg,{grip_angle:180,release_angle:0}),true);
assert.equal(env.servoPose(0,cfg,{}),null);
assert.equal(env.servoPose(0.075,cfg,{grip_angle:0,release_angle:180}),null);
