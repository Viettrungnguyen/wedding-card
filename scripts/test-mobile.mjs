import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.WEDDING_TEST_URL||'http://localhost:5173';
const browser=await chromium.launch({executablePath:process.env.WEDDING_CHROME_PATH||undefined,headless:true,args:['--no-sandbox',...(process.env.WEDDING_SOFTWARE_GL?['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']:[])]});
try {
 const context=await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true,permissions:['clipboard-read','clipboard-write']});
 const page=await context.newPage();const errors=[];let submitted=null,audioRequests=0;
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error'&&/THREE|WebGL|shader/i.test(message.text()))errors.push(message.text());});
 page.on('request',request=>{if(request.resourceType()==='media'&&/music.*\.m4a/.test(request.url()))audioRequests++;});
 await page.route('**/api/rsvp',async route=>{submitted=route.request().postDataJSON();await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({ok:true,id:'browser-test-no-message-sent'})});});
 await page.addInitScript(()=>{
  window.__renderProbe={draws:0,frames:[]};
  for(const prototype of [WebGLRenderingContext.prototype,WebGL2RenderingContext.prototype])for(const method of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']){const original=prototype[method];if(!original)continue;prototype[method]=function(...args){window.__renderProbe.draws++;return original.apply(this,args);};}
  const native=requestAnimationFrame;window.requestAnimationFrame=callback=>native(time=>{const before=window.__renderProbe.draws;callback(time);const count=window.__renderProbe.draws-before;if(count)window.__renderProbe.frames.push(count);});
 });
 await page.goto(url);await page.locator('#loading.done').waitFor({state:'attached',timeout:45000});
 assert.equal(await page.locator('#quality').inputValue(),'high');assert.equal(await page.evaluate(()=>document.body.classList.contains('fallback')),false);
 await page.waitForFunction(()=>window.__renderProbe.frames.length>=12,{timeout:45000});
 const draws=await page.evaluate(()=>{const frames=window.__renderProbe.frames.slice(-10);return frames.reduce((a,b)=>a+b,0)/frames.length;});assert.ok(draws<=40);
 assert.equal(audioRequests,0);await page.mouse.wheel(0,1800);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>scrollY),0);
 await page.locator('.hero-names').tap();assert.equal(await page.locator('#chapter-current').textContent(),'01');assert.equal(audioRequests,0);
 const settled=()=>page.waitForFunction(()=>document.body.dataset.transitioning!=='true',null,{timeout:10000});
 await page.locator('#envelope-open').tap();await settled();
 await page.waitForFunction(()=>document.querySelector('#sound-toggle').getAttribute('aria-pressed')==='true',null,{timeout:15000});
 assert.equal(await page.locator('#chapter-current').textContent(),'02');
 assert.ok(await page.locator('#journey').evaluate(el=>el.scrollTop)>600,'Tap navigation must scroll the page downward');
 await page.locator('#gap-go .eyebrow').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'03','Tapping noninteractive scene content advances exactly once');
 await page.locator('#scroll-cue').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'04');
 await page.locator('#scroll-cue').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'05');
 assert.equal(await page.locator('#gallery-current').textContent(),'01');
 await page.mouse.wheel(0,2200);await page.waitForTimeout(200);assert.equal(await page.locator('#gallery-current').textContent(),'01','Wheel must not navigate scenes');
 const cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:450}]});
 for(let step=1;step<=5;step++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:150,y:450-step*50}]});await page.waitForTimeout(20);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(250);
 assert.equal(await page.locator('#gallery-current').textContent(),'01','Dragging must not become an accidental next-scene tap');await cdp.detach();
 await page.locator('#gallery-view').tap();assert.equal(await page.locator('#photo-dialog').evaluate(el=>el.open),true);assert.equal(await page.locator('#gallery-current').textContent(),'01');
 await page.locator('#photo-next').tap();assert.match(await page.locator('#photo-counter').textContent(),/02 \/ 07/);await page.locator('#photo-dialog .dialog-close').tap();
 for(let photo=2;photo<=7;photo++){await page.locator('#scroll-cue').tap();await settled();assert.equal(await page.locator('#gallery-current').textContent(),String(photo).padStart(2,'0'));assert.equal(await page.locator('#chapter-current').textContent(),'05');}
 await page.locator('#previous-scene').tap();await settled();assert.equal(await page.locator('#gallery-current').textContent(),'06');
 await page.locator('#scroll-cue').tap();await settled();await page.locator('#scroll-cue').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'06');
 const events=await page.locator('.event-grid').textContent();for(const text of ['09:00','Chủ Nhật','17.01.2027','10 tháng Chạp','Xóm Chùa, Hòa Ngãi, Liêm Hà, Ninh Bình','Thôn Triệu Xá, TDP 8 Liêm Tuyền, Ninh Bình','Giờ đón khách sẽ được cập nhật'])assert.ok(events.includes(text));assert.equal(await page.locator('.event-grid .event-date').count(),2);
 await page.locator('#scroll-cue').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'07');
 await page.locator('#guest-name').tap();await page.keyboard.type('Nguyen ');await page.setViewportSize({width:360,height:420});await page.waitForTimeout(500);await page.keyboard.type('Van An');
 const input=await page.locator('#guest-name').evaluate(el=>({value:el.value,focused:document.activeElement===el,inert:el.closest('.chapter').inert,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,fontSize:parseFloat(getComputedStyle(el).fontSize),height:innerHeight}));
 assert.equal(input.value,'Nguyen Van An');assert.equal(input.focused,true);assert.equal(input.inert,false);assert.ok(input.top>=0&&input.bottom<=input.height);assert.ok(input.fontSize>=16);
 await page.locator('#guest-name').fill('Nguyễn Văn An');
 await page.locator('#guest-side').selectOption('Nhà Gái');
 const phone=page.locator('#guest-phone');
 assert.equal(await phone.evaluate(el=>el.validity.valueMissing),true);
 await phone.fill('0901234567');
 assert.equal(await phone.evaluate(el=>el.validity.valid),true);
 await page.locator('input[name=attend][value=no]').check();assert.equal(await page.locator('#rsvp-attending').isVisible(),false);
 await page.locator('input[name=attend][value=yes]').check();assert.equal(await page.locator('#rsvp-attending').isVisible(),true);
 assert.equal(await page.getByText('LỄ BẠN SẼ THAM DỰ',{exact:true}).count(),0);
 await page.locator('#guest-plus').tap();assert.equal(await page.locator('#guests').inputValue(),'2');
 assert.equal(await page.locator('#rsvp-form textarea').count(),0);
 assert.equal(await page.locator('#chapter-current').textContent(),'07');
 await page.locator('#submit-rsvp').tap();await page.waitForFunction(()=>document.querySelector('#form-status').textContent.includes('Đã nhận lời hồi đáp'));
 assert.deepEqual(submitted,{
  name:'Nguyễn Văn An',attend:'yes',guests:2,phone:'0901234567',side:'Nhà Gái',
 });assert.equal(await page.locator('#chapter-current').textContent(),'07');
 await page.setViewportSize({width:360,height:740});await page.waitForTimeout(250);
 await page.locator('[data-copy="0"]').tap();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'1027939562');assert.equal(await page.locator('#chapter-current').textContent(),'07');
 const endNote=await page.locator('#journey-end-note').boundingBox();await page.touchscreen.tap(endNote.x+endNote.width/2,endNote.y+endNote.height/2);
 assert.equal(await page.locator('#chapter-current').textContent(),'07','The end must never wrap automatically to the opening');
 assert.equal(await page.locator('#scroll-cue').isVisible(),false);
 assert.deepEqual(await page.locator('.gift-person h4').allTextContents(),['Việt Trung','Thu Lợi']);assert.deepEqual(await page.locator('.account-number').allTextContents(),['1027939562','1067221550']);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.locator('.back-to-start').tap();await settled();assert.equal(await page.locator('#chapter-current').textContent(),'01');assert.equal(await page.locator('#journey').evaluate(el=>Math.round(el.scrollTop)),0,'Return to the start requires the explicit Back button');
 console.log(`PASS: ${draws.toFixed(1)} draws/frame; tap-only scenes; seven gallery photos and back; wheel/swipe cannot skip; controls/lightbox; keyboard and Vietnamese form; mocked RSVP submit; exact bank copy.`);
 // The same navigation works with reduced motion and the full 2D fallback.
 const reduced=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await reduced.goto(url);await reduced.locator('#loading.done').waitFor({state:'attached'});assert.equal(await reduced.evaluate(()=>document.body.classList.contains('fallback')),true);
 await reduced.locator('.open-letter').tap();assert.equal(await reduced.locator('#chapter-current').textContent(),'02');
 await reduced.locator('.chapter-nav [data-go="4"]').tap();assert.equal(await reduced.locator('#gallery-current').textContent(),'01');
 await reduced.locator('#scroll-cue').tap();assert.equal(await reduced.locator('#gallery-current').textContent(),'02');
 assert.equal(await reduced.locator('.fallback-gallery .is-current-photo').count(),1);
 console.log('PASS: reduced-motion 2D fallback uses the same tap navigation.');
}finally{await browser.close();}
