const fs=require('fs'),vm=require('vm'),assert=require('assert');
async function check(title,embedded,expected){
 let nav,win={};win.self=win;win.top=embedded?{}:win;
 await vm.runInNewContext(fs.readFileSync('sidebar.js','utf8'),{installed:true,window:win,location:{pathname:'/rxfa.html'},fetch:async()=>({ok:true,text:async()=>''}),DOMParser:class{parseFromString(){return {title,querySelector(){}}}},document:{createElement:()=>({children:[],append(...args){this.children.push(...args)},setAttribute(){}}),body:{prepend(n){nav=n},classList:{add(){}}}}});
 assert.equal(!!nav,expected);if(nav)assert(nav.children.some(a=>a.href==='/machine'));
}
Promise.all([check('Mainsail',false,true),check('Mainsail',true,false),check('Voyager',false,false)]).then(()=>console.log('PASS sidebar'))
