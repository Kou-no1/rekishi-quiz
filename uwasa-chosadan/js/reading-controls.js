import {readingParts} from './reading.js';

// Native option menus render plain text on several school devices. Keep the select
// as the form's source of truth and present a ruby-capable picker in reading mode.
function rubyLabel(text){
  const result=document.createDocumentFragment();
  for(const {text:base,reading} of readingParts(text)){
    if(!reading){result.append(base);continue}
    const ruby=document.createElement('ruby'),rt=document.createElement('rt');
    rt.textContent=reading;ruby.append(base,rt);result.append(ruby);
  }
  return result;
}

function fieldName(select){
  if(select.hasAttribute('aria-label'))return select.getAttribute('aria-label');
  const label=select.labels?.[0]?.cloneNode(true);
  if(!label)return '';
  label.querySelectorAll('select,button,.reading-picker,rt,svg').forEach(el=>el.remove());
  return label.textContent.trim();
}

let started=false;
export function watchReadingControls(){
  if(started)return;
  started=true;
  const controls=new Map();
  let open=null,sequence=0;

  function close(){
    if(!open)return;
    open.trigger.setAttribute('aria-expanded','false');
    open.trigger.removeAttribute('aria-controls');
    open.trigger.removeAttribute('aria-activedescendant');
    open.list.remove();open=null;
  }
  function sync(c){
    const option=c.select.selectedOptions[0];
    const label=option?.label||'';
    if(c.label!==label){c.label=label;c.caption.replaceChildren(rubyLabel(label))}
    c.trigger.setAttribute('aria-label',[c.name,label].filter(Boolean).join('　'));
    c.trigger.disabled=c.select.disabled;
  }
  function place(){
    if(!open)return;
    const box=open.trigger.getBoundingClientRect(),list=open.list;
    const below=window.innerHeight-box.bottom-9,above=box.top-9;
    const upward=below<Math.min(230,list.scrollHeight)&&above>below;
    list.style.maxHeight=Math.max(58,Math.min(310,upward?above:below))+'px';
    list.style.minWidth=Math.min(box.width,window.innerWidth-16)+'px';
    list.style.left=Math.max(8,Math.min(box.left,window.innerWidth-list.offsetWidth-8))+'px';
    list.style.top=(upward?box.top-4-list.offsetHeight:box.bottom+4)+'px';
  }
  function highlight(index,scroll=true){
    if(!open||!open.items[index]||open.items[index].getAttribute('aria-disabled')==='true')return;
    open.index=index;
    open.items.forEach((el,n)=>el.classList.toggle('pointed',n===index));
    const item=open.items[index];open.trigger.setAttribute('aria-activedescendant',item.id);
    if(scroll){
      const list=open.list,top=item.offsetTop,bottom=top+item.offsetHeight;
      if(top<list.scrollTop)list.scrollTop=top;
      else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
    }
  }
  function choose(index){
    const c=open;
    if(!c||!c.select.options[index]||c.select.options[index].disabled)return;
    const changed=c.select.selectedIndex!==index;
    c.select.selectedIndex=index;close();sync(c);c.trigger.focus({preventScroll:true});
    if(changed){
      c.select.dispatchEvent(new Event('input',{bubbles:true}));
      c.select.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  function expand(c){
    close();
    const list=document.createElement('div');
    list.className='reading-option-list';list.id='reading-list-'+(++sequence);
    list.setAttribute('role','listbox');list.setAttribute('aria-label',c.name||c.label);
    const items=Array.from(c.select.options,(option,index)=>{
      const item=document.createElement('div');
      item.id=list.id+'-'+index;item.setAttribute('role','option');
      item.setAttribute('aria-label',option.label);
      item.setAttribute('aria-selected',String(index===c.select.selectedIndex));
      item.setAttribute('aria-disabled',String(option.disabled));item.dataset.index=index;
      item.append(rubyLabel(option.label));list.append(item);return item;
    });
    (c.select.closest('dialog[open]')||document.body).append(list);
    c.trigger.setAttribute('aria-controls',list.id);c.trigger.setAttribute('aria-expanded','true');
    c.list=list;c.items=items;c.index=-1;open=c;place();highlight(c.select.selectedIndex);
    list.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')e.preventDefault()});
    list.addEventListener('click',e=>{const item=e.target.closest('[role="option"]');if(item)choose(Number(item.dataset.index))});
  }
  function keydown(e,c){
    if(e.key==='Escape'&&open===c){e.preventDefault();e.stopPropagation();close();return}
    if(e.key==='Tab'){close();return}
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault();if(open===c)choose(c.index);else expand(c);return;
    }
    const keys=['ArrowDown','ArrowUp','Home','End'];
    if(!keys.includes(e.key))return;
    e.preventDefault();
    if(open!==c){expand(c);if(e.altKey)return}
    const available=Array.from(c.select.options).map((option,i)=>option.disabled?-1:i).filter(i=>i>=0);
    const i=available.indexOf(c.index);
    const next=e.key==='Home'?0:e.key==='End'?available.length-1:i+(e.key==='ArrowDown'?1:-1);
    highlight(available[Math.max(0,Math.min(available.length-1,next))]);
  }
  function attach(select){
    if(controls.has(select)||select.multiple||select.size>1)return;
    const shell=document.createElement('span'),trigger=document.createElement('button'),caption=document.createElement('span');
    shell.className='reading-picker';trigger.type='button';trigger.className='reading-picker-trigger';
    trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
    trigger.append(caption);shell.append(trigger);
    const c={select,shell,trigger,caption,name:fieldName(select),label:null,tabindex:select.getAttribute('tabindex'),hidden:select.getAttribute('aria-hidden')};
    controls.set(select,c);select.after(shell);
    select.setAttribute('tabindex','-1');select.setAttribute('aria-hidden','true');select.classList.add('reading-native-select');
    trigger.addEventListener('click',e=>{e.preventDefault();if(open===c)close();else expand(c)});
    trigger.addEventListener('keydown',e=>keydown(e,c));sync(c);
  }
  function detach(c){
    if(open===c)close();c.shell.remove();controls.delete(c.select);
    c.select.classList.remove('reading-native-select');
    for(const [attr,value] of [['tabindex',c.tabindex],['aria-hidden',c.hidden]]){
      if(value===null)c.select.removeAttribute(attr);else c.select.setAttribute(attr,value);
    }
  }
  function fullScan(){
    const active=document.body.classList.contains('reading');
    for(const c of controls.values())if(!active||!c.select.isConnected)detach(c);
    if(active)document.querySelectorAll('select').forEach(attach);
  }
  fullScan();
  new MutationObserver(records=>{
    if(records.some(r=>r.type==='attributes'&&r.target===document.body)){fullScan();return}
    if(!document.body.classList.contains('reading'))return;
    for(const c of controls.values())if(!c.select.isConnected)detach(c);
    for(const r of records){
      const parent=r.target.nodeType===Node.ELEMENT_NODE?r.target:r.target.parentElement;
      const c=controls.get(parent?.closest('select'));
      if(c){sync(c);if(open===c)expand(c)}
      for(const node of r.addedNodes){
        if(node.nodeType!==Node.ELEMENT_NODE)continue;
        if(node.matches('select'))attach(node);
        else if(!node.matches('ruby,rt,.reading-picker,.reading-option-list'))node.querySelectorAll('select').forEach(attach);
      }
    }
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','disabled','selected','label']});
  document.addEventListener('change',e=>{const c=controls.get(e.target);if(c){sync(c);if(open===c)close()}},true);
  document.addEventListener('pointerdown',e=>{if(open&&!open.list.contains(e.target)&&!open.shell.contains(e.target))close()},true);
  document.addEventListener('focusin',e=>{if(open&&!open.shell.contains(e.target)&&!open.list.contains(e.target))close()});
  window.addEventListener('resize',place);
  document.addEventListener('scroll',e=>{if(open&&!open.list.contains(e.target))place()},true);
}
