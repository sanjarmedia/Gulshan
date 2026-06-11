/* ================= FoodRate SPA ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const API = async (path, opts = {}) => {
  const headers = { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) };
  const res = await fetch('/api' + path, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Server xatosi');
  return data;
};

const CRIT = [
  { code:'taste',   name:'Taom sifati', w:30 },
  { code:'service', name:'Xizmat',      w:25 },
  { code:'ambiance',name:'Muhit',       w:20 },
  { code:'value',   name:'Narx-sifat',  w:15 },
  { code:'hygiene', name:'Gigiyena',    w:10 },
];
const ROLE_UZ = { user:'foydalanuvchi', owner:'korxona egasi', admin:'administrator' };

/* ---- brendga mos SVG ikonkalar (stroke = currentColor) ---- */
const I = (p, extra='') => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}${extra}</svg>`;
const ICONS = {
  stats:   I('<path d="M4 19V11"/><path d="M10 19V5"/><path d="M16 19v-6"/><path d="M22 19H2"/>','<circle cx="16" cy="8" r="2.2" fill="currentColor" stroke="none"/>'),
  reviews: I('<path d="M21 12a8 8 0 0 1-8 8H4l1.6-3.2A8 8 0 1 1 21 12Z"/><path d="M9 11h6"/><path d="M9 14.5h3.5"/>'),
  users:   I('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5S13.7 16 14.5 19"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16 14.8c2 .2 3.6 1.4 4.3 3.7"/>'),
  rests:   I('<path d="M5 3v7"/><path d="M8 3v7"/><path d="M6.5 10v11"/><path d="M5 3c0 4 3 4 3 0"/><path d="M15.5 3c-1.8 0-3 2.2-3 5 0 2.2 1 3.4 2.2 3.8L14.5 21h2l-.2-9.2c1.2-.4 2.2-1.6 2.2-3.8 0-2.8-1.2-5-3-5Z"/>'),
  staff:   I('<path d="M7.5 9.5A4.5 4.5 0 0 1 12 5a4.5 4.5 0 0 1 4.5 4.5"/><path d="M6 9.5a3 3 0 1 1 .5-5.96A4.98 4.98 0 0 1 12 2c2.2 0 4.1.9 5.5 1.54A3 3 0 1 1 18 9.5"/><path d="M7 9.5V15h10V9.5"/><path d="M7 15v3.5h10V15"/><path d="M10 12v1.5"/><path d="M14 12v1.5"/>'),
  branch:  I('<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 8.5v7"/><path d="M8.2 6.8c4 1 7 2.2 7.3 4.2"/><path d="M8.2 17.2c4-1 7-2.2 7.3-4.2"/>'),
  profile: I('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>'),
  home:    I('<path d="M3.5 10.5 12 3l8.5 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>'),
  logout:  I('<path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7"/><path d="M17 8.5 20.5 12 17 15.5"/><path d="M20 12h-9"/>'),
  burger:  I('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  star:    I('<path d="m12 3.5 2.5 5.2 5.7.7-4.2 4 1.1 5.6L12 16.3 6.9 19l1.1-5.6-4.2-4 5.7-.7Z"/>'),
  check:   I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  pin:     I('<path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.3"/>'),
  phone:   I('<path d="M6 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7 2 2 0 0 1 6 3.5Z"/>'),
};

const state = {
  token: localStorage.getItem('fr_token') || null,
  user: JSON.parse(localStorage.getItem('fr_user') || 'null'),
  cats: [], list: [], q:'', cat:'', sort:'rating',
  receiptQR: null, logoData: undefined,
  collapsed: localStorage.getItem('fr_sb') === '1',
};

function setAuth(token, user){
  state.token = token; state.user = user;
  if (token) { localStorage.setItem('fr_token', token); localStorage.setItem('fr_user', JSON.stringify(user)); }
  else { localStorage.removeItem('fr_token'); localStorage.removeItem('fr_user'); }
}
const logoEl = (r, cls='') => r.logo
  ? `<img class="logo ${cls}" src="${r.logo}" alt="">`
  : `<div class="logoph ${cls}">${esc((r.name||'?')[0].toUpperCase())}</div>`;

/* ================= LAYOUT QOBIQLARI ================= */
function shellClient(inner){
  $('#root').innerHTML = `
  <header><div class="wrap bar">
    <div class="brand" onclick="location.hash?go(''):location.href='/'">Food<b>Rate</b><span class="dot"></span></div>
    <div class="spacer"></div>
    <span class="who" id="who"></span>
    <button class="btn small" id="panelBtn" style="display:none"></button>
    <button class="btn small" id="authBtn"></button>
  </div></header>
  <main class="wrap" id="app">${inner || ''}</main>
  <footer class="wrap">
    <span>FoodRate — diplom loyihasi, TATU · Kurbonova G.Y. · 2026</span>
    <span>5 mezon · halol reyting · chek bilan tasdiqlash</span>
  </footer>`;
  $('#who').textContent = state.user ? `${state.user.name} · ${ROLE_UZ[state.user.role]}` : '';
  const b = $('#authBtn');
  b.textContent = state.user ? 'Chiqish' : 'Kirish';
  b.onclick = state.user ? () => { setAuth(null, null); go(''); } : () => goLogin();
  const p = $('#panelBtn');
  if (state.user?.role === 'admin') { p.style.display=''; p.textContent='Boshqaruv'; p.onclick=()=>go('admin/stats'); }
  else if (state.user?.role === 'owner') { p.style.display=''; p.textContent='Kabinet'; p.onclick=()=>go('owner/dash'); }
}

/* ================= LOGIN SAHIFASI ================= */
function viewLogin(mode='login'){
  document.title = 'FoodRate — kirish';
  $('#root').innerHTML = `
  <div class="loginpage">
    <div class="lp-art">
      <a class="brand" href="/">Food<b>Rate</b><span class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--saffron);margin-left:3px"></span></a>
      <div>
        <h2>Sizning bahoyingiz —<br>kimningdir <em>to‘g‘ri tanlovi</em>.</h2>
        <p class="quote">5 mezon bo‘yicha halol baholang, chek bilan tasdiqlang va shahardagi eng yaxshi joylarni birga aniqlaylik.</p>
      </div>
      <div style="font-size:12.5px;color:rgba(255,253,248,.45)">TATU diplom loyihasi · 2026</div>
    </div>
    <div class="lp-form"><div class="lp-box">
      <h1>${mode==='login'?'Xush kelibsiz!':'Hisob yaratish'}</h1>
      <div class="sub">${mode==='login'?'Davom etish uchun hisobingizga kiring':'Bir daqiqada ro‘yxatdan o‘ting va baholashni boshlang'}</div>
      ${mode==='register'?'<div class="field"><label>Ism-familiya</label><input id="f_name" placeholder="Gulshan Kurbonova"></div>':''}
      <div class="field"><label>Email</label><input id="f_email" type="email" placeholder="siz@misol.uz"></div>
      <div class="field"><label>Parol</label><input id="f_pass" type="password" placeholder="••••••"></div>
      <div class="err" id="f_err"></div>
      <button class="btn primary" id="f_go">${mode==='login'?'Kirish':'Ro‘yxatdan o‘tish'}</button>
      <div class="switch">${mode==='login'
        ? 'Hisobingiz yo‘qmi? <a id="swA">Ro‘yxatdan o‘ting</a>'
        : 'Hisobingiz bormi? <a id="swA">Kiring</a>'}</div>
      <div class="switch" style="margin-top:8px"><a onclick="history.pushState(null,'','/app');route()">← Platformaga mehmon sifatida</a></div>
      <div class="demo">Sinov hisoblari (bosing):
        <code onclick="fillDemo('admin@foodrate.uz','admin123')">admin</code>
        <code onclick="fillDemo('owner@foodrate.uz','owner123')">korxona egasi</code>
        <code onclick="fillDemo('gulshan@foodrate.uz','user123')">foydalanuvchi</code>
      </div>
    </div></div>
  </div>`;
  $('#swA').onclick = () => viewLogin(mode==='login'?'register':'login');
  const submit = async () => {
    try{
      const body = { email: $('#f_email').value, password: $('#f_pass').value };
      if (mode==='register') body.name = $('#f_name').value;
      const d = await API('/auth/' + (mode==='login'?'login':'register'), { method:'POST', body });
      setAuth(d.token, d.user);
      const dest = d.user.role==='admin' ? '#/admin/stats' : d.user.role==='owner' ? '#/owner/dash' : '';
      history.replaceState(null,'','/app' + dest);
      route();
    } catch(e){ $('#f_err').textContent = e.message; }
  };
  $('#f_go').onclick = submit;
  $('#f_pass').onkeydown = e => { if (e.key==='Enter') submit(); };
}
function fillDemo(e,p){ $('#f_email').value=e; $('#f_pass').value=p; }
function goLogin(){ history.pushState(null,'','/app/login'); route(); }

/* ================= MIJOZ: RO'YXAT ================= */
async function viewList(){
  document.title = 'FoodRate — platforma';
  shellClient(`
    <section class="hero">
      <h1>Qayerda ovqatlanishni <em>raqamlar</em> aytadi</h1>
      <p>Har bir korxona besh mezon bo‘yicha baholanadi — taom, xizmat, muhit, narx-sifat va gigiyena.</p>
    </section>
    <div class="controls">
      <input id="q" placeholder="Korxona yoki manzil bo‘yicha qidirish…" value="${esc(state.q)}">
      <select id="cat"><option value="">Barcha turlar</option>${state.cats.map(c=>`<option value="${c.id}" ${state.cat==c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
      <select id="sort">
        <option value="rating" ${state.sort=='rating'?'selected':''}>Reyting bo‘yicha</option>
        <option value="reviews" ${state.sort=='reviews'?'selected':''}>Sharhlar soni</option>
        <option value="new" ${state.sort=='new'?'selected':''}>Yangilari</option>
      </select>
    </div>
    <div class="grid" id="grid"><div class="empty">Yuklanmoqda…</div></div>`);
  $('#q').oninput = e => { state.q = e.target.value; debounce(loadList); };
  $('#cat').onchange = e => { state.cat = e.target.value; loadList(); };
  $('#sort').onchange = e => { state.sort = e.target.value; loadList(); };
  await loadList();
}
let _t; const debounce = fn => { clearTimeout(_t); _t = setTimeout(fn, 350); };

