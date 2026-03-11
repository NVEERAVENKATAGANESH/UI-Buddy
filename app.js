'use strict';
// ─── App State ───
const APP = {
  user:     JSON.parse(localStorage.getItem('ub_user') || 'null'),
  theme:    localStorage.getItem('ub_theme') || 'dark',
  snippets: JSON.parse(localStorage.getItem('ub_snips') || '[]'),
  history:  JSON.parse(localStorage.getItem('ub_hist')  || '[]'),
  stats:    JSON.parse(localStorage.getItem('ub_stats') || '{"gen":0,"ana":0,"snip":0,"sess":1}'),
  settings: JSON.parse(localStorage.getItem('ub_cfg')   || '{"notifications":true,"animations":true,"fontSize":14,"accent":"#6366f1"}'),
};

// ─── Persistence ───
function save() {
  localStorage.setItem('ub_snips',  JSON.stringify(APP.snippets));
  localStorage.setItem('ub_hist',   JSON.stringify(APP.history));
  localStorage.setItem('ub_stats',  JSON.stringify(APP.stats));
  localStorage.setItem('ub_cfg',    JSON.stringify(APP.settings));
}
function bump(k) { APP.stats[k] = (APP.stats[k]||0)+1; save(); refreshStats(); }
function hist(icon, text, type) {
  APP.history.unshift({ icon, text, type, time: new Date().toLocaleTimeString() });
  if (APP.history.length > 60) APP.history.pop();
  save();
}

// ─── DOM Helpers ───
const el   = id => document.getElementById(id);
const q    = (id, v) => { el(id).value = v; };
const setLang = v => { el('genLang').value = v; };

// ─── Toast ───
function toast(msg, type='info') {
  if (!APP.settings.notifications) return;
  const icons = {success:'✓',error:'✕',info:'●',warning:'⚠'};
  const t = document.createElement('div');
  t.className = 'toast ' + type[0];
  t.innerHTML = `<span>${icons[type]||'●'}</span><span>${msg}</span>`;
  el('toastStack').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(()=>t.remove(), 230); }, 3200);
}

// ─── Theme ───
function toggleTheme() {
  APP.theme = APP.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('ub_theme', APP.theme);
  document.documentElement.setAttribute('data-theme', APP.theme === 'light' ? 'light' : '');
  const tb = el('themeBtn');
  if (tb) tb.textContent = APP.theme === 'light' ? '🌙 Theme' : '☀️ Theme';
  const st = el('stTheme');
  if (st) st.classList.toggle('on', APP.theme === 'light');
}

// ─── Accent ───
function setAccent(hex) {
  APP.settings.accent = hex; save();
  document.documentElement.style.setProperty('--indigo', hex);
  document.querySelectorAll('.ac-dot').forEach(d => d.classList.toggle('active', d.dataset.c === hex));
  toast('Accent updated','success');
}

// ─── Router ───
const TITLES = {home:'Dashboard',generator:'Generator',analyzer:'Analyzer',snippets:'Snippets',colors:'Color Tools',shadow:'Shadow Builder',units:'Unit Converter',regex:'Regex Tester',meta:'Meta Generator',profile:'Profile',settings:'Settings'};

function goto(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item[data-page]').forEach(n => n.classList.toggle('active', n.dataset.page === page));
  const pg = el('page-' + page);
  if (pg) pg.classList.add('active');
  const bc = el('bcCur');
  if (bc) bc.textContent = TITLES[page] || page;
  // page-specific inits
  if (page === 'home')    { refreshStats(); renderHomeRecent(); }
  if (page === 'snippets') renderSnippets();
  if (page === 'profile')  renderProfile();
  if (page === 'shadow')   updateShadow();
  if (page === 'units')    convertUnits();
  // close mobile sidebar
  document.getElementById('sidebar').classList.remove('mob-open');
  // close notification drawer
  el('ndrawer').classList.remove('open');
}

// ─── Auth ───
function doLogin() {
  const email = el('liEmail').value.trim(), pw = el('liPw').value;
  if (!email||!pw) { toast('Fill in all fields','error'); return; }
  const acc = JSON.parse(localStorage.getItem('ub_acc_'+email)||'null');
  if (!acc) { toast('Account not found — sign up first','error'); return; }
  if (acc.password !== pw) { toast('Incorrect password','error'); return; }
  APP.user = { name:acc.name, email, bio:acc.bio||'' };
  localStorage.setItem('ub_user', JSON.stringify(APP.user));
  APP.stats.sess = (APP.stats.sess||0)+1; save();
  closeM('authM');
  toast(`Welcome back, ${APP.user.name}! 👋`,'success');
  updateAuthUI();
  hist('🔑', `${APP.user.name} signed in`, 'auth');
}
function doSignup() {
  const name=el('suName').value.trim(), email=el('suEmail').value.trim(), pw=el('suPw').value, pw2=el('suPw2').value;
  if (!name||!email||!pw) { toast('Fill in all fields','error'); return; }
  if (pw!==pw2) { toast("Passwords don't match",'error'); return; }
  if (pw.length<6) { toast('Password min 6 characters','error'); return; }
  if (localStorage.getItem('ub_acc_'+email)) { toast('Email already registered','error'); return; }
  const joined = new Date().toLocaleDateString();
  localStorage.setItem('ub_acc_'+email, JSON.stringify({name,email,password:pw,bio:'',joined}));
  APP.user = {name,email,bio:''};
  localStorage.setItem('ub_user', JSON.stringify(APP.user));
  save();
  closeM('authM');
  toast(`Welcome, ${name}! 🎉`,'success');
  updateAuthUI();
  hist('🎉',`${name} joined UI Buddy`,'auth');
}
function logout() {
  APP.user = null;
  localStorage.removeItem('ub_user');
  updateAuthUI();
  toast('Signed out','info');
  goto('home');
}
function updateAuthUI() {
  const li = !!APP.user;
  el('sbUserWrap').style.display = li ? '' : 'none';
  el('sbSignIn').style.display   = li ? 'none' : '';
  if (li) {
    const init = APP.user.name.trim().split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
    document.querySelectorAll('.uinit').forEach(e => e.textContent = init);
    document.querySelectorAll('.uname').forEach(e => e.textContent = APP.user.name);
    document.querySelectorAll('.uemail').forEach(e => e.textContent = APP.user.email);
  }
}
function openEditProfile() {
  if (!APP.user) { openM('authM'); return; }
  el('epName').value = APP.user.name;
  el('epBio').value  = APP.user.bio || '';
  openM('editProfM');
}
function saveProfile() {
  const name = el('epName').value.trim(), bio = el('epBio').value.trim();
  if (!name) { toast('Name required','error'); return; }
  APP.user.name = name; APP.user.bio = bio;
  localStorage.setItem('ub_user', JSON.stringify(APP.user));
  const acc = JSON.parse(localStorage.getItem('ub_acc_'+APP.user.email)||'{}');
  acc.name = name; acc.bio = bio;
  localStorage.setItem('ub_acc_'+APP.user.email, JSON.stringify(acc));
  updateAuthUI(); renderProfile(); closeM('editProfM');
  toast('Profile updated!','success');
}

