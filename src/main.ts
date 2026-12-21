import './style.css';
import musicURL from './assets/audio/music.m4a?url';
import { gsap } from 'gsap';
import { wedding, chapters } from './config';
import rsvpOptions from './rsvp-options.json' with { type: 'json' };
import type { World } from './world';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const ornament = '<div class="ornament" aria-hidden="true"><svg viewBox="0 0 60 24" fill="none"><path d="M2 12h15m26 0h15M22 12l8-9 8 9-8 9-8-9Z" stroke="currentColor" stroke-width=".7"/><circle cx="30" cy="12" r="2" fill="currentColor"/></svg></div>';
const splitName = (name: string) => [...name].map((c, i) => `<span class="letter" style="--char:${i}" aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
const couple = `${wedding.bride} & ${wedding.groom}`;
const dateLabel = wedding.dateLabel.replaceAll(' ', '');
const familyHTML = ([['Nhà gái', wedding.families.bride], ['Nhà trai', wedding.families.groom]] as const)
  .map(([side, family]) => `<p class="family-line"><strong>${side}</strong><br>Thân phụ ${family.father}<br>Thân mẫu ${family.mother}</p>`).join('');
const eventHTML = wedding.events.map(event => `
  <article class="event">
    <span class="eyebrow">${event.host}</span>
    <h3>${event.title}</h3>
    <p class="event-date"><strong>${event.time}</strong><br>${wedding.weekday} · ${dateLabel}<span class="event-lunar">Tức ngày ${wedding.lunarDate}</span></p>
    <address>${event.address}</address>
    <a href="${event.map}" target="_blank" rel="noopener noreferrer" class="map-link">XEM CHỈ ĐƯỜNG <span>↗</span></a>
  </article>`).join('');
const ids = ['loi-moi', 'gap-go', 'ngay-chung-doi', 'chuyen-chung-minh', 'khoanh-khac', 'hen-gap-ban', 'hoi-dap'];
const panels = [
  `<div class="scene-panel hero-panel"><div class="scene-content"><div class="hero-crest" aria-hidden="true"><svg viewBox="0 0 120 40" fill="none"><path d="M8 31c23 0 34-15 39-24M112 31C89 31 78 16 73 7M23 28c-10 0-12-7-12-7 10-2 14 4 14 4m7-4c-10-1-11-9-11-9 9 0 12 7 12 7m7-6c-8-3-7-10-7-10 8 2 8 8 8 8m56 17c10 0 12-7 12-7-10-2-14 4-14 4m-7-4c10-1 11-9 11-9-9 0-12 7-12 7m-7-6c8-3 7-10 7-10-8 2-8 8-8 8M60 10l4 7-4 7-4-7 4-7Z" stroke="currentColor" stroke-width=".65"/></svg></div><span class="eyebrow">MỘT LỜI HẸN ƯỚC · MỘT ĐỜI BÊN NHAU</span><h1 class="hero-names"><span>${wedding.bride}</span> <em>&</em> <span>${wedding.groom}</span></h1><p class="hero-description">Có một lời mời, dành riêng cho bạn.</p><div class="hero-date">${wedding.dateLabel}</div></div><button id="envelope-open" class="envelope-hit" type="button" aria-label="Chạm vào phong bì để mở thiệp và bật nhạc"></button><button class="open-letter" data-go="1">CHẠM ĐỂ MỞ THIỆP</button></div>`,
  `<div class="scene-panel"><div class="scene-content"><span class="eyebrow">CHƯƠNG I · KHI TÌNH YÊU BẮT ĐẦU</span>${ornament}<h2 class="garden-names"><span class="name-line" aria-label="${wedding.bride}">${splitName(wedding.bride)}</span><em>&</em><span class="name-line" aria-label="${wedding.groom}">${splitName(wedding.groom)}</span></h2>${ornament}<p class="body-copy">${wedding.quote.replace('\n','<br>')}</p><div class="family-details">${familyHTML}</div><p class="family-line">Trân trọng kính mời bạn đến chung vui ngày thành hôn.</p></div></div>`,
  `<div class="scene-panel"><div class="scene-content"><span class="eyebrow">CHƯƠNG II · NGÀY CHUNG ĐÔI</span><h2 class="chapter-title">Trân trọng<br><em>báo tin vui</em></h2><p class="big-date">${dateLabel}</p><p class="date-detail">${wedding.ceremonyTime} · ${wedding.weekday.toLocaleUpperCase('vi-VN')}<br><span>Tức ngày ${wedding.lunarDate}</span></p>${ornament}<p class="body-copy">Từ hôm nay, mọi con đường<br>đều có chúng mình cùng bước.</p></div></div>`,
  `<div class="scene-panel split-panel"><div class="scene-content"><span class="eyebrow">CHƯƠNG III · CHUYỆN CHÚNG MÌNH</span><h2 class="chapter-title story-title">Một lời yêu.<br><em>Một đời nhớ.</em></h2><div class="timeline">${wedding.story.map(s => `<article><span>${s.number}</span><div><h3>${s.title}</h3><p>${s.text}</p></div></article>`).join('')}</div></div></div>`,
  `<div class="scene-panel gallery-panel"><div class="gallery-heading"><span class="eyebrow">THE GALLERY · ${couple.toLocaleUpperCase('vi-VN')}</span><h2>Đi qua những ngày <em>có nhau</em></h2></div><div class="gallery-hud"><div class="gallery-index"><b id="gallery-current">01</b><span> / ${String(wedding.photos.length).padStart(2,'0')}</span></div><p id="gallery-caption">Nơi câu chuyện bắt đầu</p><button class="gallery-view" data-photo="0" id="gallery-view">XEM ẢNH NÀY <span>↗</span></button><div class="gallery-stops" aria-hidden="true">${wedding.photos.map((_,i)=>`<i data-stop="${i}"></i>`).join('')}</div><span class="gallery-instruction">CHẠM ĐỂ XEM BỨC ẢNH TIẾP THEO</span></div><div class="fallback-gallery">${wedding.photos.map((photo,i)=>`<button class="photo-button" data-photo="${i}" aria-label="Xem ảnh cưới ${i+1}"><img src="${photo}" alt="Ảnh cưới ${couple} ${i+1}" loading="lazy" width="300" height="420"><span><i>${String(i+1).padStart(2,'0')}</i>${couple}</span></button>`).join('')}</div></div>`,
  `<div class="scene-panel"><div class="scene-content"><span class="eyebrow">CHƯƠNG V · DƯỚI CÙNG MỘT BẦU TRỜI</span><h2 class="chapter-title">Hẹn gặp bạn <em>ngày vui</em></h2><div class="countdown" aria-label="Đếm ngược đến lễ thành hôn"><div><strong id="days">00</strong><span>NGÀY</span></div><i>:</i><div><strong id="hours">00</strong><span>GIỜ</span></div><i>:</i><div><strong id="minutes">00</strong><span>PHÚT</span></div><i>:</i><div><strong id="seconds">00</strong><span>GIÂY</span></div></div><div class="event-grid">${eventHTML}</div><p class="extra-event">Thời gian theo giờ Việt Nam</p></div></div>`,
  `<div class="scene-panel"><div class="scene-content"><span class="eyebrow">${couple.toLocaleUpperCase('vi-VN')} · ${dateLabel}</span><h2 class="chapter-title">Có bạn, <em>thật hạnh phúc.</em></h2><p class="body-copy">Một lời hồi đáp nhỏ, để chúng mình chuẩn bị<br>đón tiếp bạn thật chu đáo.</p><form id="rsvp-form">
      <label for="guest-name">TÊN CỦA BẠN</label>
      <input id="guest-name" name="name" type="text" placeholder="Bạn thương mến ơi…" autocomplete="name" minlength="2" maxlength="100" required>
      <div class="rsvp-field">
        <label for="guest-phone">SỐ ĐIỆN THOẠI <small>(không bắt buộc)</small></label>
        <input id="guest-phone" name="phone" type="tel" autocomplete="tel" maxlength="30">
      </div>
      <div class="rsvp-field">
        <label for="guest-side">BẠN LÀ KHÁCH MỜI CỦA</label>
        <select id="guest-side" name="side" required>
          <option value="">Chọn nhà trai hoặc nhà gái</option>
          ${rsvpOptions.sides.map(side=>`<option value="${side}">${side}</option>`).join('')}
        </select>
      </div>
      <fieldset><legend>BẠN SẼ ĐẾN CHUNG VUI CHỨ?</legend><div class="attendance-options"><label><input type="radio" name="attend" value="yes" checked> Mình sẽ đến ♡</label><label><input type="radio" name="attend" value="no"> Tiếc là mình vắng mặt</label></div></fieldset>
      <div id="rsvp-attending">
        <fieldset>
          <legend>LỄ BẠN SẼ THAM DỰ</legend>
          <div class="attendance-options"><label><input id="guest-event" type="checkbox" name="events" value="${rsvpOptions.ceremony}" checked required> ${rsvpOptions.ceremony}</label></div>
        </fieldset>
        <div class="guest-row"><label for="guests">SỐ NGƯỜI THAM DỰ <small>(gồm bạn)</small></label><div class="guest-control"><button type="button" id="guest-minus" aria-label="Giảm số khách">−</button><input type="number" name="guests" id="guests" min="1" max="10" value="1" required><button type="button" id="guest-plus" aria-label="Tăng số khách">+</button></div></div>
      </div>
      <div class="rsvp-field rsvp-wish">
        <label for="guest-message">LỜI CHÚC <small>(không bắt buộc)</small></label>
        <textarea id="guest-message" name="message" rows="3" maxlength="1000"></textarea>
      </div>
      <button type="submit" class="primary-button" id="submit-rsvp">GỬI LỜI HỒI ĐÁP <span>↗</span></button><p class="form-status" id="form-status" role="status" aria-live="polite"></p></form><section class="wedding-gifts" aria-labelledby="gift-title">${ornament}<div class="gift-heading"><span class="eyebrow">GỬI MỘT CHÚT YÊU THƯƠNG</span><h3 id="gift-title">Hộp quà <em>mừng cưới</em></h3><p>Sự hiện diện của bạn đã là món quà quý nhất.<br>Chúng mình trân trọng từng lời chúc, từng yêu thương.</p></div><div id="gift-accounts" class="gift-accounts"></div></section><p class="final-signature">Thương mến, ${couple}</p><div class="closing-heart" aria-hidden="true">♡</div><button type="button" class="back-to-start" data-go="0">← VỀ ĐẦU THIỆP</button></div></div>`,
];
$('#journey').innerHTML = panels.map((p,i) => `<section class="chapter ${['scene-intro','scene-garden','scene-arch','scene-story','scene-gallery','scene-events','scene-finale'][i]}" id="${ids[i]}" aria-label="${chapters[i]}">${p}</section>`).join('');
$('.chapter-nav').innerHTML = chapters.map((c,i) => `<a href="#${ids[i]}" data-go="${i}" aria-label="${i+1}. ${c}" aria-current="${i===0}">${String(i+1).padStart(2,'0')}<i></i><span>${c}</span></a>`).join('');
$('#gift-accounts').innerHTML = wedding.gifts.map((g,i) => `<article class="gift-account ${g.side==='groom'?'gift-account--groom':'gift-account--bride'}" aria-labelledby="gift-person-${i}"><div class="gift-person"><span class="eyebrow">GỬI ĐẾN ${g.label.toLocaleUpperCase('vi-VN')}</span><h4 id="gift-person-${i}">${g.side==='groom'?wedding.groom:wedding.bride}</h4><span class="gift-bank">${g.bank}<i>VIETQR</i></span></div><div class="gift-qr ${g.side==='groom'?'gift-qr--groom':'gift-qr--bride'}"><div class="gift-qr-crop"><img src="${g.qr}" alt="Mã QR ${g.bank} · ${g.owner} · số tài khoản ${g.account}" loading="lazy" decoding="async"></div></div><div class="gift-bank-details"><span class="gift-owner">${g.owner}</span><p class="account-number" aria-label="Số tài khoản ${g.account}">${g.account}</p><button type="button" class="copy-account" data-copy="${i}" aria-label="Sao chép số tài khoản ${g.label}: ${g.account}"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="7" y="6" width="9" height="11" rx="1"/><path d="M12 6V3H3v11h4"/></svg><span>SAO CHÉP SỐ TÀI KHOẢN</span></button></div></article>`).join('');

let world: World | null = null;
let current = 0;
let fallback = false;
let invitationOpened = false;
let editingForm = false;
let moving = false;
let navigation: gsap.core.Timeline | null = null;
const touchDevice=matchMedia('(pointer:coarse)').matches;
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const scenePanels=[...document.querySelectorAll<HTMLElement>('.scene-panel')];
const sections=[...document.querySelectorAll<HTMLElement>('.chapter')];
const navLinks=[...document.querySelectorAll<HTMLElement>('.chapter-nav a')];
const galleryCurrent=$('#gallery-current'),galleryCaption=$('#gallery-caption'),galleryView=$('#gallery-view');
const galleryStops=[...document.querySelectorAll<HTMLElement>('[data-stop]')];
const fallbackPhotos=[...document.querySelectorAll<HTMLElement>('.fallback-gallery .photo-button')];
const panelStates=scenePanels.map(()=>({opacity:-1,hidden:false}));
const galleryCaptions=['Nơi câu chuyện bắt đầu','Một ánh nhìn, vạn điều thương','Ngày mình về chung một nhà','Bàn tay này, nắm mãi nhé','Tình yêu trong những điều giản dị','Mình cùng nhau viết tiếp','Hạnh phúc là mình bên nhau'];
const stops=[
  ...[0,1,2,3].map(chapter=>({chapter,progress:chapter/6})),
  ...wedding.photos.map((_,photo)=>({chapter:4,progress:(4+photo/(wedding.photos.length-1)*.87)/6})),
  ...[5,6].map(chapter=>({chapter,progress:chapter/6})),
];
let stopIndex=0,lastGallery=-1;
let fromChapter=0,toChapter=0;
const travel={progress:0};
let quality='high';
try {quality=localStorage.getItem('wedding-quality')||'high';}catch{}
$<HTMLSelectElement>('#quality').value=quality;
history.scrollRestoration='manual';window.scrollTo(0,0);

function updateUI(progress:number){
  const stage=progress*6;
  const index=stage>=3.85&&stage<4.96?4:Math.min(6,Math.max(0,Math.floor(stage+.38)));
  if(stage>=3.8&&stage<5){
    const active=Math.min(wedding.photos.length-1,Math.round(Math.max(0,stage-4)/.87*(wedding.photos.length-1)));
    if(active!==lastGallery){
      lastGallery=active;galleryCurrent.textContent=String(active+1).padStart(2,'0');
      galleryCaption.textContent=galleryCaptions[active]||'Một đời bên nhau';galleryView.dataset.photo=String(active);
      galleryStops.forEach((el,i)=>el.classList.toggle('active',i===active));
      fallbackPhotos.forEach((el,i)=>{el.hidden=i!==active;el.classList.toggle('is-current-photo',i===active);});
    }
  }
  scenePanels.forEach((panel,i)=>{
    const d=stage-i;
    const smooth=(a:number,b:number,value:number)=>{const t=gsap.utils.clamp(0,1,(value-a)/(b-a));return t*t*(3-2*t);};
    let opacity=i===4?(stage<4?smooth(3.55,3.95,stage):1-smooth(4.88,4.98,stage)):i===5&&stage<5?smooth(4.97,5,stage):1-smooth(.15,.55,Math.abs(d));
    if(moving&&i!==fromChapter&&i!==toChapter)opacity=0;
    const rounded=Math.round(opacity*1000)/1000,state=panelStates[i],section=sections[i];
    if(rounded!==state.opacity){
      section.style.opacity=String(rounded);section.style.visibility=rounded<.02?'hidden':'visible';
      section.style.transform=rounded>.999?'none':`translate3d(0,${(1-rounded)*(d>0?-12:12)}px,0)`;
      panel.style.filter=touchDevice||fallback||rounded>.98?'none':`blur(${(1-rounded)*4}px)`;
      state.opacity=rounded;
    }
    const hidden=rounded<.2||moving;
    if(hidden!==state.hidden){section.inert=hidden;section.setAttribute('aria-hidden',String(hidden));state.hidden=hidden;}
    const pointer=i===index&&!moving?'auto':'none';if(section.style.pointerEvents!==pointer)section.style.pointerEvents=pointer;
  });
  if(index!==current||!document.body.dataset.ready){
    current=index;document.body.dataset.scene=String(index);
    navLinks.forEach((el,i)=>el.setAttribute('aria-current',String(i===index)));
    scenePanels.forEach((el,i)=>el.classList.toggle('is-current',i===index));
    $('#chapter-current').textContent=String(index+1).padStart(2,'0');document.body.dataset.ready='true';
  }
  const atEnd=stopIndex===stops.length-1;
  $('#scroll-cue').hidden=atEnd;$('#journey-end-note').hidden=!atEnd;
  const label=index===6?'TRÂN TRỌNG CẢM ƠN':index===4&&lastGallery<wedding.photos.length-1?'ẢNH TIẾP THEO':'CHẠM ĐỂ TIẾP TỤC';
  if($('#scroll-label').textContent!==label)$('#scroll-label').textContent=label;
  $('#scroll-cue').setAttribute('aria-label',index===6?'Đã đến cuối thiệp':index===4?'Xem ảnh tiếp theo':'Chuyển cảnh tiếp theo');
  $<HTMLButtonElement>('#previous-scene').disabled=stopIndex===0||moving;
  $('#journey-progress').style.transform=`scaleX(${progress})`;
  world?.setProgress(progress);
}
function frameTick(_time:number,deltaMs:number){world?.tick(deltaMs);}
function setupJourney(){
  gsap.ticker.remove(frameTick);
  if(world)gsap.ticker.add(frameTick);
  $('#journey').scrollTop=sections[stops[stopIndex].chapter].offsetTop;
  updateUI(travel.progress);
}
function textField():HTMLElement|null{
  const active=document.activeElement;
  return active instanceof HTMLElement&&active.closest('#rsvp-form')&&active.matches('input[type=text],input[type=tel],input[type=number],textarea')?active:null;
}
function transitionTo(next:number,opening=false){
  if(!invitationOpened||moving||next<0||next>=stops.length||next===stopIndex)return;
  const field=textField();field?.blur();editingForm=false;document.body.classList.remove('keyboard-open');
  const previous=stops[stopIndex],target=stops[next];fromChapter=previous.chapter;toChapter=target.chapter;stopIndex=next;
  moving=true;document.body.dataset.transitioning='true';document.body.setAttribute('aria-busy','true');
  if(target.chapter!==previous.chapter)scenePanels[target.chapter].scrollTop=0;
  const duration=motionQuery.matches?0:opening?2.2:target.chapter===0?2.2:target.chapter===4&&previous.chapter!==4?1.65:target.chapter===4&&previous.chapter===4?1.2:1.25;
  navigation?.kill();
  const complete=()=>{
    moving=false;document.body.dataset.transitioning='false';document.body.removeAttribute('aria-busy');
    travel.progress=target.progress;$('#journey').scrollTop=sections[target.chapter].offsetTop;updateUI(target.progress);navigation=null;
    document.dispatchEvent(new CustomEvent('wedding:scenechange',{detail:{chapter:target.chapter,photo:target.chapter===4?lastGallery:null}}));
  };
  if(!duration){travel.progress=target.progress;complete();return;}
  updateUI(travel.progress);
  navigation=gsap.timeline({onUpdate:()=>updateUI(travel.progress),onComplete:complete});
  navigation.to(travel,{progress:target.progress,duration,ease:'sine.inOut'},0).to($('#journey'),{scrollTop:sections[target.chapter].offsetTop,duration,ease:'sine.inOut'},0);
}
function go(chapter:number){const next=stops.findIndex(stop=>stop.chapter===chapter);transitionTo(next);}
function advance(){if(stopIndex<stops.length-1)transitionTo(stopIndex+1);}
function openInvitation(){
  if(invitationOpened){advance();return;}
  invitationOpened=true;void startMusic();world?.openEnvelope();
  document.documentElement.classList.remove('invitation-locked');document.body.classList.remove('invitation-locked');
  transitionTo(1,true);
}
$('#envelope-open').addEventListener('click',openInvitation);
document.querySelectorAll<HTMLElement>('[data-go]').forEach(el=>el.addEventListener('click',event=>{event.preventDefault();if(el.classList.contains('open-letter'))openInvitation();else go(Number(el.dataset.go));}));
$('.monogram').addEventListener('click',event=>{event.preventDefault();go(0);});
$('#scroll-cue').addEventListener('click',advance);
$('#previous-scene').addEventListener('click',()=>transitionTo(stopIndex-1));
const interactive='a,button,input,select,textarea,label,form,fieldset,dialog,#settings,[contenteditable],[data-no-next]';
let pointerStart={x:0,y:0};
document.addEventListener('pointerdown',event=>{pointerStart={x:event.clientX,y:event.clientY};},{passive:true});
document.addEventListener('click',event=>{
  if(!invitationOpened||moving||event.defaultPrevented||document.querySelector('dialog[open]')||!(event.target instanceof Element))return;
  if(event.target.closest(interactive)||!window.getSelection()?.isCollapsed)return;
  if(Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>14)return;
  advance();
});
document.addEventListener('keydown',event=>{
  if(!invitationOpened||moving||document.querySelector('dialog[open]')||(event.target instanceof Element&&event.target.closest(interactive)))return;
  if(event.key==='ArrowRight'||event.key===' '){event.preventDefault();advance();}
  if(event.key==='ArrowLeft'){event.preventDefault();transitionTo(stopIndex-1);}
});
let viewportTimer:ReturnType<typeof setTimeout>|undefined;
function keepInputVisible(){
  const input=textField();if(!input)return;
  $('#journey').scrollTop=sections[current].offsetTop;
  const viewport=window.visualViewport,top=(viewport?.offsetTop||0)+88,bottom=(viewport?.offsetTop||0)+(viewport?.height||innerHeight)-24;
  const rect=input.getBoundingClientRect();
  if(rect.top<top||rect.bottom>bottom)input.closest('.scene-panel')?.scrollBy({top:rect.top-(top+(bottom-top-rect.height)/2),behavior:'instant'});
}
document.addEventListener('focusin',()=>{
  if(!textField())return;
  editingForm=true;document.body.classList.add('keyboard-open');setTimeout(keepInputVisible,80);
});
document.addEventListener('focusout',()=>setTimeout(()=>{
  if(textField())return;editingForm=false;document.body.classList.remove('keyboard-open');world?.resize();
},250));
window.visualViewport?.addEventListener('resize',()=>{if(editingForm){clearTimeout(viewportTimer);viewportTimer=setTimeout(keepInputVisible,80);}});
window.addEventListener('resize',()=>{
  clearTimeout(viewportTimer);viewportTimer=setTimeout(()=>{if(textField())keepInputVisible();else {if(!moving)$('#journey').scrollTop=sections[current].offsetTop;world?.resize();}},100);
},{passive:true});

function showToast(message: string) { $('#toast').textContent = message;$('#toast').classList.add('show');window.setTimeout(()=>$('#toast').classList.remove('show'),3200); }
$('#settings-toggle').addEventListener('click',()=>{const hidden=!$('#settings').hidden;$('#settings').hidden=hidden;$('#settings-toggle').setAttribute('aria-expanded',String(!hidden));});
document.addEventListener('click',e=>{if(!(e.target as Element).closest('#settings, #settings-toggle')){$('#settings').hidden=true;$('#settings-toggle').setAttribute('aria-expanded','false');}});
$('#quality').addEventListener('change',()=>{
  const value = $<HTMLSelectElement>('#quality').value;
  try { localStorage.setItem('wedding-quality',value); } catch { /* No persistence. */ }
  if(value==='2d'||fallback){location.reload();return;}
  world?.setQuality(value);showToast(value==='low'?'Đã bật chế độ nhẹ.':'Đã cập nhật chất lượng hình ảnh.');
});
$('#motion-enable').addEventListener('click',async()=>{
  try {
    if(!('DeviceOrientationEvent' in window)){showToast('Thiết bị này không có cảm biến chuyển động.');return;}
    const deviceOrientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>};
    if(deviceOrientation.requestPermission && await deviceOrientation.requestPermission()!=='granted') {showToast('Bạn chưa cho phép cảm biến chuyển động.');return;}
    if(!('DeviceOrientationEvent' in window)){showToast('Thiết bị này không có cảm biến chuyển động.');return;}
    window.addEventListener('deviceorientation',e=>world?.setPointer(Math.max(-1,Math.min(1,(e.gamma||0)/35)),Math.max(-1,Math.min(1,((e.beta||45)-45)/40))));
    $('#motion-enable').textContent='Đã bật nghiêng theo điện thoại ✓';
  } catch { showToast('Không thể bật cảm biến trên trình duyệt này.'); }
});
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){const x=(e.clientX/innerWidth-.5)*2,y=(e.clientY/innerHeight-.5)*2;world?.setPointer(x,y);document.body.style.setProperty('--pointer-x',String(x));document.body.style.setProperty('--pointer-y',String(y));}},{passive:true});

let photoIndex=0;
const photoDialog=$<HTMLDialogElement>('#photo-dialog');
function setPhoto(index:number){photoIndex=(index+wedding.photos.length)%wedding.photos.length;$<HTMLImageElement>('#photo-large').src=wedding.photos[photoIndex];$<HTMLImageElement>('#photo-large').alt=`Ảnh cưới ${couple} ${photoIndex+1}`;$('#photo-counter').textContent=`${String(photoIndex+1).padStart(2,'0')} / ${String(wedding.photos.length).padStart(2,'0')}`;}
document.querySelectorAll<HTMLElement>('[data-photo]').forEach(b=>b.addEventListener('click',()=>{setPhoto(Number(b.dataset.photo));photoDialog.showModal();}));
$('#photo-prev').addEventListener('click',()=>setPhoto(photoIndex-1));$('#photo-next').addEventListener('click',()=>setPhoto(photoIndex+1));
photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')setPhoto(photoIndex-1);if(e.key==='ArrowRight')setPhoto(photoIndex+1);});
document.querySelectorAll<HTMLDialogElement>('dialog').forEach(d=>{
  d.querySelector('.dialog-close')!.addEventListener('click',()=>d.close());
  d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
});
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
  const gift=wedding.gifts[Number(button.dataset.copy)];
  let copied=false;
  try {
    if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(gift.account);copied=true;}
    else {
      const field=document.createElement('textarea');field.value=gift.account;field.setAttribute('readonly','');field.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(field);field.select();copied=document.execCommand('copy');field.remove();button.focus({preventScroll:true});
    }
  } catch { copied=false; }
  if(copied){const label=button.querySelector('span')!;label.textContent='ĐÃ SAO CHÉP ✓';button.classList.add('copied');showToast(`Đã sao chép tài khoản ${gift.label.toLocaleLowerCase('vi-VN')} ♡`);setTimeout(()=>{label.textContent='SAO CHÉP SỐ TÀI KHOẢN';button.classList.remove('copied');},2400);}
  else showToast(`Số tài khoản ${gift.bank}: ${gift.account}`);
}));
const guests=$<HTMLInputElement>('#guests');
const guestEvent=$<HTMLInputElement>('#guest-event');
$('#guest-minus').addEventListener('click',()=>{if(!guests.disabled)guests.value=String(Math.max(1,Number(guests.value)-1));});
$('#guest-plus').addEventListener('click',()=>{if(!guests.disabled)guests.value=String(Math.min(10,Number(guests.value)+1));});
function updateAttendance(){
  const attending=$<HTMLInputElement>('input[name=attend]:checked').value==='yes';
  $('#rsvp-attending').hidden=!attending;
  guestEvent.disabled=!attending;
  guests.disabled=!attending;
}
document.querySelectorAll<HTMLInputElement>('input[name=attend]').forEach(radio=>radio.addEventListener('change',updateAttendance));
updateAttendance();
let pendingKey='';let lastPayload='';
$('#rsvp-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.currentTarget as HTMLFormElement;
  if(!form.reportValidity())return;
  const data=new FormData(form);
  const name=String(data.get('name')||'').trim();
  if(name.length<2){$('#form-status').textContent='Bạn nhập tên có ít nhất 2 ký tự nhé.';return;}
  const attend=data.get('attend');
  const body=JSON.stringify({
    name, attend, guests: attend==='no'?0:Number(guests.value),
    phone: data.get('phone'), side: data.get('side'), events: data.getAll('events'), message: data.get('message'),
  });
  if(body!==lastPayload){pendingKey=typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');lastPayload=body;}
  const submit=$<HTMLButtonElement>('#submit-rsvp');submit.disabled=true;submit.textContent='ĐANG GỬI LỜI HỒI ĐÁP…';$('#form-status').textContent='';
  try {
    const response=await fetch('/api/rsvp',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':pendingKey},body,signal:AbortSignal.timeout(20000)});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Chưa kết nối được sổ hồi đáp. Bạn thử lại sau nhé.');
    const result=await response.json();
    if(!response.ok||result?.ok!==true)throw new Error(result?.error||'Chưa gửi được xác nhận. Bạn thử lại nhé.');
    $('#form-status').style.color='#d9dfb5';$('#form-status').textContent=data.get('attend')==='yes'?`Đã nhận lời hồi đáp của ${name}. Hẹn gặp bạn ngày vui! ♡`:`Cảm ơn ${name} đã hồi đáp. Chúng mình luôn trân trọng tình cảm của bạn ♡`;
    submit.textContent='ĐÃ GỬI LỜI HỒI ĐÁP ✓';
  } catch (error) {
    $('#form-status').style.color='#f1cfc8';$('#form-status').textContent=error instanceof Error && error.name!=='TimeoutError'?error.message:'Kết nối hơi lâu. Bạn thử gửi lại nhé.';
    submit.disabled=false;submit.innerHTML='GỬI LẠI LỜI HỒI ĐÁP <span>↗</span>';
  }
});
function countdown(){const remaining=Math.max(0,new Date(wedding.date).getTime()-Date.now());const values=[Math.floor(remaining/86400000),Math.floor(remaining/3600000)%24,Math.floor(remaining/60000)%60,Math.floor(remaining/1000)%60];['days','hours','minutes','seconds'].forEach((id,i)=>$('#'+id).textContent=String(values[i]).padStart(2,'0'));}
countdown();const countdownTimer=setInterval(()=>{if(!document.hidden)countdown();},1000);
function loading(n:number){$('#loading-bar').style.width=`${n}%`;$('#loading-percent').textContent=`${Math.round(n)}%`;}
function useFallback(){
  navigation?.progress(1);fallback=true;document.body.classList.add('fallback');
  gsap.ticker.remove(frameTick);world?.dispose();world=null;
  $('#quality-note').textContent=motionQuery.matches?'Thiệp 2D đang bật theo tuỳ chọn giảm chuyển động.':'Bạn đang xem thiệp 2D, chạm để chuyển cảnh.';
}
async function init(){
  loading(12);
  if(motionQuery.matches||quality==='2d')useFallback();
  else {
    try {
      const {createWorld}=await import('./world');loading(45);
      world=await createWorld($<HTMLCanvasElement>('#world'),quality,n=>loading(45+n*.45),()=>{useFallback();setupJourney();showToast('Đã chuyển sang thiệp 2D để tiếp tục xem.');});
      $('#quality-note').textContent=world.low?'Đang tối ưu số hoa, hạt và ánh sáng cho thiết bị.':'Đang ưu tiên hình ảnh sắc nét và chuyển động mượt.';
    } catch(error){console.warn('WebGL unavailable; using complete 2D invitation.',error);useFallback();}
  }
  setupJourney();loading(100);
  await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1000))]);
  $('#loading').classList.add('done');
  if(location.hash){const index=ids.indexOf(location.hash.slice(1));if(index>=0)setTimeout(()=>go(index),100);}
}
function visibility(){world?.setPaused(document.hidden);if(!document.hidden)countdown();}
document.addEventListener('visibilitychange',visibility);
motionQuery.addEventListener('change',e=>{if(e.matches&&!fallback){useFallback();setupJourney();}});
window.addEventListener('pagehide',()=>{if(document.hidden)world?.setPaused(true);});
window.addEventListener('pageshow',()=>{if(!document.hidden)world?.setPaused(false);});
window.addEventListener('beforeunload',()=>{clearInterval(countdownTimer);navigation?.kill();gsap.ticker.remove(frameTick);world?.dispose();});
void init();
const music=new Audio(musicURL);music.preload='none';music.loop=true;music.volume=.55;
let musicWanted=false;
function musicUI(playing:boolean){$('#sound-toggle').classList.toggle('sound-on',playing);$('#sound-toggle').setAttribute('aria-pressed',String(playing));$('#sound-toggle').setAttribute('aria-label',playing?'Tắt nhạc nền':'Bật nhạc nền');}
async function startMusic(){musicWanted=true;try{await music.play();musicUI(true);}catch{musicWanted=false;musicUI(false);showToast('Chạm biểu tượng âm thanh để bật bản nhạc của chúng mình nhé.');}}
$('#sound-toggle').addEventListener('click',()=>{if(musicWanted){musicWanted=false;music.pause();musicUI(false);}else void startMusic();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)music.pause();else if(musicWanted)void music.play().catch(()=>musicUI(false));});
