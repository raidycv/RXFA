const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
const svg=html.split('<div class="schematic">')[1].split('</svg>')[0];
const axis=Number(svg.match(/id="strand"[^>]*y1="(\d+)"/)[1]);
for(const id of ['strand','flow']){
 const line=svg.match(new RegExp('<line id="'+id+'"[^>]*>'))[0];
 assert(line.includes('y1="'+axis+'"')&&line.includes('y2="'+axis+'"'));
}
const tube=svg.match(/<rect x="29" y="(\d+)" width="623" height="(\d+)"/);
assert.equal(+tube[1]+tube[2]/2,axis);
assert(svg.includes('href="#gate" x="112" y="'+axis+'"'));
assert(svg.includes('translate(613 '+axis+')'));
const center=id=>Number(svg.match(new RegExp('id="'+id+'"><use href="#gear" x="310" y="(\\d+)"'))[1]);
const offsets=[...html.matchAll(/#roller\.closed\{transform:translateY\((-?\d+)px\)/g)];
assert.equal(offsets.length,1);
const engaged=center('idler')+Number(offsets[0][1]);
assert.equal(engaged-axis,axis-center('drive'));
assert(center('idler')>engaged);
const base=Number(svg.match(/<rect x="248" y="(\d+)"/)[1]);
assert(center('idler')+34<base && 227<base);
const prefs={};
function boot(){
 const pick={},root={setAttribute(key,value){assert.equal(key,'data-drive');this.style=value}};
 vm.runInNewContext(fs.readFileSync('theme.js','utf8'),{
  document:{getElementById:id=>id==='driveStyle'?pick:null,documentElement:root},
  localStorage:{getItem:k=>prefs[k],setItem:(k,v)=>prefs[k]=v}
 });
 assert.equal(root.style,pick.value);
 return pick;
}
let p=boot();assert.equal(p.value,'original');
p.value='original';p.onchange();p=boot();assert.equal(p.value,'original');
p.value='twin';p.onchange();assert.equal(boot().value,'twin');
console.log('PASS centerline, grip travel, frame clearance and saved drive style');