// ─── Modals ───
function openM(id)  { el(id) && el(id).classList.add('open'); }
function closeM(id) { el(id) && el(id).classList.remove('open'); }
function toggleEye(btn) {
  const inp = btn.previousElementSibling;
  inp.type = inp.type==='password'?'text':'password';
  btn.textContent = inp.type==='password'?'👁':'🙈';
}

// ─── Stats ───
function refreshStats() {
  const map = {'s-gen':APP.stats.gen,'s-ana':APP.stats.ana,'s-snip':APP.stats.snip,'s-sess':APP.stats.sess};
  Object.entries(map).forEach(([id,v]) => { const e=el(id); if(e) e.textContent=v||0; });
}
function liveStats(inputId, statsId) {
  const inp = el(inputId); const s = el(statsId); if(!inp||!s) return;
  const code = inp.value||'';
  s.innerHTML = `<span><strong>${code.split('\n').length}</strong> lines</span><span><strong>${code.length}</strong> chars</span><span><strong>${code.trim().split(/\s+/).filter(Boolean).length}</strong> tokens</span>`;
}

// ─── Copy helpers ───
function copyEl(id, fromValue) {
  const e = el(id); if(!e) return;
  const t = fromValue ? e.value : e.textContent;
  navigator.clipboard.writeText(t||'').then(() => toast('Copied!','success')).catch(()=>toast('Copy failed','error'));
}
function copyOut() {
  const t = el('genOut').textContent;
  navigator.clipboard.writeText(t).then(()=>toast('Copied!','success'));
}

