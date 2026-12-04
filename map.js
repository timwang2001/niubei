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
let records=[], mode='real', loadState='loading', chosen=false;
function node(tag,txt,cls){const n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n;}
function render(){
  const demo=mode==='demo', rows=demo?examples:records;
  el('demo').setAttribute('aria-pressed',demo);el('real').setAttribute('aria-pressed',!demo);
  el('mode').textContent=demo?'示例地图':'群友饭点';
  el('status').textContent=demo?'示例预览 · 3 城 3 桌':loadState==='loading'?'正在读取群友名册…':loadState==='error'?'名册读取失败，点下方更新重试。':rows.length?rows.length+' 桌已登记':'还没有群友登记，来开第一桌吧。';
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
    const ownerKey=r.id && localStorage.getItem('niubei.entry.'+r.id);
    if(ownerKey){
      const remove=node('button','撤下我的饭点','refresh');
      remove.onclick=async()=>{
        if(!confirm('从群友地图撤下这个饭点？'))return;
        remove.disabled=true;
        try{
          await changeEntry('DELETE',ownerKey);
          localStorage.removeItem('niubei.entry.'+r.id);
          await refresh();
        }catch{remove.disabled=false;el('status').textContent='撤下失败，请稍后重试。';}
      };
      el('list').append(remove);
    }
  }
}
function switchMode(next){chosen=true;mode=next;overview();render();}
el('demo').onclick=()=>switchMode('demo');el('real').onclick=()=>switchMode('real');el('reset').onclick=overview;
async function refresh(){
  el('refresh').disabled=true;loadState='loading';render();
  try{
    const response=await fetch(registry,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error();
    records=await response.json();loadState='ready';if(!chosen)mode=records.length?'real':'demo';
  }catch{loadState='error';}
  finally{el('refresh').disabled=false;render();}
}
el('refresh').onclick=refresh;
const form=el('entry'), fields=form.elements;
for(const city of Object.keys(cities)){const opt=document.createElement('option');opt.value=city;el('cities').append(opt);}
function updateCity(){const custom=!!fields.city.value.trim()&&!Object.hasOwn(cities,fields.city.value.trim());el('custom').hidden=!custom;for(const n of ['lat','lon']){fields[n].required=custom;fields[n].disabled=!custom;}}
fields.city.oninput=updateCity;updateCity();
el('add').onclick=()=>el('dialog').showModal();el('close').onclick=()=>el('dialog').close();
async function changeEntry(method,key,entry){
  const response=await fetch(registry,{method,headers:{'Content-Type':'application/json','X-Entry-Key':key},body:JSON.stringify(entry),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error();
  return response.json();
}
let draftKey;
form.onsubmit=async e=>{
  e.preventDefault();
  for(const n of ['host','city','meal']){fields[n].value=fields[n].value.trim();}
  if(!form.reportValidity())return;
  const city=fields.city.value,host=fields.host.value,meal=fields.meal.value;
  const coords=Object.hasOwn(cities,city)?cities[city]:[fields.lat.valueAsNumber,fields.lon.valueAsNumber];
  const submit=form.querySelector('[type=submit]');
  if(submit.disabled)return;
  submit.disabled=true;el('feedback').textContent='正在发布…';
  try{
    draftKey ||= crypto.randomUUID();
    const row=await changeEntry('POST',draftKey,{city,host,meal,coords});
    localStorage.setItem('niubei.entry.'+row.id,draftKey);
    draftKey=null;chosen=true;mode='real';
    form.reset();updateCity();el('feedback').textContent='';el('dialog').close();
    await refresh();
  }catch{el('feedback').textContent='发布未确认，请重试。';}
  finally{submit.disabled=false;}
};
refresh();
