const $=s=>document.querySelector(s);
const backdrop=$("#modalBackdrop"), modalContent=$("#modalContent"), toast=$("#toast");
let toastTimer;
function notify(msg){toast.textContent=msg;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2300)}
function openModal(html){modalContent.innerHTML=html;backdrop.classList.add("show")}
function closeModal(){backdrop.classList.remove("show")}
$("#closeModal").addEventListener("click",closeModal);
backdrop.addEventListener("click",e=>{if(e.target===backdrop)closeModal()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
document.querySelectorAll(".nav-link[href^='#']").forEach(a=>a.addEventListener("click",()=>{document.querySelectorAll(".nav-link").forEach(n=>n.classList.remove("active"));a.classList.add("active")}));

async function showWall(){
  openModal(`<span class="eyebrow">MEMORY WALL</span><h2>یک یادگاری از امشب</h2>
  <p>پیامت را بنویس تا برای همه بازدیدکنندگان نمایش داده شود. لطفاً اطلاعات شخصی ننویس.</p>
  <input class="field" id="msgName" maxlength="24" placeholder="نام نمایشی (اختیاری)">
  <textarea class="field" id="msgText" rows="3" maxlength="240" placeholder="یک آرزوی قشنگ برای امشب..."></textarea>
  <button class="action-btn" id="saveMsg">ثبت پیام</button>
  <p id="wallStatus" role="status">در حال دریافت پیام‌ها...</p>
  <div class="message-list" id="messageList"></div>`);
  await loadWallMessages();
  $("#saveMsg").onclick = submitWallMessage;
}
async function loadWallMessages(){
  const list=$("#messageList"), status=$("#wallStatus");
  if(!list) return;
  try{
    const response=await fetch("/api/messages");
    if(!response.ok) throw new Error("load");
    const data=await response.json();
    list.innerHTML=data.messages.length
      ? data.messages.map(m=>`<div class="message-item"><small>${escapeHtml(m.name||"مهمان")} · ${escapeHtml(m.date)}</small>${escapeHtml(m.text)}</div>`).join("")
      : '<div class="message-item">هنوز پیامی ثبت نشده؛ اولین نفر باش!</div>';
    status.textContent=`${data.count} پیام ثبت‌شده`;
  }catch{
    status.textContent="دریافت پیام‌ها ممکن نشد. اتصال اینترنت را بررسی و دوباره تلاش کن.";
  }
}
async function submitWallMessage(){
  const text=$("#msgText").value.trim(), name=$("#msgName").value.trim(), button=$("#saveMsg");
  if(!text){notify("اول پیام خودت را بنویس.");return}
  button.disabled=true;
  try{
    const response=await fetch("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,text})});
    const data=await response.json();
    if(!response.ok){notify(data.error||"ثبت پیام انجام نشد.");return}
    await loadWallMessages();
    $("#msgText").value="";
    notify("پیامت برای همه ثبت شد ♥");
  }catch{notify("ارتباط با سرور برقرار نشد.");}
  finally{if($("#saveMsg")) $("#saveMsg").disabled=false;}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
const questions=[
{q:"شب یلدا در تقویم ایرانی با کدام رویداد طبیعی پیوند دارد؟",a:["انقلاب زمستانی","اعتدال بهاری","انقلاب تابستانی","اعتدال پاییزی"],c:0,why:"یلدا هم‌زمان با بلندترین شب سال و آغاز زمستان در نیم‌کره شمالی است."},
{q:"کدام میوه بیشتر نماد شب یلدا شناخته می‌شود؟",a:["انار","موز","نارگیل","آناناس"],c:0,why:"انار به‌خاطر رنگ سرخ و دانه‌های فراوان، از نمادهای شناخته‌شده یلداست."},
{q:"کدام شاعر با فال‌گرفتن در شب یلدا پیوند دارد؟",a:["حافظ","فردوسی","خیام","سعدی"],c:0,why:"خواندن غزل‌های حافظ و گرفتن فال یکی از رسم‌های رایج شب یلداست."},
{q:"یلدا معمولاً در کدام ماه آغاز می‌شود؟",a:["دی","مهر","اسفند","خرداد"],c:0,why:"شب یلدا از شامگاه آخرین روز آذر آغاز می‌شود و به اول دی می‌رسد."}
];
let qi=0,score=0,answered=false;
function challenge(){qi=Math.floor(Math.random()*questions.length);score=0;answered=false;renderQuestion()}
function renderQuestion(){const q=questions[qi];openModal(`<span class="eyebrow">SMART CHALLENGE · پرسش ${qi+1} از ۴</span><h2>چالش یلدایی</h2><div class="question-box">${q.q}</div><div class="answer-list">${q.a.map((a,i)=>`<button class="answer" data-answer="${i}">${["الف","ب","ج","د"][i]}) ${a}</button>`).join("")}</div><p id="feedback">پاسخ درست را انتخاب کن.</p><button class="action-btn" id="nextQuestion" style="display:none">پرسش بعدی</button>`);document.querySelectorAll("[data-answer]").forEach(b=>b.onclick=()=>{if(answered)return;answered=true;const n=+b.dataset.answer;document.querySelectorAll("[data-answer]").forEach(x=>{x.disabled=true;if(+x.dataset.answer===q.c)x.classList.add("correct")});if(n===q.c){score++;b.classList.add("correct");$("#feedback").textContent="آفرین! پاسخ درست بود. "+q.why}else{b.classList.add("wrong");$("#feedback").textContent="این بار نه! "+q.why}$("#nextQuestion").style.display="inline-block"});$("#nextQuestion").onclick=()=>{if(qi===3){openModal(`<span class="eyebrow">CHALLENGE COMPLETED</span><h2>چالش تمام شد!</h2><p>امتیاز تو: <b>${score} از ۴</b></p><p>${score===4?"عالی بود! استاد رسم‌های یلدایی هستی.":score>=2?"خوب بود! چند نکته تازه یاد گرفتی.":"مهم اینه که با هم یاد گرفتیم؛ دوباره امتحان کن."}</p><button class="action-btn" id="again">تلاش دوباره</button>`);$("#again").onclick=challenge}else{qi++;answered=false;renderQuestion()}}}
function games(){openModal(`<span class="eyebrow">GAME ZONE</span><h2>بازی‌های دورهمی</h2><p>یک بازی کوتاه انتخاب کن و جمع را وارد رقابت کن.</p><div class="question-box"><b>🎯 حدس عدد</b><p>یک عدد بین ۱ تا ۲۰ در ذهنم انتخاب کرده‌ام. حدس بزن!</p><input class="field" id="guess" type="number" min="1" max="20" placeholder="عدد مورد نظر"><button class="action-btn" id="guessBtn">ثبت حدس</button><p id="guessResult"></p></div><div class="question-box"><b>⚡ سریع جواب بده</b><p>سه چیزی که رنگ قرمز دارند نام ببر؛ فقط ۱۰ ثانیه فرصت داری! (زمان‌سنج نمایشی)</p><button class="secondary-btn" id="timerBtn">شروع ۱۰ ثانیه</button><b id="timerText"></b></div>`);const secret=1+Math.floor(Math.random()*20);$("#guessBtn").onclick=()=>{const v=+$("#guess").value;$("#guessResult").textContent=!v||v<1||v>20?"یک عدد بین ۱ تا ۲۰ وارد کن.":v===secret?"درست حدس زدی! آفرین 🎉":v<secret?"بزرگ‌تر حدس بزن.":"کوچک‌تر حدس بزن."};$("#timerBtn").onclick=()=>{let t=10;$("#timerText").textContent=" "+t+" ثانیه";const id=setInterval(()=>{t--;$("#timerText").textContent=" "+t+" ثانیه";if(t<=0){clearInterval(id);$("#timerText").textContent=" تمام شد! جواب‌ها را با هم مقایسه کنید."}},1000)}}
function gallery(){openModal(`<span class="eyebrow">SPECIAL GALLERY</span><h2>نمادهای دوست‌داشتنی یلدا</h2><p>چند نماد آشنا از حال‌وهوای این شب.</p><div class="gallery-grid"><div class="gallery-tile">🍉<span>هندوانه</span></div><div class="gallery-tile">🍎<span>انار</span></div><div class="gallery-tile">📖<span>فال حافظ</span></div><div class="gallery-tile">🕯️<span>شمع و روشنایی</span></div><div class="gallery-tile">🌙<span>شب بلند</span></div><div class="gallery-tile">🍵<span>دورهمی گرم</span></div></div>`)}
// Explicit mapping keeps each card action predictable.
document.querySelector('[data-open="gamesModal"]').onclick=games;
document.querySelector('[data-open="challengeModal"]').onclick=challenge;
document.querySelector('[data-open="wallModal"]').onclick=showWall;
document.querySelector('[data-open="galleryModal"]').onclick=gallery;
$("#settingsBtn").onclick=()=>openModal(`<span class="eyebrow">PREFERENCES</span><h2>تنظیمات تجربه</h2><p>پیام‌های دیوار یلدا روی پایگاه داده سرور ذخیره می‌شوند و برای همه بازدیدکنندگان قابل مشاهده‌اند.</p><p>برای حفظ حریم خصوصی، شماره تماس، نشانی، رمز عبور یا اطلاعات شخصی در پیام‌ها ننویس.</p>`);
let muted=false;$("#soundBtn").onclick=()=>{muted=!muted;$("#soundBtn").textContent=muted?"♪":"♫";notify(muted?"صدای رابط خاموش شد.":"صدای رابط روشن شد.")};