// ═══════════════════════════════════════
// CODE GENERATOR
// ═══════════════════════════════════════
const TPLS = {
  HTML: {
    'login form': `<div class="auth-card">
  <h2>Sign In</h2>
  <form id="loginForm">
    <div class="form-group">
      <label for="email">Email</label>
      <input type="email" id="email" placeholder="you@example.com" required>
    </div>
    <div class="form-group">
      <label for="password">Password</label>
      <input type="password" id="password" placeholder="••••••••" required>
    </div>
    <div class="form-options">
      <label><input type="checkbox"> Remember me</label>
      <a href="#">Forgot password?</a>
    </div>
    <button type="submit">Sign In</button>
    <p>No account? <a href="#">Create one</a></p>
  </form>
</div>`,
    'navbar': `<header class="site-header">
  <nav class="navbar">
    <a href="#" class="brand">
      <span class="brand-icon">⚡</span>
      <span>AppName</span>
    </a>
    <button class="hamburger" id="menuBtn" onclick="this.closest('nav').querySelector('.nav-links').classList.toggle('open')">☰</button>
    <ul class="nav-links" id="navLinks">
      <li><a href="#" class="active">Home</a></li>
      <li><a href="#">About</a></li>
      <li><a href="#">Services</a></li>
      <li><a href="#">Blog</a></li>
      <li><a href="#">Contact</a></li>
    </ul>
    <div class="nav-cta">
      <a href="#" class="btn-outline">Log In</a>
      <a href="#" class="btn-filled">Get Started</a>
    </div>
  </nav>
</header>`,
    'hero section': `<section class="hero">
  <div class="hero-inner">
    <span class="badge">✨ Now in public beta</span>
    <h1>Build beautiful products<br><span class="accent">faster than ever</span></h1>
    <p>The complete toolkit for modern frontend developers. Generate, analyze and ship with confidence.</p>
    <div class="hero-btns">
      <button class="cta-main">Start Free →</button>
      <button class="cta-sec">▶ Watch Demo</button>
    </div>
    <div class="social-proof">
      <div class="avatars">
        <span>J</span><span>M</span><span>A</span><span>R</span>
      </div>
      <span>Loved by 2,000+ developers</span>
    </div>
  </div>
</section>`,
    'pricing table': `<section class="pricing">
  <h2>Simple Pricing</h2>
  <p>Choose the plan that fits your needs</p>
  <div class="plans">
    <div class="plan">
      <h3>Starter</h3>
      <div class="price">$0<span>/mo</span></div>
      <ul>
        <li>✓ 5 projects</li>
        <li>✓ Basic analytics</li>
        <li>✓ Email support</li>
        <li class="no">✕ Custom domain</li>
      </ul>
      <button>Get Started</button>
    </div>
    <div class="plan featured">
      <span class="badge">Popular</span>
      <h3>Pro</h3>
      <div class="price">$29<span>/mo</span></div>
      <ul>
        <li>✓ Unlimited projects</li>
        <li>✓ Advanced analytics</li>
        <li>✓ Priority support</li>
        <li>✓ Custom domain</li>
      </ul>
      <button class="primary">Start Trial</button>
    </div>
    <div class="plan">
      <h3>Enterprise</h3>
      <div class="price">$99<span>/mo</span></div>
      <ul>
        <li>✓ Everything in Pro</li>
        <li>✓ SSO / SAML</li>
        <li>✓ 99.9% SLA</li>
        <li>✓ Dedicated manager</li>
      </ul>
      <button>Contact Sales</button>
    </div>
  </div>
</section>`,
    'card grid': `<section class="features">
  <h2>Everything you need</h2>
  <p>Powerful tools to accelerate your workflow</p>
  <div class="feature-grid">
    <article class="feature-card">
      <div class="icon">⚡</div>
      <h3>Lightning Fast</h3>
      <p>Sub-second load times with optimized performance.</p>
      <a href="#">Learn more →</a>
    </article>
    <article class="feature-card">
      <div class="icon">🔒</div>
      <h3>Secure by Default</h3>
      <p>Enterprise-grade security built in from day one.</p>
      <a href="#">Learn more →</a>
    </article>
    <article class="feature-card">
      <div class="icon">📊</div>
      <h3>Deep Analytics</h3>
      <p>Insights into user behavior and performance.</p>
      <a href="#">Learn more →</a>
    </article>
    <article class="feature-card">
      <div class="icon">🌐</div>
      <h3>Global CDN</h3>
      <p>Content from 50+ edge locations worldwide.</p>
      <a href="#">Learn more →</a>
    </article>
    <article class="feature-card">
      <div class="icon">🔄</div>
      <h3>Auto Scaling</h3>
      <p>Handles any traffic spike automatically.</p>
      <a href="#">Learn more →</a>
    </article>
    <article class="feature-card">
      <div class="icon">💬</div>
      <h3>24/7 Support</h3>
      <p>Expert support whenever you need it.</p>
      <a href="#">Learn more →</a>
    </article>
  </div>
</section>`,
    'contact form': `<section class="contact">
  <div class="contact-grid">
    <div class="contact-info">
      <h2>Get in touch</h2>
      <p>Send us a message and we'll respond within 24 hours.</p>
      <div class="contact-links">
        <div>📧 hello@company.com</div>
        <div>📞 +1 (555) 000-0000</div>
        <div>📍 San Francisco, CA</div>
      </div>
    </div>
    <form class="contact-form">
      <div class="form-row">
        <div class="form-group"><label>First Name</label><input type="text" placeholder="John"></div>
        <div class="form-group"><label>Last Name</label><input type="text" placeholder="Doe"></div>
      </div>
      <div class="form-group"><label>Email</label><input type="email" placeholder="john@example.com"></div>
      <div class="form-group"><label>Subject</label>
        <select><option>General Inquiry</option><option>Support</option><option>Billing</option></select>
      </div>
      <div class="form-group"><label>Message</label><textarea rows="5" placeholder="How can we help?"></textarea></div>
      <button type="submit">Send Message →</button>
    </form>
  </div>
</section>`,
    'dashboard layout': `<div class="dashboard">
  <aside class="dash-nav">
    <div class="dash-logo">Dashboard</div>
    <nav>
      <a href="#" class="active">📊 Overview</a>
      <a href="#">📈 Analytics</a>
      <a href="#">👥 Users</a>
      <a href="#">📦 Products</a>
      <a href="#">⚙ Settings</a>
    </nav>
  </aside>
  <main class="dash-main">
    <header class="dash-header">
      <h1>Good morning 👋</h1>
      <button>New Report</button>
    </header>
    <div class="dash-stats">
      <div class="stat-card"><div class="val">$48,295</div><div class="lbl">Revenue</div></div>
      <div class="stat-card"><div class="val">2,847</div><div class="lbl">Users</div></div>
      <div class="stat-card"><div class="val">1,294</div><div class="lbl">Orders</div></div>
      <div class="stat-card"><div class="val">98.6%</div><div class="lbl">Uptime</div></div>
    </div>
  </main>
</div>`,
    'testimonials': `<section class="testimonials">
  <h2>What our users say</h2>
  <div class="testimonial-grid">
    <div class="testimonial">
      <div class="stars">★★★★★</div>
      <p>"Absolutely incredible tool. Saved me hours every week and the code quality is superb."</p>
      <div class="author">
        <div class="av">JS</div>
        <div><strong>Jane Smith</strong><div>Lead Developer, Acme Co.</div></div>
      </div>
    </div>
    <div class="testimonial">
      <div class="stars">★★★★★</div>
      <p>"The best frontend toolkit I've used. The generator templates are production-ready."</p>
      <div class="author">
        <div class="av">MJ</div>
        <div><strong>Mike Johnson</strong><div>Freelance Designer</div></div>
      </div>
    </div>
    <div class="testimonial">
      <div class="stars">★★★★★</div>
      <p>"Streamlined our entire workflow. The code analyzer catches issues before they become bugs."</p>
      <div class="author">
        <div class="av">AL</div>
        <div><strong>Amy Lee</strong><div>CTO, StartupXYZ</div></div>
      </div>
    </div>
  </div>
</section>`,
  },
  CSS: {
    'button system': `/* ── Button System ── */
:root {
  --btn-radius: 8px;
  --btn-ease: .18s ease;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  padding: .6rem 1.2rem;
  border-radius: var(--btn-radius);
  font-size: .875rem;
  font-weight: 600;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all var(--btn-ease);
  text-decoration: none;
}
.btn-primary {
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: #fff;
  box-shadow: 0 2px 10px rgba(99,102,241,.35);
}
.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(99,102,241,.5);
}
.btn-secondary {
  background: transparent;
  color: #6366f1;
  border-color: #6366f1;
}
.btn-secondary:hover { background: rgba(99,102,241,.08); }
.btn-ghost { background: none; color: #64748b; }
.btn-ghost:hover { background: rgba(100,116,139,.08); }
.btn-danger { background: rgba(244,63,94,.1); color: #f43f5e; border-color: rgba(244,63,94,.3); }
.btn-danger:hover { background: #f43f5e; color: #fff; }
.btn-sm { padding: .38rem .8rem; font-size: .8rem; }
.btn-lg { padding: .8rem 1.75rem; font-size: 1rem; }`,
    'card styles': `/* ── Card Component ── */
.card {
  background: #fff;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  transition: transform .2s ease, box-shadow .2s ease;
}
.card:hover {
  transform: translateY(-4px);
  box-shadow: 0 20px 40px rgba(0,0,0,.08);
  border-color: #cbd5e1;
}
.card-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}
.card-body { padding: 1.5rem; }
.card-footer {
  padding: 1rem 1.5rem;
  background: #f8faff;
  border-top: 1px solid #e2e8f0;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px,1fr));
  gap: 1.5rem;
}`,
    'dark theme vars': `/* ── Dark Theme Design Tokens ── */
:root {
  --bg-1: #0a0f1e;
  --bg-2: #0f1629;
  --bg-3: #162035;
  --surface-1: #1a2540;
  --surface-2: #1f2d4a;
  --border: rgba(99,102,241,.12);
  --text-1: #f0f4ff;
  --text-2: #94a3c8;
  --text-3: #4a5f8a;
  --accent: #6366f1;
  --accent-light: #818cf8;
  --success: #10b981;
  --warning: #f59e0b;
  --danger: #f43f5e;
  --shadow: 0 12px 40px rgba(0,0,0,.6);
  --glow: 0 0 30px rgba(99,102,241,.3);
}
body { background: var(--bg-1); color: var(--text-1); }
.surface { background: var(--surface-1); border: 1px solid var(--border); border-radius: 12px; }`,
    'glassmorphism': `/* ── Glassmorphism ── */
.glass-card {
  background: rgba(255,255,255,.08);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 20px;
  padding: 2rem;
  box-shadow: 0 8px 32px rgba(0,0,0,.3),
              inset 0 1px 0 rgba(255,255,255,.1);
}
.glass-btn {
  background: rgba(255,255,255,.1);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255,255,255,.2);
  border-radius: 10px;
  color: #fff;
  padding: .65rem 1.5rem;
  cursor: pointer;
  transition: all .2s;
}
.glass-btn:hover {
  background: rgba(255,255,255,.18);
  box-shadow: 0 8px 24px rgba(0,0,0,.25);
  transform: translateY(-1px);
}
.glass-nav {
  background: rgba(10,15,30,.75);
  backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(99,102,241,.12);
  position: sticky; top: 0; z-index: 100;
}`,
  },
  JavaScript: {
    'form validation': `// ── Form Validator ──
class FormValidator {
  constructor(formId, rules) {
    this.form = document.getElementById(formId);
    this.rules = rules;
    this.init();
  }
  init() {
    this.form.addEventListener('submit', e => {
      e.preventDefault();
      if (this.validate()) this.onSuccess();
    });
    Object.keys(this.rules).forEach(name => {
      const f = this.form.querySelector('[name="' + name + '"]');
      if (f) f.addEventListener('blur', () => this.validateField(name));
    });
  }
  validate() {
    let ok = true;
    Object.keys(this.rules).forEach(n => { if (!this.validateField(n)) ok = false; });
    return ok;
  }
  validateField(name) {
    const f = this.form.querySelector('[name="' + name + '"]');
    if (!f) return true;
    const v = f.value.trim(), r = this.rules[name];
    let err = null;
    if (r.required && !v) err = (r.label || name) + ' is required';
    else if (r.minLength && v.length < r.minLength) err = 'Min ' + r.minLength + ' characters';
    else if (r.email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v)) err = 'Invalid email';
    else if (r.match) {
      const m = this.form.querySelector('[name="' + r.match + '"]');
      if (m && v !== m.value) err = "Passwords don't match";
    }
    this.renderErr(f, err);
    return !err;
  }
  renderErr(f, err) {
    f.style.borderColor = err ? '#f43f5e' : '';
    let msg = f.parentElement.querySelector('.ferr');
    if (err) {
      if (!msg) { msg = document.createElement('span'); msg.className = 'ferr'; f.after(msg); }
      msg.textContent = err;
      msg.style.cssText = 'color:#f43f5e;font-size:.75rem;display:block;margin-top:.25rem';
    } else msg && msg.remove();
  }
  onSuccess() { console.log('Form submitted!'); }
}
// Usage: new FormValidator('myForm', { email: { required:true, email:true } });`,
    'smooth scroll': `// ── Smooth Scroll + Progress Bar ──
const ScrollHelper = {
  offset: 80,
  init() {
    this.addProgressBar();
    this.bindLinks();
    this.initScrollSpy();
  },
  addProgressBar() {
    const bar = Object.assign(document.createElement('div'), {
      style: 'position:fixed;top:0;left:0;height:3px;background:linear-gradient(90deg,#6366f1,#f97316);z-index:9999;transition:width .1s;will-change:width'
    });
    document.body.prepend(bar);
    window.addEventListener('scroll', () => {
      const pct = window.scrollY / (document.body.scrollHeight - window.innerHeight) * 100;
      bar.style.width = Math.min(100, pct) + '%';
    }, { passive: true });
  },
  bindLinks() {
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        const t = document.querySelector(a.getAttribute('href'));
        if (t) window.scrollTo({ top: t.offsetTop - this.offset, behavior: 'smooth' });
      });
    });
  },
  initScrollSpy() {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
          document.querySelector('.nav-link[href="#' + e.target.id + '"]')?.classList.add('active');
        }
      });
    }, { rootMargin: '-40% 0px -40% 0px' });
    document.querySelectorAll('[data-section]').forEach(s => obs.observe(s));
  }
};
ScrollHelper.init();`,
    'theme switcher': `// ── Theme Switcher ──
const Theme = {
  key: 'app-theme',
  init() {
    this.apply(this.get());
    this.watchSystem();
    document.getElementById('themeBtn')?.addEventListener('click', () => this.toggle());
  },
  get() {
    return localStorage.getItem(this.key) ||
      (window.matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
  },
  apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(this.key, theme);
    this.updateMeta(theme);
    const btn = document.getElementById('themeBtn');
    if (btn) btn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
  },
  toggle() { this.apply(this.get() === 'dark' ? 'light' : 'dark'); },
  updateMeta(theme) {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = theme === 'dark' ? '#0a0f1e' : '#f8faff';
  },
  watchSystem() {
    window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change', e => {
      if (!localStorage.getItem(this.key)) this.apply(e.matches ? 'dark' : 'light');
    });
  }
};
Theme.init();`,
  }
};

