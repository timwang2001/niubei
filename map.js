'use strict';
const registry = 'https://niubei-dining-registry.silly-ant-2617.chatgpt.site/entries';
const el = id => document.getElementById(id);
const cities = {
  上海:[31.23,121.47],北京:[39.9,116.4],深圳:[22.54,114.06],广州:[23.13,113.26],杭州:[30.27,120.15],
  南京:[32.06,118.8],苏州:[31.3,120.59],成都:[30.57,104.07],重庆:[29.56,106.55],武汉:[30.59,114.31],
  西安:[34.34,108.94],天津:[39.08,117.2],合肥:[31.82,117.23],长沙:[28.23,112.94],郑州:[34.75,113.63],
  厦门:[24.48,118.09],青岛:[36.07,120.38],珠海:[22.27,113.58],东莞:[23.02,113.75],香港:[22.32,114.17],
  澳门:[22.2,113.54],台北:[25.03,121.57],新加坡:[1.35,103.82],东京:[35.68,139.69],大阪:[34.69,135.5],
  首尔:[37.57,126.98],悉尼:[-33.87,151.21],墨尔本:[-37.81,144.96],伦敦:[51.51,-0.13],
  巴黎:[48.86,2.35],柏林:[52.52,13.41],慕尼黑:[48.14,11.58],纽约:[40.71,-74.01],波士顿:[42.36,-71.06],
  旧金山:[37.77,-122.42],洛杉矶:[34.05,-118.24],西雅图:[47.61,-122.33],温哥华:[49.28,-123.12],多伦多:[43.65,-79.38]
};
const examples = [
  {city:'成都',host:'小满',meal:'约一桌川味火锅',icon:'🍲'},
  {city:'伦敦',host:'阿栗',meal:'周末一起喝下午茶',icon:'🫖'},
  {city:'温哥华',host:'饭团',meal:'来吃街角的寿司',icon:'🍣'}
].map(p => ({...p,coords:cities[p.city]}));

