const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const listeners=new Map(),values=new Map(),classes=new Set();
const events=name=>(listeners.get(name)||[]).forEach(fn=>fn());
const on=(name,fn)=>listeners.set(name,[...(listeners.get(name)||[]),fn]);
const viewport={height:832,offsetTop:0,scale:1,addEventListener:on};
const document={activeElement:{tagName:'BODY'},documentElement:{style:{setProperty:(key,value)=>values.set(key,value)}},body:{classList:{toggle:(key,yes)=>yes?classes.add(key):classes.delete(key)}},addEventListener:on};
const ctx={document,innerHeight:832,innerWidth:430,addEventListener:on,requestAnimationFrame:()=>1,setTimeout:()=>1,clearTimeout(){}};ctx.window={visualViewport:viewport};
vm.runInNewContext(fs.readFileSync('tabi/mobile-ui.js','utf8'),ctx);
const focus=type=>{document.activeElement={tagName:'INPUT',type};events('focusin')};
assert.equal(values.get('--tobi-viewport-height'),'832px');
focus('text');viewport.height=552;events('resize');
assert.equal(values.get('--tobi-viewport-height'),'552px');assert(classes.has('keyboard-open'));
// Moving between fields while the keyboard stays open must retain the full-height baseline.
document.activeElement={tagName:'BODY'};events('focusout');focus('number');assert(classes.has('keyboard-open'));
viewport.height=832;events('resize');assert(!classes.has('keyboard-open'));
viewport.scale=1.5;viewport.height=400;events('resize');assert.equal(values.get('--tobi-viewport-height'),'832px');
viewport.scale=1;viewport.height=430;ctx.innerWidth=932;ctx.innerHeight=430;events('resize');assert(!classes.has('keyboard-open'));
viewport.height=220;events('resize');assert(classes.has('keyboard-open'));assert.equal(values.get('--tobi-viewport-height'),'220px');
console.log('PASS: visual viewport keyboard, field switching, pinch zoom and orientation baseline');