function generateCode() {
  const lang   = el('genLang').value;
  const prompt = el('genPrompt').value.trim();
  if (!prompt) { toast('Enter a prompt first','error'); return; }

  const map = TPLS[lang] || TPLS.HTML;
  const lp  = prompt.toLowerCase();
  let code  = null;

  for (const [key, val] of Object.entries(map)) {
    if (lp.includes(key) || key.split(' ').some(w => lp.includes(w))) { code = val; break; }
  }

  if (!code) {
    code = lang==='HTML'
      ? `<!-- ${prompt} -->\n<section class="section">\n  <div class="container">\n    <h2>${prompt}</h2>\n    <p>Your content here.</p>\n    <button>Get Started</button>\n  </div>\n</section>`
      : lang==='CSS'
      ? `/* ${prompt} */\n.component {\n  display: flex;\n  flex-direction: column;\n  gap: 1rem;\n  padding: 1.5rem;\n  border-radius: 12px;\n  background: #fff;\n  box-shadow: 0 4px 20px rgba(0,0,0,.08);\n  border: 1px solid #e2e8f0;\n}`
      : `// ${prompt}\nfunction init() {\n  console.log('${prompt} ready');\n  // TODO: implement ${prompt}\n}\ndocument.addEventListener('DOMContentLoaded', init);`;
  }

  const out = el('genOut');
  out.style.color = '#7efff5';
  out.style.fontStyle = 'normal';
  out.textContent = '';

  let i = 0;
  const speed = code.length > 500 ? 3 : 7;
  const tick = setInterval(() => {
    out.textContent += code[i++];
    out.scrollTop = out.scrollHeight;
    if (i >= code.length) {
      clearInterval(tick);
      document.querySelectorAll('.genAction').forEach(b => b.classList.remove('hidden'));
      el('genPreviewBtn').classList.toggle('hidden', lang !== 'HTML');
      toast(lang + ' generated!','success');
      // update stats
      const lines = code.split('\n').length;
      el('genStats').innerHTML = `<span><strong>${lines}</strong> lines</span><span><strong>${code.length}</strong> chars</span>`;
    }
  }, speed);

  bump('gen');
  hist('⚡', `Generated ${lang}: "${prompt.slice(0,35)}"`, 'gen');
}

