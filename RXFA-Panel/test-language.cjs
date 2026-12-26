const assert=require('assert'),fs=require('fs'),vm=require('vm');
const code=fs.readFileSync('language.js','utf8');
assert(fs.readFileSync('web/index.html','utf8').includes(code));
let saved;
function mount(){
 const picks=[],node={data:'Settings',nodeType:3,parentElement:{closest:()=>null}};
 let change;
 const document={documentElement:{},body:{nodeType:1},createTreeWalker(){let n=node;return {nextNode(){const a=n;n=null;return this.currentNode=a}}},createElement(){return {style:{},add(){},append(c,p){picks.push(p)},setAttribute(){}}},getElementById(){return {after(){}}}};
 vm.runInNewContext(code,{document,Option:class{},MutationObserver:class{constructor(cb){change=cb}observe(){}},localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v}});
 return {picks,node,update(){change([{type:'characterData',target:node}])}};
}
let m=mount();
for(const [i,name] of ['Settings','Configurações','Ajustes','设置'].entries()){
 m.picks[0].selectedIndex=i;m.picks[0].onchange();assert.equal(m.picks[1].selectedIndex,i);assert.equal(m.node.data,name);
}
m=mount();assert.equal(m.node.data,'设置');m.node.data='Printing';m.update();assert.equal(m.node.data,'打印中');
m.picks[1].selectedIndex=0;m.picks[1].onchange();assert.equal(m.node.data,'Printing');
console.log('PASS language selection, persistence, status and restore');
