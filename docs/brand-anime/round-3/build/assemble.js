// node assemble.js > tmp/eval.js: the script `openpencil eval` runs on raw.fig to sort roots into pages and connect the flows.
const order = require('./tmp/order.json'), L = require('./screens');
// Side trips that hang off a main screen; `next` holds only the main path. Every one is a real tap target (checked below).
const EXTRA = { home: ['goals', 'inbox'], builder: ['picker', 'swap', 'tracker'], ranks: ['league', 'gallery', 'analysis'], feed: ['friends', 'boards', 'invites'], friends: ['addfriend'], profile: ['settings', 'layout', 'calendar', 'quests', 'medals', 'store', 'health', 'routines', 'stats', 'inventory', 'levels', 'reactions', 'lifts', 'history'], settings: ['notif', 'account', 'units', 'calprefs', 'otherprefs', 'importdata', 'feedback', 'help', 'about', 'logout'] };
const by = Object.fromEntries(L.map(s => [s.id, s])), taps = Object.fromEntries(L.map(s => [s.id, [...new Set([...s.html.replace(/<div class="push ns tabbar"[\s\S]*$/, '').matchAll(/data-go="([^"]+)"/g)].map(m => m[1]))]]));
for (const [a, t] of Object.entries(EXTRA)) for (const b of t) if (!taps[a].includes(b)) throw Error(a + ' has no tap to ' + b);
// Screens hold a header with the same links everywhere, so notes list only what is particular to a screen.
for (const o of order) if (o.id) { o.next = [...new Set([...(o.next || []), ...(EXTRA[o.id] || [])])].filter(b => !((o.id === 'picker' || o.id === 'swap') && b === 'builder')); o.also = taps[o.id].filter(b => by[b].flow !== o.page && !['profile', 'calendar', 'store', 'explain', 'home', 'ranks', 'feed'].includes(b)).map(b => by[b].name); }
const ROWS = {
  Onboarding: ['The hook', 'Returning', 'About you', 'Your training', 'First rank and sign up'],
  Train: ['Plan, lift, finish', 'Side doors', 'Seven wins in a row', 'Setting up the workout', 'In the middle of it', 'Finishing touches'],
  Home: ['Main path', 'Other states', 'Goals, every kind'], Ranks: ['The Ranks tab', 'Rank any lift', 'Before, during and after'],
  Friends: ['The Friends tab', 'Growing your crew', 'Finding people', 'Posts and sharing'],
  Profile: ['Profile and settings', 'Streak and quests', 'Shop and health', 'Routines and stats', 'Your stuff', 'Lifts and history', 'Routines in depth', 'Measurements and supplements', 'Settings in depth'],
  'Edge cases': ['When things go sideways', 'The app itself'], Admin: ['Admin tabs', 'Members, plans and reports'], 'Light theme': ['Same screens, Chalk theme'] };
const MARKED = L.flatMap(s => [...s.html.matchAll(/data-op-instance="Button"[^>]*><span[^>]*>([^<]*)/g)].map(m => s.name + '|' + m[1]));
process.stdout.write(`const MARKED=new Set(${JSON.stringify(MARKED)});const O=${JSON.stringify(order)},ROWS=${JSON.stringify(ROWS)};
const hex=h=>({r:parseInt(h.slice(1,3),16)/255,g:parseInt(h.slice(3,5),16)/255,b:parseInt(h.slice(5,7),16)/255}),fill=h=>[{type:'SOLID',color:hex(h)}];
const D={family:'Dela Gothic One',style:'Regular'},Z={family:'Zen Kaku Gothic New',style:'Bold'};
await figma.loadFontAsync(D);await figma.loadFontAsync(Z);
const src=figma.currentPage,roots=[...src.children];if(roots.length!==O.length)throw Error('roots '+roots.length+' vs '+O.length);
const txt=(p,s,x,y,size,f,c)=>{const t=figma.createText();t.fontName=f;t.fontSize=size;t.characters=s;t.fills=fill(c);p.appendChild(t);t.x=x;t.y=y;t.name=s;return t};
const link=(p,a,b,m1,m2,c,w)=>{const k=figma.createConnector();p.appendChild(k);k.connectorLineType='ELBOWED';k.connectorStart={endpointNodeId:a.id,magnet:m1};k.connectorEnd={endpointNodeId:b.id,magnet:m2};k.strokes=fill(c);k.strokeWeight=w;k.connectorEndStrokeCap='ARROW_LINES';k.name=a.name+' to '+b.name;return k};
const tag=(p,t,x,y,size,f,c,bg)=>{const b=figma.createFrame();p.appendChild(b);b.name=t;b.layoutMode='HORIZONTAL';b.primaryAxisSizingMode='AUTO';b.counterAxisSizingMode='AUTO';b.paddingRight=12;b.paddingTop=b.paddingBottom=4;b.fills=fill(bg);txt(b,t,0,0,size,f,c);b.x=x;b.y=y;return b};
const back=(p,c)=>{const k=p.children;const x0=Math.min(...k.map(n=>n.x))-160,y0=Math.min(...k.map(n=>n.y))-160,x1=Math.max(...k.map(n=>n.x+n.width))+160,y1=Math.max(...k.map(n=>n.y+n.height))+160;const r=figma.createRectangle();p.insertChild(0,r);r.name='Backdrop';r.x=x0;r.y=y0;r.resize(x1-x0,y1-y0);r.fills=fill(c);r.locked=true};
const pages={},pg=n=>{if(!pages[n]){const p=figma.createPage();p.name=n;p.backgrounds=fill(n==='Light theme'?'#CFC6B6':'#2A2632');pages[n]=p}return pages[n]};
const x0=o=>o.n.x,EX=(o,t)=>(o.next||[]).indexOf(t.id)>0;const N={};let links=0;
O.forEach((o,i)=>{o.n=roots[i];o.n.name=o.name;if(o.id)N[o.id]=o});
for(const o of O){const p=pg(o.page);p.appendChild(o.n)}
for(const name of [...new Set(O.map(o=>o.page))]){const p=pages[name],a=O.filter(o=>o.page===name);
  if(!ROWS[name]){a[0].n.x=0;a[0].n.y=0;continue}
  const lt=name==='Light theme',bg=lt?'#CFC6B6':'#2A2632',ink=lt?'#17151C':'#F7F3EA',red=lt?'#A81F3B':'#FF3B5C';let y=0;const late=[];txt(p,name,0,-400,110,D,ink);
  ROWS[name].forEach((label,r)=>{const row=a.filter(o=>(o.row||0)===r);if(!row.length)return;late.push(()=>tag(p,label,0,row[0].n.y-170,44,D,red,bg));let x=0,h=0;
    row.forEach((o,i)=>{o.n.x=x;o.n.y=y;o.i=i;late.push(()=>{tag(p,o.name,x0(o),o.n.y-78,24,Z,ink,bg);if(o.also&&o.also.length)tag(p,'Also opens '+o.also.slice(0,3).join(', ')+(o.also.length>3?',\\n'+o.also.slice(3).join(', '):''),x0(o),o.n.y+o.n.height+24,16,Z,lt?'#5C5563':'#B5AEBC',bg)});x+=560;h=Math.max(h,o.n.height)});y+=h+360});
  for(const o of a)for(const id of o.next||[]){const t=N[id];if(!t||t.page!==name)continue;const s=(t.row||0)===(o.row||0),down=(t.row||0)>(o.row||0);
    if(s&&t.i===o.i+1){const k=link(p,o.n,t.n,'RIGHT','LEFT',red,6);k.connectorStart={endpointNodeId:o.n.id,position:{x:390,y:420}};k.connectorEnd={endpointNodeId:t.n.id,position:{x:0,y:420}}}
    else if(s)link(p,o.n,t.n,'BOTTOM','BOTTOM','#FF8A1F',4);
    else link(p,o.n,t.n,down?((t.row||0)-(o.row||0)>1&&!o.i?'LEFT':'BOTTOM'):'TOP',down?'TOP':'BOTTOM',EX(o,t)?'#FF8A1F':red,EX(o,t)?4:6);links++}
  late.forEach(f=>f());back(p,bg)
}
// App map: one box a screen, so the whole product fits in one view.
const m=pg('App map');txt(m,'App map',0,-200,110,D,'#F7F3EA');const box={};let mx=0;
for(const f of ['Onboarding','Home','Train','Ranks','Friends','Profile','Edge cases','Admin']){txt(m,f,mx,0,40,D,'#FF3B5C');let y=80,w=0;
  ROWS[f].forEach((label,r)=>{const row=O.filter(o=>o.page===f&&o.row===r);if(!row.length)return;txt(m,label,mx,y,20,Z,'#B5AEBC');y+=40;
    row.forEach((o,i)=>{const b=figma.createFrame();m.appendChild(b);b.name=o.name;b.resize(300,64);b.x=mx;b.y=y;b.cornerRadius=16;b.fills=fill('#17151C');b.strokes=fill('#3D3848');b.strokeWeight=2;txt(b,o.name,18,21,17,Z,'#F7F3EA');box[o.id]=b;y+=88});y+=36});mx+=520}
for(const o of O)for(const id of o.next||[]){const a=box[o.id],b=box[id];if(!a||!b)continue;const sc=a.x===b.x,near=sc&&b.y>a.y&&b.y-a.y<150,side=b.y>a.y?'RIGHT':'LEFT';
  link(m,a,b,near?'BOTTOM':sc?side:b.x>a.x?'RIGHT':'LEFT',near?'TOP':sc?side:b.x>a.x?'LEFT':'RIGHT',sc?'#FF3B5C':'#FF8A1F',sc?4:3);links++}
back(m,'#2A2632');
for(const t of pages.Foundations.findAll(n=>n.type==='TEXT'&&n.characters.includes('every screen follows')))t.characters=t.characters.replace('every screen','every dark screen');
// The importer leaves a few plain buttons unlinked; swap only the ones the source marks as linked.
let relinked=0;const comps={};for(const c of pages.Components.findAll(n=>n.type==='COMPONENT'&&/^Kind=/.test(n.name)))comps[c.name.slice(5)]=c;
for(const p of Object.values(pages)){if(p.name==='Light theme'||p.name==='Components')continue;
  for(const n of p.findAll(n=>n.type==='FRAME'&&/^btn b-[a-z]+ *$/.test(n.name)&&n.children.length===1&&n.children[0].type==='TEXT'&&n.height===56)){
    const c=comps[n.name.trim().slice(6)];let top=n;while(top.parent.type!=='PAGE')top=top.parent;if(!c||!MARKED.has(top.name+'|'+n.children[0].characters))continue;
    const i=c.createInstance(),t=n.children[0].characters,par=n.parent,at=par.children.indexOf(n),{x,y,width,height}=n; // fixed width: a filling button collapses inside a parent that hugs it
    
    par.insertChild(at,i);n.remove();i.resize(width,height);i.x=x;i.y=y;
    const l=i.findAll(m=>m.type==='TEXT')[0];l.characters=t;i.primaryAxisSizingMode='FIXED';i.counterAxisSizingMode='FIXED';i.resize(width,height);if(par.layoutMode==='NONE'){i.x=x;i.y=y}if(Math.abs(i.width-width)>1)throw Error('button width '+top.name);relinked++}}
src.remove();
return {relinked,pages:figma.root.children.map(p=>[p.name,p.children.length]),links}`);