function previewCode() {
  const code = el('genOut').textContent;
  const w = window.open('','_blank');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{font-family:system-ui,sans-serif;margin:0;padding:2rem;background:#f8faff}</style></head><body>${code}</body></html>`);
  w.document.close();
}

function saveSnippet() {
  const code = el('genOut').textContent;
  const lang = el('genLang').value;
  const name = (el('genPrompt').value.trim() || 'Untitled').slice(0,45);
  if (code.length < 20) { toast('Generate code first','error'); return; }
  APP.snippets.unshift({ id:Date.now(), title:name, lang, code, created:new Date().toLocaleDateString() });
  bump('snip'); save();
  toast('Saved to snippets!','success');
  hist('💾',`Saved: "${name}"`,'snip');
}

function downloadCode() {
  const code = el('genOut').textContent;
  const ext  = {HTML:'html',CSS:'css',JavaScript:'js'};
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(new Blob([code],{type:'text/plain'}));
  a.download = 'snippet.' + (ext[el('genLang').value]||'txt');
  a.click(); URL.revokeObjectURL(a.href);
  toast('Downloaded!','success');
}

// ═══════════════════════════════════════
// ANALYZER
// ═══════════════════════════════════════
function analyzeCode() {
  const code  = el('anaInput').value.trim();
  const focus = el('anaFocus').value;
  const out   = el('anaOut');
  if (!code) { toast('Paste code first','error'); return; }

  const isHTML = /<[a-z]/i.test(code);
  const isJS   = !isHTML && /function|const|let|var|=>/.test(code);
  const isCSS  = !isHTML && /\{[\s\S]*\}/m.test(code);
  const lang   = isHTML?'HTML':isJS?'JavaScript':isCSS?'CSS':'Code';

  const issues=[], sugg=[];

  if (isHTML) {
    if (!/<!DOCTYPE/i.test(code))       issues.push({s:'HIGH',t:'Missing <!DOCTYPE html> declaration'});
    if (!/lang=/i.test(code))            issues.push({s:'MED', t:'<html> missing lang attribute (accessibility)'});
    if (!/viewport/i.test(code))         issues.push({s:'HIGH',t:'Missing viewport meta — page not mobile responsive'});
    if (/<img(?![^>]*alt=)/i.test(code)) issues.push({s:'HIGH',t:'Image(s) missing alt attribute — WCAG failure'});
    if (/style="/i.test(code))           issues.push({s:'LOW', t:'Inline styles found — prefer external CSS classes'});
    if (!/<(main|header|footer|nav|section|article)/i.test(code)) issues.push({s:'MED',t:'No semantic HTML5 elements found'});
    sugg.push('Add <meta name="description"> for SEO');
    sugg.push('Use Open Graph tags for social media sharing');
  }
  if (isJS) {
    if (/\bvar\b/.test(code))            issues.push({s:'MED', t:'var found — use const/let for block scoping'});
    if (/\beval\b/.test(code))           issues.push({s:'HIGH',t:'eval() is dangerous — XSS and injection risk'});
    if (/innerHTML\s*=/.test(code))      issues.push({s:'MED', t:'innerHTML assignment — sanitize input to prevent XSS'});
    if (/console\.log/.test(code))       issues.push({s:'LOW', t:'Remove console.log statements before production'});
    sugg.push('Use optional chaining (?.) and nullish coalescing (??)');
    sugg.push('Add try/catch blocks around async operations');
  }
  if (isCSS) {
    if (/!important/.test(code))         issues.push({s:'MED',t:'Overuse of !important breaks specificity cascade'});
    if (!/rem|em|%|vw|vh/.test(code))   issues.push({s:'MED',t:'Fixed px units only — use relative units for responsiveness'});
    if (!/:root/.test(code))             sugg.push('Use :root variables for a consistent design system');
    if (!/@media/.test(code) && code.length > 150) sugg.push('No media queries found — add responsive breakpoints');
    sugg.push('Consider logical properties (margin-block) for RTL support');
  }

  const highC = issues.filter(i=>i.s==='HIGH').length;
  const score = Math.max(2, 10 - highC*2 - issues.filter(i=>i.s==='MED').length);
  const sc    = score>=8?'var(--emerald)':score>=5?'var(--amber)':'var(--rose)';
  const grade = score>=8?'Excellent':score>=6?'Good':score>=4?'Needs Work':'Poor';

  let html = `<div class="ab info"><div class="ab-title">📊 Summary</div>
<p>Analyzed <strong>${code.split('\n').length} lines</strong>, <strong>${code.length} chars</strong> of ${lang}. Focus: ${focus}.</p>
<p style="margin-top:.4rem">Score: <strong style="color:${sc};font-size:1.05rem;font-family:var(--mono)">${score}/10</strong> — <span style="color:${sc}">${grade}</span></p></div>`;

  if (issues.length) {
    html += `<div class="ab ${highC?'bad':'warn'}"><div class="ab-title">⚠ Issues (${issues.length})</div>`;
    issues.forEach(i => {
      const c = i.s==='HIGH'?'ch-r':i.s==='MED'?'ch-a':'ch-s';
      html += `<p style="margin-bottom:.3rem"><span class="chip ${c}">${i.s}</span> &nbsp;${i.t}</p>`;
    });
    html += '</div>';
  } else {
    html += `<div class="ab ok"><div class="ab-title">✓ No Issues Found</div><p>Clean code! No problems detected for this focus area.</p></div>`;
  }
  if (sugg.length) {
    html += `<div class="ab ok"><div class="ab-title">💡 Suggestions</div>`;
    sugg.forEach(s => { html += `<p style="margin-bottom:.2rem">→ ${s}</p>`; });
    html += '</div>';
  }

  out.innerHTML = html;
  liveStats('anaInput','anaStats');
  bump('ana');
  hist('🔍',`Analyzed ${lang} (${code.split('\n').length} lines)`,'ana');
  toast('Analysis complete!','success');
}

function formatCode() {
  const ta = el('anaInput'); if (!ta.value.trim()) { toast('Nothing to format','error'); return; }
  ta.value = ta.value.replace(/\{(?!\n)/g,'{\n  ').replace(/;(?!\n)/g,';\n').replace(/\}(?!\n)/g,'}\n').replace(/\n{3,}/g,'\n\n').trim();
  liveStats('anaInput','anaStats');
  toast('Formatted!','success');
}
function clearAnalyzer() {
  el('anaInput').value='';
  el('anaOut').innerHTML='<div class="ab info"><div class="ab-title">Ready</div><p>Paste code and click Analyze.</p></div>';
  liveStats('anaInput','anaStats');
}

// ═══════════════════════════════════════
// SNIPPETS
// ═══════════════════════════════════════
function renderSnippets() {
  const filter = el('snipFilter').value;
  const search = el('snipSearch').value.toLowerCase();
  let list = [...APP.snippets];
  if (filter!=='all') list=list.filter(s=>s.lang===filter);
  if (search) list=list.filter(s=>s.title.toLowerCase().includes(search)||s.code.toLowerCase().includes(search));

  const grid = el('snippetGrid');
  const cm = {HTML:'ch-c',CSS:'ch-s',JavaScript:'ch-e'};
  const im = {HTML:'🌐',CSS:'🎨',JavaScript:'⚡'};

  if (!list.length) { grid.innerHTML=`<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--tx3);font-family:var(--mono);font-size:.8rem">No snippets yet. Generate and save some! ✨</div>`; return; }

  grid.innerHTML = list.map(s => `
    <div class="snip-card">
      <div class="snip-head">
        <div><div class="snip-title">${s.title}</div><span class="chip ${cm[s.lang]||'ch-i'}" style="margin-top:.25rem;display:inline-flex">${im[s.lang]||'📋'} ${s.lang}</span></div>
        <div class="flex g1">
          <button class="icon-btn" onclick="copySnip(${s.id})" title="Copy">⧉</button>
          <button class="icon-btn" onclick="loadSnip(${s.id})" title="Load">↗</button>
          <button class="icon-btn" style="color:var(--rose)" onclick="delSnip(${s.id})" title="Delete">✕</button>
        </div>
      </div>
      <div class="snip-prev">${s.code.slice(0,200)}</div>
      <div class="snip-foot">
        <span style="font-size:.62rem;color:var(--tx3);font-family:var(--mono)">📅 ${s.created}</span>
        <button class="btn btn-xs btn-o" onclick="loadSnip(${s.id})">Use →</button>
      </div>
    </div>`).join('');
}

function copySnip(id) {
  const s = APP.snippets.find(x=>x.id===id); if(!s) return;
  navigator.clipboard.writeText(s.code).then(()=>toast('Copied!','success'));
}
function loadSnip(id) {
  const s = APP.snippets.find(x=>x.id===id); if(!s) return;
  el('genLang').value=s.lang; el('genPrompt').value=s.title; el('genOut').textContent=s.code;
  el('genOut').style.color='#7efff5'; el('genOut').style.fontStyle='normal';
  document.querySelectorAll('.genAction').forEach(b=>b.classList.remove('hidden'));
  goto('generator'); toast(`Loaded: ${s.title}`,'success');
}
function delSnip(id) { APP.snippets=APP.snippets.filter(s=>s.id!==id); save(); renderSnippets(); toast('Deleted','warning'); }
function importSnippet() {
  const code=el('impCode').value.trim(), name=el('impName').value.trim()||'Imported', lang=el('impLang').value;
  if(!code){toast('Paste code first','error');return;}
  APP.snippets.unshift({id:Date.now(),title:name,lang,code,created:new Date().toLocaleDateString()});
  bump('snip'); save(); el('impCode').value=''; el('impName').value='';
  renderSnippets(); closeM('importM'); toast('Imported!','success');
}
function exportData() {
  const blob=new Blob([JSON.stringify({snippets:APP.snippets,stats:APP.stats,history:APP.history,exported:new Date().toISOString()},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='uibuddy-export.json'; a.click();
  toast('Exported!','success');
}
function clearData() {
  if(!confirm('Delete all data? Cannot be undone.')) return;
  APP.snippets=[]; APP.history=[]; APP.stats={gen:0,ana:0,snip:0,sess:APP.stats.sess||1}; save(); refreshStats();
  toast('Data cleared','warning');
}

// ═══════════════════════════════════════
// COLOR TOOLS
// ═══════════════════════════════════════
function h2hsl(hex) {
  let r=parseInt(hex.slice(1,3),16)/255, g=parseInt(hex.slice(3,5),16)/255, b=parseInt(hex.slice(5,7),16)/255;
  const mx=Math.max(r,g,b), mn=Math.min(r,g,b);
  let h,s,l=(mx+mn)/2;
  if(mx===mn){h=s=0}else{const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);
    switch(mx){case r:h=(g-b)/d+(g<b?6:0);break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4;}h/=6}
  return [Math.round(h*360),Math.round(s*100),Math.round(l*100)];
}
function hsl2hex(h,s,l) {
  s/=100;l/=100; const a=s*Math.min(l,1-l);
  const f=n=>{const k=(n+h/30)%12,c=l-a*Math.max(-1,Math.min(k-3,9-k,1));return Math.round(255*c).toString(16).padStart(2,'0')};
  return '#'+f(0)+f(8)+f(4);
}
function isDark(hex) {
  return .299*parseInt(hex.slice(1,3),16)+.587*parseInt(hex.slice(3,5),16)+.114*parseInt(hex.slice(5,7),16) < 128;
}
function copyColor(c) { navigator.clipboard.writeText(c).then(()=>toast('Copied '+c,'success')); }

function genPalette() {
  const base=el('palBase').value||'#6366f1';
  const mode=el('palMode').value;
  const count=Math.min(10,Math.max(3,parseInt(el('palCount').value)||6));
  const [h,s,l]=h2hsl(base);
  let colors=[];
  if(mode==='analogous')       {for(let i=0;i<count;i++) colors.push(hsl2hex((h+i*25)%360,s,l));}
  else if(mode==='complementary'){colors=[base,hsl2hex((h+180)%360,s,l)];while(colors.length<count) colors.splice(1,0,hsl2hex((h+90*colors.length)%360,s,Math.min(85,l+5)));}
  else if(mode==='triadic')    {colors=[hsl2hex(h,s,l),hsl2hex((h+120)%360,s,l),hsl2hex((h+240)%360,s,l)];while(colors.length<count) colors.push(hsl2hex((h+colors.length*60)%360,Math.max(20,s-8),l));}
  else if(mode==='monochromatic'){const st=75/(count-1);for(let i=0;i<count;i++) colors.push(hsl2hex(h,s,Math.max(8,Math.min(92,12+i*st))));}
  else {const st=70/(count-1);for(let i=0;i<count;i++) colors.push(hsl2hex(h,Math.max(8,s-i*6),Math.max(8,Math.min(92,l+(i-Math.floor(count/2))*st/2))));}

  el('palRow').innerHTML=colors.map(c=>`<div class="swatch" style="background:${c};color:${isDark(c)?'rgba(255,255,255,.75)':'rgba(0,0,0,.65)'}" onclick="copyColor('${c}')" title="Click to copy">${c}</div>`).join('');
  el('palCSS').value=`:root {\n${colors.map((c,i)=>`  --color-${i+1}: ${c};`).join('\n')}\n}`;
  toast('Palette generated!','success');
}

function checkContrast() {
  const fg=el('cFg').value, bg=el('cBg').value;
  function lum(hex){const[r,g,b]=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];return[r,g,b].reduce((a,v,i)=>{v/=255;v=v<=.03928?v/12.92:((v+.055)/1.055)**2.4;return a+v*[.2126,.7152,.0722][i]},0);}
  const ratio=(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);
  const rv=ratio.toFixed(2);
  let grade='Fail',gc='var(--rose)',info='✕ Fails WCAG AA';
  if(ratio>=7){grade='AAA ✓';gc='var(--emerald)';info='✓ Passes WCAG AAA';}
  else if(ratio>=4.5){grade='AA ✓';gc='var(--emerald)';info='✓ Passes WCAG AA for normal text';}
  else if(ratio>=3){grade='AA Large';gc='var(--amber)';info='⚠ Passes AA for large text only';}
  el('cPreview').style.cssText=`background:${bg};color:${fg};border-color:transparent;padding:1.35rem;border-radius:var(--radius);border:1px solid var(--border);transition:all .3s;min-height:110px`;
  el('cRatio').textContent=rv+':1'; el('cRatio').style.color=gc;
  el('cGrade').textContent=grade;   el('cGrade').style.color=gc;
  el('cInfo').textContent=info;     el('cInfo').style.color=gc;
}

function buildHue() {
  const g=el('hueGrid'); if(!g) return;
  let h='';
  for(let hue=0;hue<360;hue+=15) for(let lit=20;lit<=80;lit+=20) h+=`<div class="colcell" style="background:hsl(${hue},70%,${lit}%)" onclick="copyColor('hsl(${hue},70%,${lit}%)')" title="hsl(${hue},70%,${lit}%)"></div>`;
  g.innerHTML=h;
}

// ═══════════════════════════════════════
// SHADOW BUILDER
// ═══════════════════════════════════════
function updateShadow() {
  const x=el('shX').value, y=el('shY').value, b=el('shBlur').value;
  const sp=el('shSpread').value, c=el('shColor').value;
  const a=parseFloat(el('shAlpha').value||0.3);
  const inset=el('shInset').classList.contains('on');
  const r=parseInt(c.slice(1,3),16), g=parseInt(c.slice(3,5),16), bl=parseInt(c.slice(5,7),16);
  const shadow=`${inset?'inset ':''} ${x}px ${y}px ${b}px ${sp}px rgba(${r},${g},${bl},${a})`;
  const demo=el('shadowDemo'); if(demo) demo.style.boxShadow=shadow;
  const out=el('shadowOut'); if(out) out.value=`box-shadow: ${shadow};`;
}

// ═══════════════════════════════════════
// UNIT CONVERTER
// ═══════════════════════════════════════
function convertUnits() {
  const val=parseFloat(el('unitVal').value), from=el('unitFrom').value;
  if(isNaN(val)) return;
  const base=16;
  const toPx={px:1,rem:base,em:base,pt:96/72,cm:96/2.54,mm:96/25.4,'%':base/100};
  const px=val*(toPx[from]||1);
  const results={px:px.toFixed(4),rem:(px/base).toFixed(4),em:(px/base).toFixed(4),pt:(px*72/96).toFixed(4),cm:(px*2.54/96).toFixed(4),mm:(px*25.4/96).toFixed(4),'%':(px/(base/100)).toFixed(4)};
  const out=el('unitOut'); if(!out) return;
  out.innerHTML=Object.entries(results).map(([u,v])=>`
    <div class="ri" style="cursor:pointer" onclick="navigator.clipboard.writeText('${v}${u}').then(()=>toast('Copied!','success'))">
      <span class="mono txm" style="font-size:.78rem">${u}</span>
      <span class="mono" style="font-size:.88rem;font-weight:700;color:var(--indigo2)">${v}</span>
    </div>`).join('');
}

// ═══════════════════════════════════════
// REGEX TESTER
// ═══════════════════════════════════════
const RX_PRESETS = {
  Email:    {p:'^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',f:'i'},
  URL:      {p:'https?:\\/\\/(www\\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\\.[a-zA-Z]{2,}',f:'gi'},
  Phone:    {p:'\\(?\\d{3}\\)?[\\s.-]?\\d{3}[\\s.-]?\\d{4}',f:'g'},
  HexColor: {p:'#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})\\b',f:'g'},
  IP:       {p:'\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',f:'g'},
  HTML:     {p:'<\\/?[^>]+>',f:'g'},
  Numbers:  {p:'\\d+',f:'g'},
  Space:    {p:'\\s+',f:'g'},
};
function loadRx(name) { const p=RX_PRESETS[name]; if(p){el('rxPat').value=p.p;el('rxFlags').value=p.f;testRegex();} }

function testRegex() {
  const pat=el('rxPat').value, flags=el('rxFlags').value, input=el('rxInput').value;
  const info=el('rxInfo'), out=el('rxOut');
  if(!pat){toast('Enter a pattern','error');return;}
  try {
    const re=new RegExp(pat,flags);
    const gFlags=flags.includes('g')?flags:flags+'g';
    const matches=[...(input.matchAll(new RegExp(pat,gFlags)))];
    out.innerHTML=input.replace(re,m=>`<mark class="m">${m}</mark>`)||`<span style="color:var(--tx3)">No matches</span>`;
    info.innerHTML=matches.length
      ? `<span style="color:var(--emerald)">✓ ${matches.length} match${matches.length>1?'es':''}</span> ${matches.slice(0,5).map(m=>`<span class="chip ch-i">${m[0].slice(0,20)}</span>`).join(' ')}`
      : `<span style="color:var(--rose)">✕ No matches</span>`;
  } catch(e) {
    info.innerHTML=`<span style="color:var(--rose)">Invalid: ${e.message}</span>`;
    out.textContent=input;
  }
}

// ═══════════════════════════════════════
// META GENERATOR
// ═══════════════════════════════════════
function metaCount(inputId, countId, max) {
  const l=el(inputId).value.length, c=el(countId);
  if(!c) return;
  c.textContent=l+'/'+max;
  const threshold=max===60?50:120;
  c.style.color=l>=threshold&&l<=max?'var(--emerald)':l>max?'var(--rose)':'var(--amber)';
}

function genMeta() {
  const title=el('metaTitle').value.trim(), desc=el('metaDesc').value.trim();
  if(!title||!desc){toast('Title and description required','error');return;}
  const url=el('metaUrl').value.trim(), img=el('metaImg').value.trim();
  const type=el('metaType').value, card=el('metaCard').value, site=el('metaSite').value.trim();
  const lines=[
    '<!-- Primary Meta Tags -->',
    `<title>${title}</title>`,
    `<meta name="title" content="${title}">`,
    `<meta name="description" content="${desc}">`,
    '',
    '<!-- Open Graph / Facebook -->',
    `<meta property="og:type" content="${type}">`,
    url?`<meta property="og:url" content="${url}">`:'',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    img?`<meta property="og:image" content="${img}">`:'',
    '',
    '<!-- Twitter / X -->',
    `<meta name="twitter:card" content="${card}">`,
    site?`<meta name="twitter:site" content="${site}">`:'',
    url?`<meta name="twitter:url" content="${url}">`:'',
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${desc}">`,
    img?`<meta name="twitter:image" content="${img}">`:'',
  ].filter(l=>l!=='').join('\n');
  el('metaOut').value=lines;
  el('metaPrev').innerHTML=`<div style="background:#fff;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;font-family:Arial,sans-serif;max-width:480px">${img?`<img src="${img}" style="width:100%;height:160px;object-fit:cover;display:block" onerror="this.style.display='none'">`:
    `<div style="height:100px;background:linear-gradient(135deg,#6366f1,#a78bfa);display:grid;place-items:center;color:#fff;font-size:2rem">🌐</div>`}
<div style="padding:.9rem"><div style="font-size:.68rem;color:#64748b;margin-bottom:.28rem">${url||'example.com'}</div>
<div style="font-size:.9rem;font-weight:700;color:#0f172a;margin-bottom:.35rem">${title}</div>
<div style="font-size:.78rem;color:#64748b;line-height:1.5">${desc.slice(0,120)}</div></div></div>`;
  toast('Meta tags generated!','success');
}

// ═══════════════════════════════════════
// PROFILE
// ═══════════════════════════════════════
function renderProfile() {
  if(!APP.user){openM('authM');return;}
  const init=APP.user.name.trim().split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
  el('profAv').innerHTML=init+'<div class="p-pip"></div>';
  el('profName').textContent=APP.user.name;
  el('profHandle').textContent='@'+APP.user.email.split('@')[0];
  el('profBio').textContent=APP.user.bio||'Frontend developer & UI enthusiast';
  el('profEmail').textContent=APP.user.email;
  el('profSGen').textContent=APP.stats.gen||0;
  el('profSAna').textContent=APP.stats.ana||0;
  el('profSSnip').textContent=APP.stats.snip||0;
  const acc=JSON.parse(localStorage.getItem('ub_acc_'+APP.user.email)||'{}');
  el('profJoined').textContent=acc.joined||'—';

  const feed=el('actFeed');
  if(!APP.history.length){feed.innerHTML='<p style="text-align:center;color:var(--tx3);font-size:.78rem;font-family:var(--mono);padding:2.5rem">No activity yet</p>';return;}
  const ic={gen:'⚡',ana:'🔍',snip:'💾',auth:'🔑'};
  const bc={gen:'ic-i',ana:'ic-s',snip:'ic-e',auth:'ic-v'};
  feed.innerHTML=APP.history.slice(0,20).map(h=>`
    <div class="act-row">
      <div class="act-ico stat-ico ${bc[h.type]||'ic-i'}">${ic[h.type]||'●'}</div>
      <div><div class="act-txt">${h.text}</div><div class="act-time">${h.time}</div></div>
    </div>`).join('');

  setTimeout(()=>{ document.querySelectorAll('.skill-fill').forEach(f=>{f.style.width=f.dataset.pct+'%';}); },100);
}

// ═══════════════════════════════════════
// HOME RECENT
// ═══════════════════════════════════════
function renderHomeRecent() {
  const e=el('homeRecent'); if(!e) return;
  if(!APP.snippets.length){e.innerHTML='<p style="text-align:center;color:var(--tx3);font-size:.75rem;padding:1.25rem;font-family:var(--mono)">No snippets yet</p>';return;}
  const im={HTML:'🌐',CSS:'🎨',JavaScript:'⚡'};
  const bg={HTML:'ic-c',CSS:'ic-s',JavaScript:'ic-i'};
  e.innerHTML=APP.snippets.slice(0,5).map(s=>`
    <div class="ri"><div class="ri-l">
      <div class="ri-ico stat-ico ${bg[s.lang]||'ic-i'}" style="width:22px;height:22px;font-size:.62rem">${im[s.lang]||'📋'}</div>
      <div><div class="ri-name">${s.title}</div><div class="ri-sub">${s.lang}</div></div>
    </div><span class="ri-time">${s.created}</span></div>`).join('');
}

// ═══════════════════════════════════════
// TAB SWITCH
// ═══════════════════════════════════════
function showTab(prefix, name, btn) {
  const parent = btn.closest('.page');
  parent.querySelectorAll('[id^="'+prefix+'-"]').forEach(t=>t.classList.add('hidden'));
  const target = document.getElementById(prefix+'-'+name);
  if(target) target.classList.remove('hidden');
  parent.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active', b===btn));
}

// ═══════════════════════════════════════
// SEARCH
// ═══════════════════════════════════════
function handleSearch(v) {
  const vl=v.toLowerCase().trim();
  if(!vl) return;
  const map=[['generator','generator'],['code gen','generator'],['analyzer','analyzer'],['review','analyzer'],['snippet','snippets'],['color','colors'],['palette','colors'],['shadow','shadow'],['unit','units'],['regex','regex'],['meta','meta'],['profile','profile'],['setting','settings']];
  for(const [kw,pg] of map) if(vl.includes(kw)){goto(pg);return;}
  toast(`No match for "${v}"`, 'warning');
}

// ═══════════════════════════════════════
// BOOT
// ═══════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  // Apply saved theme
  if(APP.theme==='light') { document.documentElement.setAttribute('data-theme','light'); el('themeBtn').textContent='🌙 Theme'; }

  // Apply saved accent
  if(APP.settings.accent && APP.settings.accent!=='#6366f1') {
    document.documentElement.style.setProperty('--indigo',APP.settings.accent);
    document.querySelectorAll('.ac-dot').forEach(d=>d.classList.toggle('active',d.dataset.c===APP.settings.accent));
  }

  refreshStats();
  updateAuthUI();
  buildHue();

  // Nav clicks
  document.querySelectorAll('.nav-item[data-page]').forEach(n => {
    n.addEventListener('click', e => { e.preventDefault(); goto(n.dataset.page); });
  });

  // Nav sidebar user
  el('sbUserWrap').addEventListener('click', () => goto('profile'));

  // Modal tabs
  document.querySelectorAll('.m-tab').forEach(t => {
    t.addEventListener('click', () => {
      const pane = t.dataset.pane;
      document.querySelectorAll('.m-tab').forEach(x=>x.classList.toggle('active',x.dataset.pane===pane));
      document.querySelectorAll('.auth-pane').forEach(x=>x.classList.toggle('active',x.id===pane));
    });
  });

  // Overlay backdrop close
  document.querySelectorAll('.overlay').forEach(o => {
    o.addEventListener('click', e => { if(e.target===o) o.classList.remove('open'); });
  });

  // Notification btn
  el('notifBtn').addEventListener('click', e => {
    e.stopPropagation();
    el('ndrawer').classList.toggle('open');
    el('notifDot').style.display='none';
  });
  document.addEventListener('click', e => {
    if(!el('ndrawer').contains(e.target)&&!el('notifBtn').contains(e.target)) el('ndrawer').classList.remove('open');
  });

  // Search
  el('searchIn').addEventListener('keydown', e => { if(e.key==='Enter') handleSearch(el('searchIn').value); });
  document.addEventListener('keydown', e => {
    if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA') return;
    if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();el('searchIn').focus();}
    if((e.ctrlKey||e.metaKey)&&e.key==='1'){e.preventDefault();goto('home');}
    if((e.ctrlKey||e.metaKey)&&e.key==='2'){e.preventDefault();goto('generator');}
    if((e.ctrlKey||e.metaKey)&&e.key==='3'){e.preventDefault();goto('analyzer');}
    if(e.key==='Escape'){document.querySelectorAll('.overlay').forEach(o=>o.classList.remove('open'));el('ndrawer').classList.remove('open');}
  });

  // Mobile
  if(window.innerWidth<=768) el('mobBtn').style.display='grid';
  document.addEventListener('click', e => {
    const sb=el('sidebar');
    if(sb.classList.contains('mob-open')&&!sb.contains(e.target)&&e.target!==el('mobBtn')) sb.classList.remove('mob-open');
  });

  // Shadow builder init
  updateShadow();

  // Unit converter init
  convertUnits();

  // Start on home
  goto('home');
});
