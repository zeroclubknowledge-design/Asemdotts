// The Asemdotts dropdown. Every <select> on the page keeps its value, options and events, so page code is unchanged,
// but what people see and use is this button and menu, never the device's own picker.
(()=>{
  const css=document.createElement('style')
  css.textContent=`
select.dd-on{display:none!important}
button.dd.dd{display:inline-flex;align-items:center;justify-content:space-between;gap:10px;box-sizing:border-box;max-width:100%;border:0;outline:none;text-align:left;cursor:pointer;color:var(--text,var(--ink));background:var(--dd-button,var(--raise));box-shadow:none;transition:background-color .15s,box-shadow .15s}
button.dd.dd:hover:not(:disabled),button.dd.dd[aria-expanded=true]{background:var(--dd-hover,var(--hover))}
button.dd.dd:focus-visible{outline:none;background:var(--dd-hover,var(--hover));box-shadow:0 0 20px -3px color-mix(in srgb,var(--lilac,#c3a2ff) 60%,transparent)}
button.dd.dd:disabled{opacity:.45;cursor:not-allowed}
.dd>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dd>svg{width:14px;height:14px;flex:none;opacity:.7;transition:transform .15s cubic-bezier(.23,1,.32,1)}
.dd[aria-expanded=true]>svg{transform:rotate(180deg)}
.dd svg,.ddm svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ddm{position:fixed;z-index:400;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;padding:6px;border-radius:16px;font-family:var(--ui,var(--body,inherit));color:var(--text,var(--ink));background:var(--dd-menu,color-mix(in srgb,var(--text) 5%,var(--pop,var(--panel))));box-shadow:0 18px 44px -10px #000b,0 4px 14px -6px #0008;transition:opacity .14s cubic-bezier(.23,1,.32,1),transform .14s cubic-bezier(.23,1,.32,1)}
.ddm::-webkit-scrollbar{display:none}
.ddm.more::after{content:'';position:sticky;bottom:-6px;display:block;height:36px;margin:-30px -6px -6px;pointer-events:none;background:linear-gradient(transparent,var(--dd-menu,color-mix(in srgb,var(--text) 5%,var(--pop,var(--panel)))))}
@starting-style{.ddm{opacity:0;transform:translateY(var(--from,-4px)) scale(.98)}}
.ddo{display:flex;align-items:center;gap:14px;min-height:38px;box-sizing:border-box;padding:7px 11px;border-radius:11px;font-size:13px;font-weight:500;line-height:1.4;cursor:pointer;user-select:none;-webkit-user-select:none}
.ddo+.ddo{margin-top:2px}
.ddo>span{flex:1;min-width:0;overflow-wrap:anywhere}
.ddo small{display:block;color:inherit;margin-top:1px;font-size:11.5px;font-weight:400;opacity:.65}
.ddo>svg{width:16px;height:16px;flex:none;color:var(--lilac,#c3a2ff);visibility:hidden}
.ddo[aria-selected=true]{background:color-mix(in srgb,var(--lilac,#c3a2ff) 14%,transparent)}
.ddo[aria-selected=true]>svg{visibility:visible}
.ddo.at{background:color-mix(in srgb,var(--text,var(--ink)) 11%,transparent)}
.ddo.at[aria-selected=true]{background:color-mix(in srgb,var(--lilac,#c3a2ff) 24%,transparent)}
.ddo[aria-disabled=true]{opacity:.42;cursor:not-allowed}
@media(pointer:coarse){.ddo{min-height:46px;font-size:14px}}
@media(prefers-reduced-motion:reduce){.ddm,.dd>svg{transition:none}}`
  document.head.append(css)
  const ICON={down:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',tick:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'}
  const made=new WeakMap(),proto=HTMLSelectElement.prototype
  let live=null,count=0

  function nameOf(sel){
    if(sel.getAttribute('aria-label'))return sel.getAttribute('aria-label')
    const l=sel.closest('label')||(sel.id&&document.querySelector('label[for="'+CSS.escape(sel.id)+'"]'))
    if(!l)return ''
    const copy=l.cloneNode(true);copy.querySelectorAll('select,button,small').forEach(e=>e.remove())
    return copy.textContent.trim()
  }
  function sync(sel){
    const b=made.get(sel)
    if(!b)return
    const cls='dd '+[...sel.classList].filter(c=>c!=='dd-on').join(' ')
    if(b.className!==cls)b.className=cls
    b.style.cssText=sel.style.cssText;b.hidden=sel.hidden;b.disabled=sel.disabled;b.title=sel.title
    b.firstChild.textContent=sel.selectedOptions[0]?.textContent||' '
    const n=nameOf(sel);if(n)b.setAttribute('aria-label',n+': '+b.firstChild.textContent)
    if(live?.sel===sel){if(sel.disabled||sel.hidden)close();else if(!live.picking)fill()}
  }
  function make(sel){
    if(made.has(sel)||sel.multiple||sel.size>1)return
    const b=document.createElement('button');b.type='button'
    b.innerHTML='<span></span>'+ICON.down
    b.setAttribute('role','combobox');b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false')
    made.set(sel,b);sel.classList.add('dd-on');sel.after(b)
    // Setting a value from code fires no event, so watch the setters themselves.
    for(const key of ['value','selectedIndex']){
      const d=Object.getOwnPropertyDescriptor(proto,key)
      Object.defineProperty(sel,key,{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);sync(sel)}})
    }
    sel.focus=o=>b.focus(o)
    // A click on the field's label lands on the hidden select.
    sel.addEventListener('click',()=>b.focus())
    sel.addEventListener('change',()=>sync(sel))
    new MutationObserver(()=>sync(sel)).observe(sel,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','class','style','aria-label','selected','title']})
    b.addEventListener('click',e=>{e.preventDefault();live?.sel===sel?close():open(sel)})
    b.addEventListener('keydown',e=>key(e,sel))
    b.addEventListener('blur',()=>{if(live?.sel===sel)close()})
    sync(sel)
  }

  const items=()=>[...live.menu.children]
  function fill(){
    const {sel,menu}=live
    menu.replaceChildren(...[...sel.options].filter(o=>!o.hidden).map(o=>{
      const d=document.createElement('div'),[main,...rest]=o.textContent.split(' · ')
      d.className='ddo';d.id=menu.id+'-'+o.index;d.dataset.i=o.index;d.setAttribute('role','option');d.setAttribute('aria-selected',o.selected)
      if(o.disabled)d.setAttribute('aria-disabled','true')
      const s=document.createElement('span');s.textContent=main
      if(rest.length){const n=document.createElement('small');n.textContent=rest.join(' · ');s.append(n)}
      d.append(s);d.insertAdjacentHTML('beforeend',ICON.tick);return d
    }))
    place();point(items().find(d=>d.getAttribute('aria-selected')==='true')||items()[0],true)
  }
  function place(){
    const {b,menu}=live,r=b.getBoundingClientRect(),gap=6,edge=12
    if(!b.isConnected||r.bottom<0||r.top>innerHeight||!r.width)return close()
    menu.style.maxHeight='none';menu.style.minWidth=Math.min(Math.max(r.width,170),innerWidth-edge*2)+'px';menu.style.maxWidth=Math.min(Math.max(r.width,340),innerWidth-edge*2)+'px'
    const want=Math.min(menu.scrollHeight,340),below=innerHeight-r.bottom-gap-edge,above=r.top-gap-edge,up=below<want&&above>below
    const h=Math.min(want,up?above:below)
    menu.style.maxHeight=h+'px';menu.style.top=(up?r.top-gap-h:r.bottom+gap)+'px'
    menu.style.left=Math.max(edge,Math.min(r.left,innerWidth-edge-menu.offsetWidth))+'px'
    menu.style.setProperty('--from',up?'4px':'-4px');menu.style.transformOrigin=up?'bottom left':'top left';more()
  }
  const more=()=>live?.menu.classList.toggle('more',live.menu.scrollHeight-live.menu.scrollTop-live.menu.clientHeight>4)
  function point(d,show){
    if(!live||!d)return
    items().forEach(x=>x.classList.toggle('at',x===d));live.at=d;live.b.setAttribute('aria-activedescendant',d.id)
    if(show){const m=live.menu;if(d.offsetTop<m.scrollTop+6)m.scrollTop=d.offsetTop-6;else if(d.offsetTop+d.offsetHeight>m.scrollTop+m.clientHeight-30)m.scrollTop=d.offsetTop+d.offsetHeight-m.clientHeight+30;more()}
  }
  function open(sel){
    close()
    const b=made.get(sel)
    if(!b||b.disabled||!sel.options.length)return
    const menu=document.createElement('div')
    menu.className='ddm';menu.id='ddm'+(++count);menu.setAttribute('role','listbox');if(nameOf(sel))menu.setAttribute('aria-label',nameOf(sel))
    live={sel,b,menu,at:null,typed:'',when:0};document.body.append(menu);b.focus()
    b.setAttribute('aria-expanded','true');b.setAttribute('aria-controls',menu.id)
    // Keep focus on the button, so the menu never pulls a dialog's focus away.
    menu.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation()})
    menu.addEventListener('pointermove',e=>{const d=e.target.closest('.ddo');if(d&&d!==live?.at&&e.pointerType!=='touch')point(d)})
    menu.addEventListener('click',e=>{e.stopPropagation();choose(e.target.closest('.ddo'))})
    menu.addEventListener('scroll',more)
    fill()
  }
  function close(){
    if(!live)return
    const {b,menu}=live;live=null
    b.setAttribute('aria-expanded','false');b.removeAttribute('aria-activedescendant');b.removeAttribute('aria-controls');menu.remove()
  }
  function choose(d){
    if(!live||!d||d.getAttribute('aria-disabled'))return
    const {sel}=live,i=Number(d.dataset.i),same=sel.selectedIndex===i
    live.picking=true;close()
    if(same)return
    sel.selectedIndex=i
    sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}))
  }
  function key(e,sel){
    if(e.ctrlKey||e.metaKey||(e.altKey&&!/^Arrow/.test(e.key)))return
    const on=live?.sel===sel,k=e.key,done=()=>{e.preventDefault();e.stopPropagation()}
    if(!on){if(['ArrowDown','ArrowUp','Enter',' '].includes(k)){done();open(sel)}else if(k.length===1){done();open(sel);type(k)}return}
    if(k==='Escape'){done();close();return}
    if(k==='Tab'){close();return}
    if(k==='Enter'||(k===' '&&!(live.typed&&Date.now()-live.when<700))){done();choose(live.at);return}
    const list=items().filter(d=>!d.getAttribute('aria-disabled')),i=list.indexOf(live.at)
    const to={ArrowDown:i+1,ArrowUp:i<0?0:i-1,Home:0,End:list.length-1,PageDown:i+8,PageUp:i-8}[k]
    if(to!==undefined){done();point(list[Math.max(0,Math.min(list.length-1,to))],true)}
    else if(k.length===1){done();type(k)}
  }
  // Typing jumps to a name that starts with, or else contains, what was typed.
  function type(k){
    if(!live)return
    const now=Date.now();live.typed=(now-live.when<700?live.typed:'')+k.toLowerCase();live.when=now
    const list=items().filter(d=>!d.getAttribute('aria-disabled')),text=d=>d.textContent.toLowerCase()
    point(list.find(d=>text(d).startsWith(live.typed))||list.find(d=>text(d).includes(live.typed)),true)
  }
  addEventListener('scroll',e=>{if(live&&e.target!==live.menu)place()},true)
  addEventListener('resize',()=>live&&place())
  const all=n=>{if(n.nodeType!==1)return;if(n.matches('select'))make(n);n.querySelectorAll('select').forEach(make)}
  new MutationObserver(list=>{for(const m of list)m.addedNodes.forEach(all);if(live&&!live.sel.isConnected)close()}).observe(document.documentElement,{childList:true,subtree:true})
  all(document.documentElement)
})()