async function loadList(){
  const grid = $('#grid'); if (!grid) return;
  try{
    const ps = new URLSearchParams();
    if (state.q) ps.set('q', state.q);
    if (state.cat) ps.set('category', state.cat);
    ps.set('sort', state.sort);
    state.list = await API('/restaurants?' + ps);
    grid.innerHTML = state.list.length ? state.list.map(r => `
      <article class="card" onclick="go('r/${r.id}')">
        <div class="top">
          <div class="idrow">${logoEl(r)}<div><h3>${esc(r.name)}</h3><div class="cat">${esc(r.category||'')}</div></div></div>
          <div class="score">${r.review_count ? r.rating : '—'}<small>${r.review_count} sharh</small></div>
        </div>
        <div class="wbar">${CRIT.map((c,i)=>`<div class="w${i+1}" style="flex:${c.w};--p:${r.review_count?Math.round(r.raw_avg*10):0}"></div>`).join('')}</div>
        <div class="addr">${esc(r.address||'')}</div>
        <div class="meta"><span>${esc(r.city)}</span><span>${r.avg_price ? '≈ '+Number(r.avg_price).toLocaleString('uz')+' so‘m' : ''}</span></div>
      </article>`).join('')
      : '<div class="empty">Hech narsa topilmadi. Qidiruvni o‘zgartirib ko‘ring.</div>';
  } catch(e){ grid.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

/* ================= MIJOZ: TAFSILOT ================= */
async function viewDetail(id){
  shellClient('<div class="empty">Yuklanmoqda…</div>');
  let r;
  try { r = await API('/restaurants/' + id); }
  catch(e){ $('#app').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  document.title = r.name + ' — FoodRate';
  const canReply = state.user && (state.user.role==='admin' || state.user.role==='owner');

  $('#app').innerHTML = `
    <button class="back" onclick="go('')">← Barcha korxonalar</button>
    <div class="detail-head">
      <div class="dh-id">
        ${logoEl(r)}
        <div>
          <h1>${esc(r.name)}</h1>
          <div class="tags">
            <span>${esc(r.category||'')}</span><span>·</span><span>${esc(r.address||'')}</span>
            ${r.avg_price?`<span>·</span><span>≈ ${Number(r.avg_price).toLocaleString('uz')} so‘m</span>`:''}
          </div>
          <p class="desc">${esc(r.description||'')}</p>
        </div>
      </div>
      <div class="bigscore">
        <div class="n">${r.review_count ? r.rating : '—'}</div>
        <div class="c">Halol reyting · ${r.review_count} sharh<br>oddiy o‘rtacha: ${r.review_count ? r.raw_avg : '—'}</div>
      </div>
    </div>

    ${r.branches && r.branches.length ? `
    <div class="panel">
      <h2>Filiallar <small style="font-weight:400;color:var(--muted)">${r.branches.length} ta</small></h2>
      <div class="brgrid">
        ${r.branches.map(b=>`
          <div class="brcard">
            <b>${esc(b.name)}</b>
            ${b.address?`<span>${ICONS.pin} ${esc(b.address)}</span>`:''}
            ${b.phone?`<span>${ICONS.phone} ${esc(b.phone)}</span>`:''}
          </div>`).join('')}
      </div>
    </div>` : ''}

    <div class="panel">
      <h2>Mezonlar bo‘yicha taqsimot</h2>
      ${r.breakdown.length ? r.breakdown.map(b=>`
        <div class="brow">
          <div class="lbl"><b>${esc(b.name)}</b><small>vazn ${Math.round(b.weight*100)}%</small></div>
          <div class="track"><div class="fill" style="width:${b.avg_score*10}%"></div></div>
          <div class="val">${b.avg_score}</div>
        </div>`).join('')
      : '<div class="empty" style="padding:14px 0">Hali baholar yo‘q — birinchi bo‘ling!</div>'}
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <h2 style="margin:0">Sharhlar</h2>
        <button class="btn primary small" id="rateBtn">Baho berish</button>
      </div>
      ${r.reviews.length ? r.reviews.map(v=>`
        <div class="review">
          <div class="rhead"><span class="a">${esc(v.author)}${v.branch?` <span class="chip">${esc(v.branch)}</span>`:''}${v.verified?'<span class="vbadge">✓ Chek bilan tasdiqlangan</span>':''}</span><span class="s">${v.weighted_score}</span></div>
          <div class="rdate">${new Date(v.created_at).toLocaleDateString('uz-UZ')}</div>
          <p class="rtext">${esc(v.text)}</p>
          <div class="chips">${v.scores.map(s=>{
            const c = CRIT.find(c=>c.code===s.code);
            return `<span class="chip">${c?c.name:s.code}: <b>${s.score}</b></span>`;}).join('')}</div>
          ${v.owner_reply ? `<div class="reply"><b>Korxona javobi</b>${esc(v.owner_reply)}</div>` : ''}
          ${canReply && !v.owner_reply ? `
            <div class="replybox">
              <input placeholder="Mijozga javob yozing…" id="rep${v.id}">
              <button class="btn small" onclick="sendReply(${v.id}, ${r.id})">Yuborish</button>
            </div>` : ''}
        </div>`).join('')
      : '<div class="empty" style="padding:16px 0">Hozircha sharhlar yo‘q.</div>'}
    </div>`;
  $('#rateBtn').onclick = () => state.user ? openReview(r) : goLogin();
}

async function sendReply(reviewId, restId){
  const inp = $('#rep' + reviewId);
  if (!inp.value.trim()) return;
  try { await API(`/reviews/${reviewId}/reply`, { method:'POST', body:{ reply: inp.value } }); viewDetail(restId); }
  catch(e){ alert(e.message); }
}

/* ================= MODAL: BAHO + CHEK ================= */
function closeModal(){ $('#modalRoot').innerHTML = ''; }
function modal(html){
  $('#modalRoot').innerHTML = `<div class="overlay" onclick="if(event.target===this)closeModal()"><div class="modal">${html}</div></div>`;
}

function openReview(r){
  state.receiptQR = null;
  modal(`
    <h2>Baho berish — ${esc(r.name)}</h2>
    ${r.branches && r.branches.length ? `
    <div class="field"><label>Qaysi filialda bo‘ldingiz?</label>
      <select id="f_branch"><option value="">Filial tanlanmagan</option>
        ${r.branches.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}
      </select></div>` : ''}
    ${CRIT.map(c=>`
      <div class="slider-row">
        <span>${c.name} <small>(${c.w}%)</small></span>
        <input type="range" min="1" max="10" value="8" id="s_${c.code}" oninput="liveScore()">
        <b id="v_${c.code}">8</b>
      </div>`).join('')}
    <div class="live">Vaznli yakuniy ball<b id="liveW">8.00</b></div>
    <div class="field"><label>Sharhingiz</label><textarea id="f_text" placeholder="Tajribangizni yozing (kamida 10 belgi)…"></textarea></div>
    <div class="field">
      <label>Chek bilan tasdiqlash <small style="font-weight:400;color:var(--muted)">(ixtiyoriy)</small></label>
      <div class="qrzone" id="qrZone" onclick="document.getElementById('f_receipt').click()">
        📷 Chekdagi QR kod suratini yuklang — sharhingiz «tasdiqlangan» belgisini oladi
      </div>
      <input type="file" id="f_receipt" accept="image/*" style="display:none" onchange="scanReceipt(this)">
    </div>
    <div class="err" id="f_err"></div>
    <div class="mrow">
      <button class="btn" onclick="closeModal()">Bekor qilish</button>
      <button class="btn primary" id="f_send">Yuborish</button>
    </div>`);
  liveScore();
  $('#f_send').onclick = async () => {
    try{
      const scores = {}; CRIT.forEach(c => scores[c.code] = +$('#s_'+c.code).value);
      const bSel = $('#f_branch');
      await API('/reviews', { method:'POST', body:{ restaurant_id: r.id, text: $('#f_text').value, scores, receipt_qr: state.receiptQR, branch_id: bSel ? +bSel.value || null : null } });
      closeModal(); viewDetail(r.id);
    } catch(e){ $('#f_err').textContent = e.message; }
  };
}
function liveScore(){
  let w = 0;
  CRIT.forEach(c => { const v = +$('#s_'+c.code).value; $('#v_'+c.code).textContent = v; w += v * c.w/100; });
  $('#liveW').textContent = w.toFixed(2);
}
async function scanReceipt(input){
  const zone = $('#qrZone');
  const file = input.files && input.files[0];
  if (!file) return;
  zone.className = 'qrzone';
  zone.textContent = 'Skanerlangmoqda…';
  try{
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    let qr = null;
    for (const scale of [1, 0.6, 0.35]) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(200, img.width * scale);
      cv.height = Math.max(200, img.height * scale);
      const cx = cv.getContext('2d');
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      const d = cx.getImageData(0, 0, cv.width, cv.height);
      qr = jsQR(d.data, cv.width, cv.height);
      if (qr) break;
    }
    URL.revokeObjectURL(img.src);
    if (qr && qr.data) {
      state.receiptQR = qr.data;
      zone.className = 'qrzone ok';
      zone.textContent = '✓ Chek aniqlandi — sharh tasdiqlangan bo‘ladi';
    } else {
      state.receiptQR = null;
      zone.className = 'qrzone bad';
      zone.textContent = 'QR topilmadi. Chekning QR qismini yaqinroq va yorug‘ joyda suratga oling';
    }
  } catch(e){
    zone.className = 'qrzone bad';
    zone.textContent = 'Rasmni o‘qib bo‘lmadi, boshqa surat tanlang';
  }
}

/* ================= DASHBOARD QOBIG'I ================= */
const NAV = {
  admin: [
    { id:'stats',   ic:ICONS.stats,   t:'Statistika' },
    { id:'reviews', ic:ICONS.reviews, t:'Moderatsiya' },
    { id:'users',   ic:ICONS.users,   t:'Foydalanuvchilar' },
    { id:'rests',   ic:ICONS.rests,   t:'Korxonalar' },
    { id:'staff',   ic:ICONS.staff,   t:'Xodimlar' },
    { id:'profile', ic:ICONS.profile, t:'Profil sozlamalari' },
  ],
  owner: [
    { id:'dash',    ic:ICONS.stats,   t:'Dashboard' },
    { id:'rests',   ic:ICONS.rests,   t:'Korxonalarim' },
    { id:'reviews', ic:ICONS.reviews, t:'Sharhlar' },
    { id:'staff',   ic:ICONS.staff,   t:'Xodimlar' },
    { id:'profile', ic:ICONS.profile, t:'Profil sozlamalari' },
  ],
};
const TITLES = {
  stats:['Statistika','Platformaning umumiy ko‘rsatkichlari'],
  reviews:['Sharhlar','Moderatsiya va mijozlar fikri'],
  users:['Foydalanuvchilar','Rollarni boshqarish'],
  rests:['Korxonalar','Tahrirlash, logo va boshqaruv'],
  staff:['Xodimlar','Jamoangizni boshqaring'],
  profile:['Profil sozlamalari','Ism va parolni yangilash'],
  dash:['Dashboard','Korxonalaringizning umumiy holati'],
};

function shellDash(role, section, inner){
  const nav = NAV[role];
  const [title, sub] = TITLES[section] || ['',''];
  document.title = title + ' — FoodRate';
  $('#root').innerHTML = `
  <div class="dash ${state.collapsed?'collapsed':''}" id="dash">
    <aside class="sidebar">
      <a class="brand" href="/app"><span style="color:var(--saffron)">F</span><span class="tx">ood<b>Rate</b></span></a>
      <nav class="snav">
        ${nav.map(n=>`<button class="sitem ${n.id===section?'active':''}" onclick="go('${role}/${n.id}')"><span class="ic">${n.ic}</span><span class="tx">${n.t}</span></button>`).join('')}
        <button class="sitem" onclick="go('')"><span class="ic">${ICONS.home}</span><span class="tx">Platformaga qaytish</span></button>
      </nav>
      <div class="sfoot">
        <div class="sprofile">
          <div class="av">${esc((state.user.name||'?')[0].toUpperCase())}</div>
          <div class="meta2"><div class="nm">${esc(state.user.name)}</div><div class="rl">${ROLE_UZ[state.user.role]}</div></div>
        </div>
        <button class="sitem" onclick="setAuth(null,null);history.pushState(null,'','/app/login');route()"><span class="ic">${ICONS.logout}</span><span class="tx">Chiqish</span></button>
      </div>
    </aside>
    <div class="dmain">
      <div class="dtop">
        <button class="burger" onclick="toggleSidebar()" aria-label="Yon panelni ochish/yopish">${ICONS.burger}</button>
        <h1>${title}</h1>
        <div class="sub">${sub}</div>
      </div>
      <div id="dbody">${inner || '<div class="empty">Yuklanmoqda…</div>'}</div>
    </div>
  </div>`;
}
function toggleSidebar(){
  const d = $('#dash');
  if (matchMedia('(max-width:760px)').matches) { d.classList.toggle('mopen'); return; }
  state.collapsed = !state.collapsed;
  localStorage.setItem('fr_sb', state.collapsed ? '1' : '0');
  d.classList.toggle('collapsed', state.collapsed);
}

/* ================= SVG DIAGRAMMALAR ================= */
function chartLine(daily){
  if (!daily || !daily.length) return '<div class="empty" style="padding:20px 0">Ma’lumot yo‘q</div>';
  const W=560, H=150, P=26;
  const max = Math.max(1, ...daily.map(d=>d.n));
  const xs = i => P + i * (W - 2*P) / (daily.length - 1);
  const ys = n => H - P - n * (H - 2*P) / max;
  const pts = daily.map((d,i)=>[xs(i), ys(d.n)]);
  const line = pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const area = line + ` L${xs(daily.length-1)} ${H-P} L${xs(0)} ${H-P} Z`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Sharhlar dinamikasi">
    <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E9A13B" stop-opacity=".45"/>
      <stop offset="1" stop-color="#E9A13B" stop-opacity="0"/></linearGradient></defs>
    ${[0.25,0.5,0.75,1].map(t=>`<line x1="${P}" x2="${W-P}" y1="${(H-P)-(H-2*P)*t}" y2="${(H-P)-(H-2*P)*t}" stroke="#E8DFD3" stroke-dasharray="3 4"/>`).join('')}
    <path d="${area}" fill="url(#ag)"/>
    <path d="${line}" fill="none" stroke="#8E1F2F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="#FFFDF8" stroke="#8E1F2F" stroke-width="2"><title>${daily[i].day}: ${daily[i].n} ta</title></circle>`).join('')}
    ${daily.map((d,i)=> i%2===0 ? `<text x="${xs(i)}" y="${H-6}" font-size="9.5" fill="#6E635A" text-anchor="middle" font-family="Inter">${d.day}</text>` : '').join('')}
    <text x="${P-6}" y="${ys(max)+3}" font-size="9.5" fill="#6E635A" text-anchor="end" font-family="Inter">${max}</text>
  </svg>`;
}
function chartBars(dist){
  const buckets = Array.from({length:9}, (_,i)=>({ label:(i+1)+'–'+(i+2), n:0 }));
  (dist||[]).forEach(d=>{ if (d.bucket>=1 && d.bucket<=9) buckets[d.bucket-1].n = d.n; });
  const max = Math.max(1, ...buckets.map(b=>b.n));
  const W=560, H=150, P=24, bw=(W-2*P)/9;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Ballar taqsimoti">
    ${buckets.map((b,i)=>{
      const h = b.n/max*(H-2*P-12);
      const x = P + i*bw + 5, y = H-P-h;
      const col = i>=7 ? '#5E7B4D' : i>=5 ? '#E9A13B' : i>=3 ? '#B5542C' : '#8E1F2F';
      return `<rect x="${x}" y="${y}" width="${bw-10}" height="${Math.max(h,2)}" rx="6" fill="${col}" opacity="${b.n?1:.18}"><title>${b.label} ball: ${b.n} ta sharh</title></rect>
        ${b.n?`<text x="${x+(bw-10)/2}" y="${y-5}" font-size="10" fill="#221C16" text-anchor="middle" font-family="Inter" font-weight="600">${b.n}</text>`:''}
        <text x="${x+(bw-10)/2}" y="${H-8}" font-size="9" fill="#6E635A" text-anchor="middle" font-family="Inter">${b.label}</text>`;
    }).join('')}
  </svg>`;
}
function chartDonut(verified){
  let yes=0, no=0;
  (verified||[]).forEach(v=>{ if (v.verified) yes=v.n; else no=v.n; });
  const total = yes+no;
  if (!total) return '<div class="empty" style="padding:20px 0">Ma’lumot yo‘q</div>';
  const R=52, CX=70, CY=70, CIRC=2*Math.PI*R;
  const yfrac = yes/total;
  return `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
    <svg viewBox="0 0 140 140" style="width:128px;height:128px;flex:none" role="img" aria-label="Tasdiqlangan sharhlar ulushi">
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#E8DFD3" stroke-width="17"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#5E7B4D" stroke-width="17"
        stroke-dasharray="${(yfrac*CIRC).toFixed(1)} ${CIRC}" stroke-linecap="round"
        transform="rotate(-90 ${CX} ${CY})"/>
      <text x="${CX}" y="${CY-2}" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="26" fill="#221C16">${Math.round(yfrac*100)}%</text>
      <text x="${CX}" y="${CY+16}" text-anchor="middle" font-family="Inter" font-size="9.5" fill="#6E635A">chek bilan</text>
    </svg>
    <div style="font-size:13.5px;display:grid;gap:6px">
      <span><i style="display:inline-block;width:11px;height:11px;border-radius:3px;background:#5E7B4D;margin-right:7px;vertical-align:-1px"></i>Chek bilan tasdiqlangan — <b>${yes}</b></span>
      <span><i style="display:inline-block;width:11px;height:11px;border-radius:3px;background:#E8DFD3;margin-right:7px;vertical-align:-1px"></i>Oddiy sharhlar — <b>${no}</b></span>
    </div>
  </div>`;
}
function chartsBlockHTML(){
  return `<div class="chartgrid">
    <div class="panel"><h2>Sharhlar dinamikasi <small class="chsub">so‘nggi 14 kun</small></h2><div id="chLine"><div class="empty" style="padding:18px 0">Yuklanmoqda…</div></div></div>
    <div class="panel"><h2>Ballar taqsimoti</h2><div id="chBars"><div class="empty" style="padding:18px 0">Yuklanmoqda…</div></div></div>
    <div class="panel"><h2>Ishonch darajasi</h2><div id="chDonut"><div class="empty" style="padding:18px 0">Yuklanmoqda…</div></div></div>
  </div>`;
}
async function fillCharts(endpoint){
  try{
    const d = await API(endpoint);
    $('#chLine').innerHTML = chartLine(d.daily);
    $('#chBars').innerHTML = chartBars(d.dist);
    $('#chDonut').innerHTML = chartDonut(d.verified);
  } catch(e){ ['chLine','chBars','chDonut'].forEach(id=>{ const el=document.getElementById(id); if(el) el.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }); }
}

/* ================= ADMIN BO'LIMLARI ================= */
async function adminStats(){
  shellDash('admin','stats');
  try{
    const [s, top, recent] = await Promise.all([
      API('/stats'), API('/restaurants?sort=rating'), API('/admin/reviews')]);
    $('#dbody').innerHTML = `
      <div class="adminstrip">
        ${[['restaurants','Korxonalar'],['users','Foydalanuvchilar'],['reviews','Sharhlar'],['avg_score','O‘rtacha ball']]
          .map(([k,l])=>`<div class="stat"><b>${s[k] ?? '—'}</b><span>${l}</span></div>`).join('')}
      </div>
      ${chartsBlockHTML()}
      <div class="twocol">
        <div class="panel"><h2>Top korxonalar</h2>
          ${top.slice(0,5).map((r,i)=>`
            <div class="ownercard">
              <div class="nm">${logoEl(r)}<div>№${i+1} · <a href="#/r/${r.id}" style="text-decoration:underline">${esc(r.name)}</a>
                <small>${esc(r.category||'')} · ${r.review_count} sharh</small></div></div>
              <div class="sc2">${r.review_count?r.rating:'—'}</div>
            </div>`).join('')}
        </div>
        <div class="panel"><h2>Oxirgi sharhlar</h2>
          <div class="feed">
          ${recent.slice(0,6).map(v=>`
            <div class="feeditem">
              <div class="fhead">
                <span><b>${esc(v.author)}</b> → <a href="#/r/${v.restaurant_id}" style="text-decoration:underline">${esc(v.restaurant)}</a>${v.branch?` <span class="chip">${esc(v.branch)}</span>`:''}</span>
                <span class="fs">${v.weighted_score}</span>
              </div>
              <div class="ftext">${esc(v.text)}</div>
              <div class="fmeta">${new Date(v.created_at).toLocaleDateString('uz-UZ')}${v.verified?' · <span style="color:var(--pista)">✓ chek bilan</span>':''}</div>
            </div>`).join('') || '<div class="empty">Sharhlar yo‘q</div>'}
          </div>
          <div style="text-align:center;margin-top:10px"><button class="btn small" onclick="go('admin/reviews')">Barchasi / moderatsiya</button></div>
        </div>
      </div>`;
    fillCharts('/admin/charts');
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

async function adminReviews(){
  shellDash('admin','reviews');
  try{
    const list = await API('/admin/reviews');
    $('#dbody').innerHTML = `<div class="panel" style="overflow-x:auto">${list.length ? `<table class="tbl">
      <tr><th>Korxona</th><th>Muallif</th><th class="txt">Sharh</th><th class="hidem">Ball</th><th>Holat</th><th></th></tr>
      ${list.map(v=>`<tr>
        <td><a href="#/r/${v.restaurant_id}" style="text-decoration:underline">${esc(v.restaurant)}</a></td>
        <td>${esc(v.author)}${v.verified?' <span title="Chek bilan tasdiqlangan">🧾</span>':''}</td>
        <td class="txt">${esc(v.text)}</td>
        <td class="hidem"><b>${v.weighted_score}</b></td>
        <td><span class="pill ${v.status}">${{approved:'tasdiqlangan',rejected:'rad etilgan',pending:'kutilmoqda'}[v.status]}</span></td>
        <td style="white-space:nowrap">
          ${v.status!=='approved'?`<button class="iconbtn ok" onclick="modReview(${v.id},'approved')">✓</button> `:''}
          ${v.status!=='rejected'?`<button class="iconbtn danger" onclick="modReview(${v.id},'rejected')">✕</button>`:''}
        </td></tr>`).join('')}
    </table>` : '<div class="empty">Sharhlar yo‘q</div>'}</div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function modReview(id, status){
  try { await API('/admin/reviews/'+id, { method:'PATCH', body:{ status } }); adminReviews(); }
  catch(e){ alert(e.message); }
}

async function adminUsers(){
  shellDash('admin','users');
  try{
    const list = await API('/admin/users');
    $('#dbody').innerHTML = `<div class="panel" style="overflow-x:auto"><table class="tbl">
      <tr><th>Ism</th><th class="hidem">Email</th><th>Sharhlari</th><th>Rol</th></tr>
      ${list.map(u=>`<tr>
        <td>${esc(u.name)}</td>
        <td class="hidem">${esc(u.email)}</td>
        <td>${u.review_count}</td>
        <td>${u.id===state.user.id ? '<b>administrator (siz)</b>' :
          `<select class="rolesel" onchange="setRole(${u.id}, this.value)">
            ${['user','owner','admin'].map(r=>`<option value="${r}" ${u.role===r?'selected':''}>${ROLE_UZ[r]}</option>`).join('')}
          </select>`}</td></tr>`).join('')}
    </table></div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function setRole(id, role){
  try { await API('/admin/users/'+id, { method:'PATCH', body:{ role } }); }
  catch(e){ alert(e.message); adminUsers(); }
}

async function adminRests(){
  shellDash('admin','rests');
  try{
    const list = await API('/restaurants?sort=rating');
    $('#dbody').innerHTML = `
      <div style="margin-bottom:14px"><button class="btn primary small" onclick="openRestForm()">+ Korxona qo‘shish</button></div>
      <div class="panel" style="overflow-x:auto"><table class="tbl">
      <tr><th></th><th>Nomi</th><th class="hidem">Turi</th><th>Reyting</th><th class="hidem">Sharhlar</th><th></th></tr>
      ${list.map(r=>`<tr>
        <td style="width:54px">${logoEl(r)}</td>
        <td><a href="#/r/${r.id}" style="text-decoration:underline">${esc(r.name)}</a></td>
        <td class="hidem">${esc(r.category||'')}</td>
        <td><b>${r.review_count?r.rating:'—'}</b></td>
        <td class="hidem">${r.review_count}</td>
        <td style="white-space:nowrap">
          <button class="iconbtn" onclick="openBranches(${r.id}, '${esc(r.name).replace(/'/g,"\\'")}')">Filiallar</button>
          <button class="iconbtn" onclick='openRestForm(${JSON.stringify(JSON.stringify(r))})'>Tahrirlash</button>
          <button class="iconbtn danger" onclick="delRest(${r.id})">O‘chirish</button>
        </td></tr>`).join('')}
    </table></div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function delRest(id){
  if (!confirm('Korxona va unga tegishli barcha sharhlar o‘chiriladi. Davom etasizmi?')) return;
  try { await API('/restaurants/'+id, { method:'DELETE' }); adminRests(); }
  catch(e){ alert(e.message); }
}

/* ================= OWNER BO'LIMLARI ================= */
async function ownerDash(){
  shellDash('owner','dash');
  try{
    const [rests, brk, revs] = await Promise.all([
      API('/owner/restaurants'), API('/owner/breakdown'), API('/owner/reviews')]);
    const total = rests.reduce((s,r)=>s+ +r.review_count, 0);
    const unanswered = revs.filter(v=>!v.owner_reply).length;
    const best = rests.filter(r=>r.review_count>0).sort((a,b)=>b.rating-a.rating)[0];
    $('#dbody').innerHTML = `
      <div class="adminstrip">
        <div class="stat"><b>${rests.length}</b><span>Korxonalarim</span></div>
        <div class="stat"><b>${total}</b><span>Jami sharhlar</span></div>
        <div class="stat"><b>${unanswered}</b><span>Javobsiz sharhlar</span></div>
        <div class="stat"><b>${best ? best.rating : '—'}</b><span>Eng yuqori reyting${best ? ' · '+esc(best.name) : ''}</span></div>
      </div>
      ${chartsBlockHTML()}
      <div class="panel"><h2>Mezonlar bo‘yicha o‘rtacha holat</h2>
        ${brk.length ? brk.map(b=>`
          <div class="brow">
            <div class="lbl"><b>${esc(b.name)}</b><small>vazn ${Math.round(b.weight*100)}%</small></div>
            <div class="track"><div class="fill" style="width:${b.avg_score*10}%"></div></div>
            <div class="val">${b.avg_score}</div>
          </div>`).join('') : '<div class="empty" style="padding:14px 0">Hali baholar yo‘q.</div>'}
      </div>
      <div class="panel"><h2>So‘nggi sharhlar</h2>
        ${revs.slice(0,4).map(v=>ownerReviewHTML(v)).join('') || '<div class="empty" style="padding:14px 0">Sharhlar yo‘q.</div>'}
        ${revs.length>4?`<div style="text-align:center;margin-top:10px"><button class="btn small" onclick="go('owner/reviews')">Barchasini ko‘rish</button></div>`:''}
      </div>`;
    fillCharts('/owner/charts');
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

async function ownerRests(){
  shellDash('owner','rests');
  try{
    const list = await API('/owner/restaurants');
    $('#dbody').innerHTML = `
      <div style="margin-bottom:14px"><button class="btn primary small" onclick="openRestForm()">+ Korxona qo‘shish</button></div>
      <div class="panel">${list.length ? list.map(r=>`
        <div class="ownercard">
          <div class="nm">${logoEl(r)}<div><a href="#/r/${r.id}" style="text-decoration:underline">${esc(r.name)}</a>
            <small>${esc(r.category||'')} · ${esc(r.address||'')}</small></div></div>
          <div style="display:flex;gap:18px;align-items:center">
            <div style="text-align:right"><div class="sc2">${r.review_count?r.rating:'—'}</div>
              <small style="color:var(--muted);font-size:12px">${r.review_count} sharh</small></div>
            <button class="iconbtn" onclick="openBranches(${r.id}, '${esc(r.name).replace(/'/g,"\\'")}')">Filiallar</button>
            <button class="iconbtn" onclick='openRestForm(${JSON.stringify(JSON.stringify(r))})'>Tahrirlash</button>
          </div>
        </div>`).join('')
      : '<div class="empty">Hozircha korxona qo‘shmagansiz — yuqoridagi tugma orqali qo‘shing.</div>'}</div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

function ownerReviewHTML(v){
  return `<div class="review">
    <div class="rhead"><span class="a">${esc(v.author)} → <a href="#/r/${v.restaurant_id}" style="text-decoration:underline">${esc(v.restaurant)}</a>
      ${v.branch?` <span class="chip">${esc(v.branch)}</span>`:''}
      ${v.verified?'<span class="vbadge">✓ Chek bilan tasdiqlangan</span>':''}</span>
      <span class="s">${v.weighted_score}</span></div>
    <div class="rdate">${new Date(v.created_at).toLocaleDateString('uz-UZ')}</div>
    <p class="rtext">${esc(v.text)}</p>
    ${v.owner_reply ? `<div class="reply"><b>Sizning javobingiz</b>${esc(v.owner_reply)}</div>`
    : `<div class="replybox"><input placeholder="Mijozga javob yozing…" id="orep${v.id}">
       <button class="btn small" onclick="ownerReply(${v.id})">Yuborish</button></div>`}
  </div>`;
}
async function ownerReviews(){
  shellDash('owner','reviews');
  try{
    const list = await API('/owner/reviews');
    $('#dbody').innerHTML = `<div class="panel">
      <h2>Mijozlar sharhlari <small style="font-weight:400;color:var(--muted)">— javobsizlari yuqorida</small></h2>
      ${list.length ? list.map(v=>ownerReviewHTML(v)).join('') : '<div class="empty">Hozircha sharhlar yo‘q.</div>'}</div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function ownerReply(id){
  const inp = $('#orep'+id);
  if (!inp.value.trim()) return;
  try {
    await API(`/reviews/${id}/reply`, { method:'POST', body:{ reply: inp.value } });
    location.hash.includes('dash') ? ownerDash() : ownerReviews();
  } catch(e){ alert(e.message); }
}

/* ================= XODIMLAR (owner + admin) ================= */
async function viewStaff(role){
  shellDash(role,'staff');
  try{
    const [emps, rests] = await Promise.all([
      API('/employees'),
      API(role==='admin' ? '/restaurants?sort=new' : '/owner/restaurants')]);
    state._staffRests = rests;
    $('#dbody').innerHTML = `
      <div style="margin-bottom:14px"><button class="btn primary small" onclick="openEmpForm()">+ Xodim qo‘shish</button></div>
      <div class="panel" style="overflow-x:auto">${emps.length ? `<table class="tbl">
        <tr><th>Ism</th><th>Lavozim</th><th class="hidem">Telefon</th><th>Korxona</th><th></th></tr>
        ${emps.map(e=>`<tr>
          <td>${esc(e.name)}</td>
          <td>${esc(e.position)}</td>
          <td class="hidem">${esc(e.phone||'—')}</td>
          <td>${esc(e.restaurant)}</td>
          <td style="white-space:nowrap">
            <button class="iconbtn" onclick='openEmpForm(${JSON.stringify(JSON.stringify(e))})'>Tahrirlash</button>
            <button class="iconbtn danger" onclick="delEmp(${e.id})">O‘chirish</button>
          </td></tr>`).join('')}
      </table>` : '<div class="empty">Hozircha xodimlar kiritilmagan.</div>'}</div>`;
  } catch(e){ $('#dbody').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
function openEmpForm(json){
  const e = json ? JSON.parse(json) : null;
  modal(`
    <h2>${e ? 'Xodimni tahrirlash' : 'Yangi xodim'}</h2>
    ${e ? '' : `<div class="field"><label>Korxona</label><select id="e_rest">
      ${state._staffRests.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div>`}
    <div class="field"><label>Ism-familiya</label><input id="e_name" value="${e?esc(e.name):''}"></div>
    <div class="field"><label>Lavozim</label><input id="e_pos" placeholder="Oshpaz, ofitsiant, menejer…" value="${e?esc(e.position):''}"></div>
    <div class="field"><label>Telefon</label><input id="e_phone" placeholder="+99890…" value="${e?esc(e.phone||''):''}"></div>
    <div class="err" id="f_err"></div>
    <div class="mrow">
      <button class="btn" onclick="closeModal()">Bekor qilish</button>
      <button class="btn primary" id="e_send">Saqlash</button>
    </div>`);
  $('#e_send').onclick = async () => {
    try{
      const body = { name: $('#e_name').value, position: $('#e_pos').value, phone: $('#e_phone').value };
      if (e) await API('/employees/'+e.id, { method:'PUT', body });
      else await API('/employees', { method:'POST', body: { ...body, restaurant_id: +$('#e_rest').value } });
      closeModal(); viewStaff(state.user.role);
    } catch(err){ $('#f_err').textContent = err.message; }
  };
}
async function delEmp(id){
  if (!confirm('Xodim ro‘yxatdan o‘chiriladi. Davom etasizmi?')) return;
  try { await API('/employees/'+id, { method:'DELETE' }); viewStaff(state.user.role); }
  catch(e){ alert(e.message); }
}

/* ================= PROFIL SOZLAMALARI ================= */
async function viewProfile(role){
  shellDash(role,'profile');
  $('#dbody').innerHTML = `
    <div class="panel" style="max-width:480px">
      <h2>Shaxsiy ma’lumotlar</h2>
      <div class="field"><label>Ism-familiya</label><input id="p_name" value="${esc(state.user.name)}"></div>
      <div class="field"><label>Email</label><input value="${esc(state.user.email||'')}" disabled style="color:var(--muted)"></div>
      <div class="okmsg" id="p_ok1"></div><div class="err" id="p_err1"></div>
      <button class="btn primary small" id="p_save">Saqlash</button>
    </div>
    <div class="panel" style="max-width:480px">
      <h2>Parolni o‘zgartirish</h2>
      <div class="field"><label>Joriy parol</label><input id="p_cur" type="password"></div>
      <div class="field"><label>Yangi parol</label><input id="p_new" type="password" placeholder="Kamida 6 belgi"></div>
      <div class="okmsg" id="p_ok2"></div><div class="err" id="p_err2"></div>
      <button class="btn primary small" id="p_pass">Parolni yangilash</button>
    </div>`;
  $('#p_save').onclick = async () => {
    $('#p_err1').textContent=''; $('#p_ok1').textContent='';
    try{
      const d = await API('/profile', { method:'PATCH', body:{ name: $('#p_name').value } });
      setAuth(d.token, { ...state.user, ...d.user });
      $('#p_ok1').textContent = 'Saqlandi ✓';
      document.querySelector('.sprofile .nm').textContent = d.user.name;
    } catch(e){ $('#p_err1').textContent = e.message; }
  };
  $('#p_pass').onclick = async () => {
    $('#p_err2').textContent=''; $('#p_ok2').textContent='';
    try{
      const d = await API('/profile', { method:'PATCH', body:{
        current_password: $('#p_cur').value, new_password: $('#p_new').value } });
      setAuth(d.token, { ...state.user, ...d.user });
      $('#p_ok2').textContent = 'Parol yangilandi ✓';
      $('#p_cur').value=''; $('#p_new').value='';
    } catch(e){ $('#p_err2').textContent = e.message; }
  };
}

/* ================= FILIALLAR BOSHQARUVI ================= */
async function openBranches(restId, restName){
  modal(`<h2>Filiallar — ${esc(restName)}</h2><div id="brList"><div class="empty" style="padding:14px 0">Yuklanmoqda…</div></div>
    <div class="mrow"><button class="btn" onclick="closeModal()">Yopish</button>
    <button class="btn primary" onclick="branchForm(${restId})">+ Filial qo‘shish</button></div>`);
  loadBranches(restId);
}
async function loadBranches(restId){
  try{
    const list = await API(`/restaurants/${restId}/branches`);
    $('#brList').innerHTML = list.length ? list.map(b=>`
      <div class="ownercard" style="padding:10px 0">
        <div class="nm" style="display:block"><b>${esc(b.name)}</b>
          <small>${esc(b.address||'Manzil kiritilmagan')}${b.phone?' · '+esc(b.phone):''}</small></div>
        <div style="display:flex;gap:6px">
          <button class="iconbtn" onclick='branchForm(${restId}, ${JSON.stringify(JSON.stringify(b))})'>Tahrirlash</button>
          <button class="iconbtn danger" onclick="delBranch(${b.id}, ${restId})">O‘chirish</button>
        </div>
      </div>`).join('')
    : '<div class="empty" style="padding:14px 0">Hozircha filial yo‘q — birinchisini qo‘shing.</div>';
  } catch(e){ $('#brList').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
function branchForm(restId, json){
  const b = json ? JSON.parse(json) : null;
  modal(`
    <h2>${b ? 'Filialni tahrirlash' : 'Yangi filial'}</h2>
    <div class="field"><label>Filial nomi</label><input id="b_name" placeholder="Chilonzor filiali" value="${b?esc(b.name):''}"></div>
    <div class="field"><label>Manzil</label><input id="b_addr" value="${b?esc(b.address||''):''}"></div>
    <div class="field"><label>Telefon</label><input id="b_phone" placeholder="+99871…" value="${b?esc(b.phone||''):''}"></div>
    <div class="err" id="f_err"></div>
    <div class="mrow">
      <button class="btn" id="b_back">Orqaga</button>
      <button class="btn primary" id="b_send">Saqlash</button>
    </div>`);
  $('#b_back').onclick = () => openBranchesBack(restId);
  $('#b_send').onclick = async () => {
    try{
      const body = { name: $('#b_name').value, address: $('#b_addr').value, phone: $('#b_phone').value };
      if (b) await API('/branches/'+b.id, { method:'PUT', body });
      else await API('/branches', { method:'POST', body:{ ...body, restaurant_id: restId } });
      openBranchesBack(restId);
    } catch(e){ $('#f_err').textContent = e.message; }
  };
}
async function openBranchesBack(restId){
  try{
    const rests = state.user.role==='admin' ? await API('/restaurants?sort=new') : await API('/owner/restaurants');
    const r = rests.find(x=>x.id===restId);
    openBranches(restId, r ? r.name : '');
  } catch(e){ closeModal(); }
}
async function delBranch(id, restId){
  if (!confirm('Filial o‘chiriladi (sharhlar korxonada qoladi). Davom etasizmi?')) return;
  try { await API('/branches/'+id, { method:'DELETE' }); loadBranches(restId); }
  catch(e){ alert(e.message); }
}

/* ================= KORXONA FORMASI (logo bilan) ================= */
function openRestForm(json){
  const r = json ? JSON.parse(json) : null;
  state.logoData = undefined; // undefined = o'zgartirilmadi, null = olib tashlandi, string = yangi
  modal(`
    <h2>${r ? 'Korxonani tahrirlash' : 'Yangi korxona'}</h2>
    <div class="field"><label>Logo</label>
      <div class="logodrop">
        <span id="logoPrev">${r && r.logo ? `<img class="logo" src="${r.logo}">` : `<div class="logoph">${r?esc(r.name[0].toUpperCase()):'+'}</div>`}</span>
        <div>
          <button class="iconbtn" onclick="document.getElementById('f_logo').click()">Rasm tanlash</button>
          ${r && r.logo ? '<button class="iconbtn danger" id="logoDel" style="margin-left:6px">Olib tashlash</button>' : ''}
          <div style="font-size:12px;color:var(--muted);margin-top:4px">Kvadrat rasm tavsiya etiladi, avtomatik kichraytiriladi</div>
        </div>
      </div>
      <input type="file" id="f_logo" accept="image/*" style="display:none" onchange="pickLogo(this)">
    </div>
    <div class="field"><label>Nomi</label><input id="f_name" value="${r?esc(r.name):''}"></div>
    <div class="field"><label>Turi</label><select id="f_cat">
      ${state.cats.map(c=>`<option value="${c.id}" ${r&&r.category_id==c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Manzil</label><input id="f_addr" value="${r?esc(r.address||''):''}"></div>
    <div class="field"><label>O‘rtacha chek (so‘m)</label><input id="f_price" type="number" min="0" value="${r?(r.avg_price||''):''}"></div>
    <div class="field"><label>Tavsif</label><textarea id="f_desc">${r?esc(r.description||''):''}</textarea></div>
    <div class="err" id="f_err"></div>
    <div class="mrow">
      <button class="btn" onclick="closeModal()">Bekor qilish</button>
      <button class="btn primary" id="f_send">Saqlash</button>
    </div>`);
  const del = $('#logoDel');
  if (del) del.onclick = () => {
    state.logoData = null;
    $('#logoPrev').innerHTML = `<div class="logoph">${r?esc(r.name[0].toUpperCase()):'+'}</div>`;
  };
  $('#f_send').onclick = async () => {
    try{
      const body = {
        name: $('#f_name').value, category_id: +$('#f_cat').value || null,
        address: $('#f_addr').value, avg_price: +$('#f_price').value || null,
        description: $('#f_desc').value };
      if (state.logoData) body.logo = state.logoData;
      if (state.logoData === null) body.remove_logo = true;
      if (r) await API('/restaurants/'+r.id, { method:'PUT', body });
      else await API('/restaurants', { method:'POST', body });
      closeModal();
      const h = location.hash;
      if (h.includes('admin')) adminRests();
      else if (h.includes('owner')) ownerRests();
      else loadList();
    } catch(e){ $('#f_err').textContent = e.message; }
  };
}
async function pickLogo(input){
  const file = input.files && input.files[0];
  if (!file) return;
  try{
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    const S = 256;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const cx = cv.getContext('2d');
    // markazdan kvadrat kesib olamiz
    const m = Math.min(img.width, img.height);
    cx.drawImage(img, (img.width-m)/2, (img.height-m)/2, m, m, 0, 0, S, S);
    URL.revokeObjectURL(img.src);
    state.logoData = cv.toDataURL('image/jpeg', 0.82);
    $('#logoPrev').innerHTML = `<img class="logo" src="${state.logoData}">`;
  } catch(e){ $('#f_err').textContent = 'Rasmni o‘qib bo‘lmadi'; }
}

/* ================= ROUTER ================= */
function go(h){
  if (location.pathname !== '/app') history.pushState(null,'','/app' + (h?'#/'+h:''));
  location.hash = h ? '#/' + h : '';
  if (!h && location.hash === '') route();
}
async function route(){
  // /app/login — alohida sahifa
  if (location.pathname === '/app/login') {
    if (state.user) { history.replaceState(null,'','/app'); }
    else return viewLogin('login');
  }
  if (!state.cats.length) { try { state.cats = await API('/categories'); } catch(e){} }
  const h = location.hash.replace(/^#\//, '');
  const m = h.match(/^r\/(\d+)/);
  if (m) return viewDetail(m[1]);

  if (h.startsWith('admin')) {
    if (state.user?.role !== 'admin') return goLogin();
    const sec = h.split('/')[1] || 'stats';
    return ({ stats:adminStats, reviews:adminReviews, users:adminUsers, rests:adminRests,
      staff:()=>viewStaff('admin'), profile:()=>viewProfile('admin') }[sec] || adminStats)();
  }
  if (h.startsWith('owner')) {
    if (!state.user || !['owner','admin'].includes(state.user.role)) return goLogin();
    const sec = h.split('/')[1] || 'dash';
    return ({ dash:ownerDash, rests:ownerRests, reviews:ownerReviews,
      staff:()=>viewStaff('owner'), profile:()=>viewProfile('owner') }[sec] || ownerDash)();
  }
  viewList();
}
window.addEventListener('hashchange', route);
window.addEventListener('popstate', route);
route();