const map = L.map('map',{crs:L.CRS.Simple,zoomControl:false,attributionControl:false,minZoom:-1,maxZoom:10,zoomSnap:0.1,scrollWheelZoom:false,maxBounds:[[-100,-205],[100,205]],maxBoundsViscosity:0.85});
L.imageOverlay('./land.svg',[[-90,-180],[90,180]],{alt:'世界陆地轮廓'}).addTo(map);
L.control.zoom({position:'topright',zoomInTitle:'放大',zoomOutTitle:'缩小'}).addTo(map);
function overview(){map.fitBounds([[-58,-169],[77,178]],{padding:[4,6],animate:false});}
overview();
for(const [name,coords] of [['北美洲',[58,-102]],['南美洲',[-19,-60]],['欧 洲',[59,33]],['非 洲',[8,20]],['亚 洲',[53,91]],['大洋洲',[-25,134]]]){
  L.marker(coords,{interactive:false,keyboard:false,icon:L.divIcon({className:'geo-label',html:name,iconSize:[66,20]})}).addTo(map);
}
const pins=L.layerGroup().addTo(map);
const sharedParams=new URLSearchParams(location.hash.slice(1));
function sharedEntry(params){
  if(params.get('mealmap')!=='1')return null;
  const entry={};
  for(const [name,max] of [['host',30],['city',50],['meal',80]]){
    const value=(params.get(name)||'').trim();
    if(!value || value.length>max)return null;
    entry[name]=value;
  }
  const coords=['lat','lon'].map(name=>params.get(name)?.trim());
  if(coords.some(v=>!v))return null;
  entry.coords=coords.map(Number);
  if(!entry.coords.every(Number.isFinite)||Math.abs(entry.coords[0])>85||Math.abs(entry.coords[1])>180)return null;
  return entry;
}
let shared=sharedEntry(sharedParams);
let records=[], mode=shared?'shared':'real', loadState='loading', chosen=Boolean(shared);
el('shared').hidden=!shared;
const sessionKeys=new Map();
function ownerKeyFor(id){
  try{return localStorage.getItem('niubei.entry.'+id)||sessionKeys.get(id);}
  catch{return sessionKeys.get(id);}
}
function node(tag,txt,cls){const n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n;}
function render(){
  const demo=mode==='demo', fromLink=mode==='shared', rows=fromLink?[shared]:demo?examples:records;
  el('shared').setAttribute('aria-pressed',fromLink);
  el('demo').setAttribute('aria-pressed',demo);el('real').setAttribute('aria-pressed',!demo);
  el('mode').textContent=demo?'示例地图':fromLink?'群友分享':'群友饭点';
  el('status').textContent=fromLink?'来自群分享链接 · 1 桌':demo?'示例预览 · 3 城 3 桌':loadState==='loading'?'正在读取群友名册…':loadState==='error'?'名册读取失败，点下方更新重试。':rows.length?rows.length+' 桌已登记':'还没有群友登记，来开第一桌吧。';
  el('list').replaceChildren();pins.clearLayers();
  // One marker per location lets overlapping hosts share a single popup.
  const grouped=new Map();
  for(const r of rows){
    const key=r.coords.join(',');
    if(!grouped.has(key)){
      const content=node('div','');
      const m=L.marker(r.coords,{title:r.city,icon:L.divIcon({className:'pin',html:'🍚',iconSize:[34,34],iconAnchor:[17,17]})}).addTo(pins);
      m.bindTooltip(node('span',r.city),{permanent:true,direction:'bottom',offset:[0,17],className:'pin-name'}).bindPopup(content);
      grouped.set(key,{content,m});
    }
    const {content,m}=grouped.get(key);
    content.append(node('strong',r.city+' · '+r.host),node('div',r.meal));
    const card=node('button','','card'),desc=node('span','');
    desc.append(node('strong',r.city+' · '+r.host),node('em',r.meal));
    card.append(node('span',r.icon||'🍚','icon'),desc);
    card.onclick=()=>{map.setView(r.coords,Math.max(map.getZoom(),3));m.openPopup();if(matchMedia('(max-width:760px)').matches)el('map').scrollIntoView({block:'center'});};
    el('list').append(card);
    const ownerKey=r.id && ownerKeyFor(r.id);
    if(ownerKey){
      const remove=node('button','撤下我的饭点','refresh');
      remove.onclick=async()=>{
        if(!confirm('从群友地图撤下这个饭点？'))return;
        remove.disabled=true;
        try{
          await changeEntry('DELETE',ownerKey);
          sessionKeys.delete(r.id);
          try{localStorage.removeItem('niubei.entry.'+r.id);}catch{}
          await refresh();
        }catch{remove.disabled=false;el('status').textContent='撤下失败，请稍后重试。';}
      };
      el('list').append(remove);
    }
  }
}
function switchMode(next){
  chosen=true;mode=next;
  if(next==='shared')map.setView(shared.coords,3);else overview();
  render();
}
el('shared').onclick=()=>switchMode('shared');
window.addEventListener('hashchange',()=>{
  const next=sharedEntry(new URLSearchParams(location.hash.slice(1)));
  if(next){
    shared=next;el('shared').hidden=false;switchMode('shared');
  }
});
el('demo').onclick=()=>switchMode('demo');el('real').onclick=()=>switchMode('real');el('reset').onclick=overview;
async function registryRequest(options={},timeout=15000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const response=await fetch(registry,{...options,signal:controller.signal});
    if(!response.ok)throw Error('登记服务返回 HTTP '+response.status+'。');
    return await response.json();
  }finally{clearTimeout(timer);}
}
async function refresh(){
  el('refresh').disabled=true;loadState='loading';render();
  try{
    records=await registryRequest({cache:'no-store'});loadState='ready';if(!chosen)mode=records.length?'real':'demo';
  }catch{loadState='error';}
  finally{el('refresh').disabled=false;render();}
}
el('refresh').onclick=refresh;
const form=el('entry'), fields=form.elements;
for(const city of Object.keys(cities)){const opt=document.createElement('option');opt.value=city;el('cities').append(opt);}
function updateCity(){const custom=!!fields.city.value.trim()&&!Object.prototype.hasOwnProperty.call(cities,fields.city.value.trim());el('custom').hidden=!custom;for(const n of ['lat','lon']){fields[n].required=custom;fields[n].disabled=!custom;}}
fields.city.oninput=updateCity;updateCity();
el('add').onclick=()=>el('dialog').showModal();el('close').onclick=()=>el('dialog').close();
async function changeEntry(method,key,entry){
  return registryRequest({method,headers:{'Content-Type':'application/json','X-Entry-Key':key},body:JSON.stringify(entry)},20000);
}
function entryFromForm(){
  for(const n of ['host','city','meal'])fields[n].value=fields[n].value.trim();
  updateCity();
  if(!form.reportValidity())return null;
  const city=fields.city.value,host=fields.host.value,meal=fields.meal.value;
  const coords=Object.prototype.hasOwnProperty.call(cities,city)?cities[city]:[fields.lat.valueAsNumber,fields.lon.valueAsNumber];
  return {city,host,meal,coords};
}
form.addEventListener('input',()=>{el('share-box').hidden=true;el('copy-result').textContent='';});
el('make-link').onclick=()=>{
  const entry=entryFromForm();
  if(!entry)return;
  const url=new URL(location.pathname,location.origin);
  url.hash=new URLSearchParams({mealmap:'1',host:entry.host,city:entry.city,meal:entry.meal,lat:entry.coords[0],lon:entry.coords[1]}).toString();
  el('share-url').value=url.href;
  el('share-box').hidden=false;
  el('copy-result').textContent='';
  el('share-box').scrollIntoView({block:'nearest'});
};
el('copy-link').onclick=async()=>{
  const input=el('share-url');
  try{await navigator.clipboard.writeText(input.value);el('copy-result').textContent='已复制，可以发到群里了。';}
  catch{input.focus();input.select();input.setSelectionRange(0,input.value.length);el('copy-result').textContent='长按已选中的链接，选择复制。';}
};
function newEntryKey(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
let draftKey;
form.onsubmit=async e=>{
  e.preventDefault();
  const entry=entryFromForm();
  if(!entry)return;
  const submit=form.querySelector('[type=submit]');
  if(submit.disabled)return;
  submit.disabled=true;el('feedback').textContent='正在发布…';
  try{
    if(!draftKey)draftKey=newEntryKey();
    const row=await changeEntry('POST',draftKey,entry);
    sessionKeys.set(row.id,draftKey);
    let persisted=true;
    try{localStorage.setItem('niubei.entry.'+row.id,draftKey);}catch{persisted=false;}
    draftKey=null;chosen=true;mode='real';
    form.reset();el('share-box').hidden=true;updateCity();el('feedback').textContent='';el('dialog').close();
    records=[row,...records.filter(r=>r.id!==row.id)];loadState='ready';render();
    await refresh();
    el('status').textContent=persisted?'饭点已发布。':'饭点已发布。浏览器限制了存储，可在关闭本页前撤下。';
  }catch(error){
    const detail=error.name==='AbortError'?'等待登记服务超时。':error.message.startsWith('登记服务返回')?error.message:'当前浏览器未能确认登记结果。';
    el('feedback').textContent=detail+'可重试，或点下方「生成群分享链接」。';
  }
  finally{submit.disabled=false;}
};
if(shared)map.setView(shared.coords,3);
refresh();
