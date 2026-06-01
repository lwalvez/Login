/* =========================================================
   SETTINGS · personalização e dados
   ========================================================= */
const SIDEBAR_ITEMS = {
  'cortex':       {label:'CORTEX',       icon:'🧠'},
  'calendar':     {label:'Calendário',   icon:'📅'},
  'tasks':        {label:'Tarefas',      icon:'✅'},
  'kanban':       {label:'Kanban',       icon:'🗂️'},
  'projects':     {label:'Projetos',     icon:'🚀'},
  'triggers':     {label:'Triggers',     icon:'⚡'},
  'habits':       {label:'Hábitos',      icon:'✨'},
  'trackers':     {label:'Trackers',     icon:'📊'},
  'dashboard':    {label:'Dashboard',    icon:'💰'},
  'mentalidade':  {label:'Mentalidade',  icon:'🧘'},
  'notes':        {label:'Notas',        icon:'📝'},
  'drafts':       {label:'Rascunhos',    icon:'✏️'},
  'info':         {label:'Informações',  icon:'🪪'},
};
const DEFAULT_SIDEBAR_SECTIONS = [
  { id:'professional', label:'Profissional', items:['cortex','calendar','tasks','kanban','projects','triggers'] },
  { id:'personal',     label:'Pessoal',      items:['habits','trackers','dashboard','mentalidade','notes','drafts','info'] }
];
function getSidebarSections(){
  const stored = state.settings?.sidebarSections;
  if(Array.isArray(stored) && stored.length){
    // garante que todos os itens existem e remove inválidos
    return stored.map(s => ({
      ...s,
      items: (s.items||[]).filter(id => SIDEBAR_ITEMS[id])
    }));
  }
  return JSON.parse(JSON.stringify(DEFAULT_SIDEBAR_SECTIONS));
}
function getAllSidebarItems(){
  return getSidebarSections().flatMap(s => s.items);
}
function applySidebarStructure(){
  const nav = document.querySelector('.nav');
  if(!nav) return;
  const sections = getSidebarSections();
  const activeBtn = nav.querySelector('.nav-item.active');
  const activePage = activeBtn ? activeBtn.dataset.page : (document.querySelector('.page.active')?.dataset.page || 'cortex');
  nav.innerHTML = sections.map(sec => `
    <div class="nav-section" data-section="${sec.id}">
      <div class="nav-section-label">${escapeHtml(sec.label)}</div>
      ${sec.items.map(id => {
        const it = SIDEBAR_ITEMS[id];
        if(!it) return '';
        const active = id === activePage ? 'active' : '';
        return `<button class="nav-item ${active}" data-page="${id}"><span class="icon">${it.icon}</span><span>${escapeHtml(it.label)}</span></button>`;
      }).join('')}
    </div>
  `).join('');
}
// Mantém compatibilidade com o nome antigo
function applySidebarOrder(){ applySidebarStructure(); }
function moveSidebarItem(sectionId, page, direction){
  const sections = getSidebarSections();
  const sec = sections.find(s => s.id === sectionId);
  if(!sec) return;
  const idx = sec.items.indexOf(page);
  if(idx < 0) return;
  const newIdx = idx + direction;
  if(newIdx < 0 || newIdx >= sec.items.length) return;
  [sec.items[idx], sec.items[newIdx]] = [sec.items[newIdx], sec.items[idx]];
  state.settings.sidebarSections = sections;
  save(); applySidebarStructure(); renderSettings();
}
function moveItemBetweenSections(fromSectionId, page){
  const sections = getSidebarSections();
  const from = sections.find(s => s.id === fromSectionId);
  const to = sections.find(s => s.id !== fromSectionId);
  if(!from || !to) return;
  from.items = from.items.filter(id => id !== page);
  to.items.push(page);
  state.settings.sidebarSections = sections;
  save(); applySidebarStructure(); renderSettings();
}
function resetSidebarOrder(){
  state.settings.sidebarSections = JSON.parse(JSON.stringify(DEFAULT_SIDEBAR_SECTIONS));
  save(); applySidebarStructure(); renderSettings();
  flashStatus('Ordem padrão restaurada');
}
function getSidebarOrder(){ return getAllSidebarItems(); }
let sidebarDragId = null;
function bindSidebarDrag(){
  document.querySelectorAll('.sidebar-order-item').forEach(item => {
    item.addEventListener('dragstart', () => {
      sidebarDragId = item.dataset.page;
      item.classList.add('dragging');
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      document.querySelectorAll('.sidebar-order-item').forEach(i => i.classList.remove('drag-over'));
      sidebarDragId = null;
    });
    item.addEventListener('dragover', e => {
      if(!sidebarDragId || sidebarDragId === item.dataset.page) return;
      e.preventDefault();
      item.classList.add('drag-over');
    });
    item.addEventListener('dragleave', e => {
      if(item.contains(e.relatedTarget)) return;
      item.classList.remove('drag-over');
    });
    item.addEventListener('drop', e => {
      e.preventDefault();
      item.classList.remove('drag-over');
      if(!sidebarDragId || sidebarDragId === item.dataset.page) return;
      const order = getSidebarOrder();
      const fromIdx = order.indexOf(sidebarDragId);
      const toIdx = order.indexOf(item.dataset.page);
      if(fromIdx < 0 || toIdx < 0) return;
      const [moved] = order.splice(fromIdx, 1);
      order.splice(toIdx, 0, moved);
      state.settings.sidebarOrder = order;
      save(); applySidebarOrder(); renderSettings();
    });
  });
}

const ACCENT_PRESETS = {
  purple: {neon:'#b061ff', neon2:'#7a2bff', neon3:'#e26bff', rgb:'176,97,255', label:'Roxo Neon'},
  cyan:   {neon:'#39d4ff', neon2:'#0ea5e9', neon3:'#5cffb1', rgb:'57,212,255', label:'Ciano Elétrico'},
  pink:   {neon:'#ec4899', neon2:'#be185d', neon3:'#f472b6', rgb:'236,72,153', label:'Rosa Vibrante'},
  green:  {neon:'#10b981', neon2:'#059669', neon3:'#5cffb1', rgb:'16,185,129', label:'Esmeralda'},
  red:    {neon:'#ff1744', neon2:'#c50f2c', neon3:'#ff6b8b', rgb:'255,23,68',  label:'Vermelho Premium'},
  hacker: {neon:'#00ff41', neon2:'#00b32a', neon3:'#7cff96', rgb:'0,255,65',   label:'Verde Hacker'},
  gold:   {neon:'#ffd700', neon2:'#d4a017', neon3:'#fff176', rgb:'255,215,0',  label:'Amarelo Dourado'},
};

function applySettings(){
  applyAccent();
  applyDensity();
  applyAnimations();
  applySidebarOrder();
  applyProfilePhoto();
  applySphereScale();
  if(typeof applyClockVisibility === 'function') applyClockVisibility();
}

function applySphereScale(){
  const v = Number(state.settings?.sphereScale);
  const scale = (isFinite(v) && v > 0) ? v : 1;
  document.documentElement.style.setProperty('--sphere-scale', scale);
  const lbl = document.getElementById('sphereScaleLbl');
  if(lbl) lbl.textContent = Math.round(scale*100)+'%';
}

/* Slider sem rerender do modal — mantém foco/drag */
let sphereScaleSaveTimer = null;
function setSphereScaleLive(v){
  const val = parseFloat(v);
  state.settings.sphereScale = isFinite(val) ? val : 1;
  applySphereScale();
  clearTimeout(sphereScaleSaveTimer);
  sphereScaleSaveTimer = setTimeout(save, 250);
}
function resetSphereScale(){
  state.settings.sphereScale = 1;
  save();
  applySphereScale();
  const slider = document.getElementById('sphereScaleSlider');
  if(slider) slider.value = 1;
}

function applyProfilePhoto(){
  const logo = document.getElementById('brandLogo');
  const letter = document.getElementById('brandLogoLetter');
  if(!logo) return;
  const photo = state.settings?.profilePhoto;
  if(photo){
    logo.style.backgroundImage = `url('${photo}')`;
    logo.style.backgroundSize = 'cover';
    logo.style.backgroundPosition = 'center';
    logo.classList.add('has-photo');
    if(letter) letter.style.display = 'none';
  } else {
    logo.style.backgroundImage = '';
    logo.classList.remove('has-photo');
    if(letter) letter.style.display = '';
  }
}

function changeProfilePhoto(input){
  const file = input.files?.[0];
  if(!file) return;
  if(!file.type.startsWith('image/')){
    alert('Selecione um arquivo de imagem.');
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    state.settings.profilePhoto = e.target.result;
    save();
    applyProfilePhoto();
  };
  reader.readAsDataURL(file);
  input.value = '';
}

function removeProfilePhoto(){
  if(!confirm('Remover foto de perfil?')) return;
  delete state.settings.profilePhoto;
  save();
  applyProfilePhoto();
}
function applyAccent(){
  const acc = ACCENT_PRESETS[state.settings.accentColor] || ACCENT_PRESETS.purple;
  const root = document.documentElement;
  root.style.setProperty('--neon', acc.neon);
  root.style.setProperty('--neon-2', acc.neon2);
  root.style.setProperty('--neon-3', acc.neon3);
  root.style.setProperty('--neon-glow', `0 0 24px rgba(${acc.rgb},0.45)`);
  root.style.setProperty('--neon-glow-soft', `0 0 14px rgba(${acc.rgb},0.25)`);

  let dyn = document.getElementById('dynamicAccent');
  if(!dyn){ dyn = document.createElement('style'); dyn.id='dynamicAccent'; document.head.appendChild(dyn); }
  const rgba = a => `rgba(${acc.rgb},${a})`;
  dyn.textContent = `
    .btn-primary{background:linear-gradient(135deg,${acc.neon},${acc.neon2})}
    .btn-primary:hover{box-shadow:0 0 28px ${rgba(0.55)}, inset 0 1px 0 rgba(255,255,255,0.18)}
    .cal-view-btn.active,.tracker-pill.active,.seg-opt.selected{background:linear-gradient(135deg,${acc.neon},${acc.neon2});box-shadow:0 0 14px ${rgba(0.45)};color:#fff}
    .logo{background:linear-gradient(135deg,${acc.neon},${acc.neon2} 55%,${acc.neon3});box-shadow:0 0 24px ${rgba(0.55)}, inset 0 0 14px rgba(255,255,255,0.18)}
    .cat-fill{background:linear-gradient(90deg,${acc.neon2},${acc.neon},${acc.neon3});box-shadow:0 0 12px ${rgba(0.5)}}
    .progress-fill:not(.green):not(.cyan){background:linear-gradient(90deg,${acc.neon2},${acc.neon},${acc.neon3});box-shadow:0 0 10px ${rgba(0.45)}}
    .month-day.today .day-num,.week-head-cell.today-head .wh-num{background:linear-gradient(135deg,${acc.neon},${acc.neon2});box-shadow:0 0 14px ${rgba(0.55)};color:#fff}
    .switch input:checked + span{background:linear-gradient(135deg,${acc.neon},${acc.neon2})}
    .ss-num{color:${acc.neon}}
    .nav-item.active{background:linear-gradient(135deg,${rgba(0.22)},${rgba(0.14)});box-shadow:0 0 18px ${rgba(0.28)}, inset 0 1px 0 rgba(255,255,255,0.06)}
    .now-line{background:linear-gradient(90deg,transparent,${acc.neon3},transparent);box-shadow:0 0 12px ${rgba(0.6)}}
    .now-line::before{background:${acc.neon3};box-shadow:0 0 12px ${rgba(0.8)}}
    .timer-num{color:${acc.neon};text-shadow:0 0 14px ${rgba(0.4)}}
    .info-card-icon{background:linear-gradient(135deg,${rgba(0.25)},${rgba(0.15)});box-shadow:0 0 14px ${rgba(0.2)}}
    .page-title{background:linear-gradient(90deg,#fff 0%,${rgba(0.85)} 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
    .brand-text h1{background:linear-gradient(90deg,#fff,${acc.neon3});-webkit-background-clip:text;background-clip:text;color:transparent}
  `;
}
function applyDensity(){
  document.body.classList.remove('density-compact','density-comfortable','density-spacious');
  document.body.classList.add('density-' + (state.settings.density||'comfortable'));
}
function applyAnimations(){
  document.body.classList.toggle('no-animations', !state.settings.animations);
}
function setSetting(key, value){
  state.settings[key] = value;
  save(); applySettings(); renderSettings();
  if(['currency','weekStart','density'].includes(key)) renderAll();
}

function openSettings(){ renderSettings(); openModal('settingsModal'); }

function countAllItems(){
  let n = 0;
  const arrs = [state.transactions,state.notes,state.mindset,state.mantras,state.events,state.workouts,state.habits];
  arrs.forEach(a => { n += (a||[]).length; });
  ['todos','diet','books','goals','dreams','movies','pHabits','routines','challenges','skills','bucket'].forEach(k=>{ n += (state.trackers?.[k]||[]).length; });
  const a = state.trackers?.analysis;
  if(a) n += (a.fears.length+a.weaknesses.length+a.strengths.length);
  n += (state.info?.emergencyContacts||[]).length;
  ['pessoal','profissional'].forEach(k=>{
    (state.kanbans?.[k]?.columns||[]).forEach(c => n += c.cards.length);
  });
  return n;
}
function storageInfo(){
  const raw = localStorage.getItem(LS_KEY) || '';
  const bytes = new Blob([raw]).size;
  return { bytes, kb: (bytes/1024).toFixed(1) };
}

function renderSettings(){
  const s = state.settings;
  const info = storageInfo();
  const items = countAllItems();
  const breakdown = {
    'Transações': state.transactions.length,
    'Notas/Mind/Mantras': state.notes.length + state.mindset.length + state.mantras.length,
    'Eventos': state.events.length,
    'Treinos': state.workouts.length,
    'Hábitos': state.habits.length,
    'Tarefas': state.trackers?.todos?.length || 0,
    'Livros': state.trackers?.books?.length || 0,
    'Metas': state.trackers?.goals?.length || 0,
    'Filmes': state.trackers?.movies?.length || 0,
    'Skills': state.trackers?.skills?.length || 0,
  };

  document.getElementById('settingsBody').innerHTML = `
    <div class="settings-section">
      <h4>🎨 Aparência</h4>
      <div class="settings-row">
        <div class="row-label">Cor de acento<span class="row-desc">${ACCENT_PRESETS[s.accentColor]?.label || ''}</span></div>
        <div class="accent-picker">
          ${Object.entries(ACCENT_PRESETS).map(([k,v])=>`
            <div class="accent-opt ${k===s.accentColor?'selected':''}"
                 style="background:linear-gradient(135deg,${v.neon},${v.neon2});color:${v.neon}"
                 onclick="setSetting('accentColor','${k}')" title="${v.label}"></div>
          `).join('')}
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Densidade<span class="row-desc">Tamanho dos cards e espaçamento</span></div>
        <div class="seg-pick">
          ${[['compact','Compacto'],['comfortable','Confortável'],['spacious','Espaçoso']].map(([k,v])=>`
            <button class="seg-opt ${s.density===k?'selected':''}" onclick="setSetting('density','${k}')">${v}</button>
          `).join('')}
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Animações<span class="row-desc">Transições e efeitos visuais</span></div>
        <label class="switch">
          <input type="checkbox" ${s.animations?'checked':''} onchange="setSetting('animations',this.checked)" />
          <span></span>
        </label>
      </div>
      <div class="settings-row">
        <div class="row-label">Relógio minimalista<span class="row-desc">Mostra data e hora no canto superior direito</span></div>
        <div class="seg-pick onoff">
          <button class="seg-opt ${s.showClock!==false?'selected on':''}" onclick="setSetting('showClock',true)">● On</button>
          <button class="seg-opt ${s.showClock===false?'selected off':''}" onclick="setSetting('showClock',false)">○ Off</button>
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Tamanho da esfera<span class="row-desc">Escala visual da esfera no CORTEX · responsivo a qualquer tela</span></div>
        <div style="display:flex;align-items:center;gap:10px;min-width:240px">
          <input type="range" id="sphereScaleSlider" min="0.4" max="2" step="0.05" value="${s.sphereScale||1}"
                 oninput="setSphereScaleLive(this.value)"
                 style="flex:1;accent-color:var(--neon)" />
          <span id="sphereScaleLbl" style="font-family:'JetBrains Mono',monospace;font-size:11.5px;font-weight:700;color:var(--neon);min-width:42px;text-align:right">${Math.round((s.sphereScale||1)*100)}%</span>
          <button class="btn-icon" onclick="resetSphereScale()" title="Resetar 100%" style="font-size:13px">↺</button>
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Foto de perfil<span class="row-desc">Substitui o "C" no canto superior · clique no logo pra trocar</span></div>
        <div style="display:flex;gap:8px">
          ${s.profilePhoto ? `<button class="btn btn-secondary" onclick="removeProfilePhoto()">🗑️ Remover foto</button>` : `<span style="font-size:11px;color:var(--text-mute);align-self:center">Nenhuma definida</span>`}
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h4>🧭 Ordem da Sidebar</h4>
      <div style="font-size:11.5px;color:var(--text-mute);margin-bottom:12px;line-height:1.5">
        Use ▲ ▼ para reordenar dentro da seção · use ⇄ para mover um item entre <strong>Profissional</strong> e <strong>Pessoal</strong>.
      </div>
      ${getSidebarSections().map(sec => `
        <div style="margin-bottom:14px">
          <div style="font-size:10.5px;color:var(--neon);text-transform:uppercase;letter-spacing:0.12em;font-weight:800;margin-bottom:6px;padding:0 4px">${escapeHtml(sec.label)}</div>
          <div class="sidebar-order-list" data-section="${sec.id}">
            ${sec.items.map((id, i, arr) => {
              const it = SIDEBAR_ITEMS[id];
              if(!it) return '';
              return `
                <div class="sidebar-order-item" data-page="${id}" data-section="${sec.id}">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="order-num">${i+1}</span>
                  <span class="item-icon">${it.icon}</span>
                  <span class="item-label">${it.label}</span>
                  <button class="arrow-btn" onclick="moveSidebarItem('${sec.id}','${id}',-1)" ${i===0?'disabled':''} title="Subir">▲</button>
                  <button class="arrow-btn" onclick="moveSidebarItem('${sec.id}','${id}',1)" ${i===arr.length-1?'disabled':''} title="Descer">▼</button>
                  <button class="arrow-btn" onclick="moveItemBetweenSections('${sec.id}','${id}')" title="Mover para a outra seção">⇄</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `).join('')}
      <button class="btn btn-secondary" onclick="resetSidebarOrder()" style="width:100%">↺ Restaurar ordem padrão</button>
    </div>

    <div class="settings-section">
      <h4>📅 Calendário</h4>
      <div class="settings-row">
        <div class="row-label">Primeiro dia da semana<span class="row-desc">Afeta o calendário</span></div>
        <div class="seg-pick">
          <button class="seg-opt ${s.weekStart===0?'selected':''}" onclick="setSetting('weekStart',0)">Domingo</button>
          <button class="seg-opt ${s.weekStart===1?'selected':''}" onclick="setSetting('weekStart',1)">Segunda</button>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h4>🍅 Pomodoro</h4>
      <div class="settings-row">
        <div class="row-label">Tempo de foco<span class="row-desc">Duração de cada sessão de trabalho</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" min="1" max="120" value="${s.pomodoro.work}" onchange="setPomoSetting('work',this.value)" style="width:70px;padding:8px 10px;background:rgba(7,3,15,0.4);border:1px solid var(--border);border-radius:8px;color:var(--text);text-align:center;font-weight:700" />
          <span style="font-size:11px;color:var(--text-mute);font-weight:600">min</span>
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Pausa curta<span class="row-desc">Após cada sessão de foco</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" min="1" max="60" value="${s.pomodoro.shortBreak}" onchange="setPomoSetting('shortBreak',this.value)" style="width:70px;padding:8px 10px;background:rgba(7,3,15,0.4);border:1px solid var(--border);border-radius:8px;color:var(--text);text-align:center;font-weight:700" />
          <span style="font-size:11px;color:var(--text-mute);font-weight:600">min</span>
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Pausa longa<span class="row-desc">Pausa estendida após várias sessões</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" min="1" max="120" value="${s.pomodoro.longBreak}" onchange="setPomoSetting('longBreak',this.value)" style="width:70px;padding:8px 10px;background:rgba(7,3,15,0.4);border:1px solid var(--border);border-radius:8px;color:var(--text);text-align:center;font-weight:700" />
          <span style="font-size:11px;color:var(--text-mute);font-weight:600">min</span>
        </div>
      </div>
      <div class="settings-row">
        <div class="row-label">Ciclo até pausa longa<span class="row-desc">Após quantas sessões de foco</span></div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" min="2" max="10" value="${s.pomodoro.longBreakAfter}" onchange="setPomoSetting('longBreakAfter',this.value)" style="width:70px;padding:8px 10px;background:rgba(7,3,15,0.4);border:1px solid var(--border);border-radius:8px;color:var(--text);text-align:center;font-weight:700" />
          <span style="font-size:11px;color:var(--text-mute);font-weight:600">sessões</span>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h4>💰 Finanças</h4>
      <div class="settings-row">
        <div class="row-label">Moeda<span class="row-desc">Símbolo usado em valores</span></div>
        <div class="seg-pick">
          ${['BRL','USD','EUR'].map(c=>`
            <button class="seg-opt ${s.currency===c?'selected':''}" onclick="setSetting('currency','${c}')">${c}</button>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h4>📊 Estatísticas</h4>
      <div class="stats-grid">
        <div class="settings-stat"><div class="ss-num">${items}</div><div class="ss-lbl">Itens totais</div></div>
        <div class="settings-stat"><div class="ss-num">${info.kb}</div><div class="ss-lbl">KB usados</div></div>
        <div class="settings-stat"><div class="ss-num">${info.bytes.toLocaleString('pt-BR')}</div><div class="ss-lbl">Bytes</div></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px">
        ${Object.entries(breakdown).map(([k,v])=>`
          <div style="display:flex;justify-content:space-between;padding:7px 10px;background:rgba(7,3,15,0.4);border:1px solid var(--border);border-radius:8px;font-size:12px">
            <span style="color:var(--text-dim)">${k}</span>
            <span style="color:var(--neon);font-weight:700">${v}</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="settings-section">
      <h4>💾 Dados & Backup</h4>
      <div class="settings-row">
        <div class="row-label">Exportar<span class="row-desc">Baixe um JSON com todos os seus dados</span></div>
        <button class="btn btn-secondary" onclick="exportData()">📥 Baixar backup</button>
      </div>
      <div class="settings-row">
        <div class="row-label">Importar<span class="row-desc">Restaurar de um JSON exportado</span></div>
        <button class="btn btn-secondary" onclick="importDataPrompt()">📤 Carregar arquivo</button>
      </div>
      <div class="settings-row">
        <div class="row-label" style="color:var(--warn)">Zerar interface<span class="row-desc">Limpa todos os dados (transações, notas, tarefas, hábitos…) mantendo suas preferências de tema e configuração</span></div>
        <button class="btn" onclick="resetInterfaceFresh()" style="background:rgba(255,184,107,0.15);color:var(--warn);border:1px solid rgba(255,184,107,0.4);font-weight:600">🔄 Começar do zero</button>
      </div>
      <div class="settings-row">
        <div class="row-label" style="color:var(--bad)">Zona de perigo<span class="row-desc">Apaga permanentemente todos os dados + configurações</span></div>
        <button class="btn" onclick="resetAllData()" style="background:rgba(255,122,154,0.15);color:#ff7a9a;border:1px solid rgba(255,122,154,0.35);font-weight:600">🗑️ Limpar tudo</button>
      </div>
    </div>

    <div class="settings-section">
      <h4>🔄 Sincronização com Arquivo</h4>
      ${!FS_SUPPORTED ? `
        <div class="file-sync-info" style="border-color:rgba(255,184,107,0.4);color:var(--warn)">
          ⚠️ Seu navegador não suporta gravação direta em arquivos locais.<br>
          Use <strong>Chrome</strong> ou <strong>Edge</strong> para esta funcionalidade. Por enquanto, use o backup manual abaixo.
        </div>
      ` : s.fileSync && fileHandle ? `
        <div class="file-sync-info connected">
          ✓ Conectado · arquivo <code>${escapeHtml(fileHandle.name)}</code> recebe gravações automáticas a cada alteração.
        </div>
        <div class="settings-row">
          <div class="row-label">Forçar gravação<span class="row-desc">Salvar imediatamente no arquivo</span></div>
          <button class="btn btn-secondary" onclick="writeToFile()">💾 Salvar agora</button>
        </div>
        <div class="settings-row">
          <div class="row-label">Reconectar<span class="row-desc">Pedir permissão novamente (se o navegador perdeu acesso)</span></div>
          <button class="btn btn-secondary" onclick="reconnectFile()">🔄 Reconectar</button>
        </div>
        <div class="settings-row">
          <div class="row-label" style="color:var(--bad)">Desconectar arquivo<span class="row-desc">Para de gravar no arquivo. Dados continuam no navegador.</span></div>
          <button class="btn" onclick="disconnectFile()" style="background:rgba(255,122,154,0.15);color:#ff7a9a;border:1px solid rgba(255,122,154,0.35);font-weight:600">Desconectar</button>
        </div>
      ` : s.fileSync && !fileHandle ? `
        <div class="file-sync-info" style="border-color:rgba(255,184,107,0.4);color:var(--warn)">
          ⚠️ Sincronização configurada, mas o navegador perdeu acesso ao arquivo.<br>Clique em <strong>Reconectar</strong> para liberar a permissão novamente.
        </div>
        <div class="settings-row">
          <div class="row-label">Reconectar arquivo<span class="row-desc">Restaurar acesso de gravação</span></div>
          <button class="btn btn-primary" onclick="reconnectFile()">🔗 Reconectar</button>
        </div>
        <div class="settings-row">
          <div class="row-label">Esquecer arquivo<span class="row-desc">Cancelar a sincronização</span></div>
          <button class="btn btn-secondary" onclick="disconnectFile()">Desconectar</button>
        </div>
      ` : `
        <div class="file-sync-info">
          ℹ️ Escolha um arquivo <code>.json</code> no seu computador. A cada alteração na página, o arquivo será atualizado automaticamente — seus dados ficam fora do navegador, num arquivo que você pode fazer backup, mover, sincronizar com Drive/Dropbox, etc.
        </div>
        <div class="settings-row">
          <div class="row-label">Conectar arquivo local<span class="row-desc">Cria ou abre um .json no seu disco</span></div>
          <button class="btn btn-primary" onclick="connectFile()">🔗 Conectar arquivo</button>
        </div>
      `}
    </div>

    <div class="settings-section">
      <h4>ℹ️ Sobre</h4>
      <div class="settings-row">
        <div class="row-label">CORTEX<span class="row-desc">Dashboard pessoal · v1.0 · Local-first</span></div>
        <span style="font-size:11px;color:var(--text-mute);text-transform:uppercase;letter-spacing:0.1em;font-weight:700">Premium Neon</span>
      </div>
    </div>
  `;
}

// Bind drag-and-drop após cada renderização do modal de configurações
const _origRenderSettings = renderSettings;
renderSettings = function(){
  _origRenderSettings.apply(this, arguments);
  bindSidebarDrag();
};

function exportData(){
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cortex-backup-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
function importDataPrompt(){
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'application/json,.json';
  input.onchange = e => {
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if(!data || typeof data !== 'object') throw new Error('Arquivo inválido');
        if(!confirm('⚠️ Isso vai SUBSTITUIR todos os dados atuais. Continuar?')) return;
        state = data;
        save();
        load();
        applySettings();
        renderAll();
        renderSettings();
        alert('✓ Dados importados com sucesso!');
      } catch(err){
        alert('Erro ao importar: ' + err.message);
      }
    };
    reader.readAsText(file);
  };
  input.click();
}
function resetAllData(){
  if(!confirm('⚠️ ATENÇÃO\nIsso vai apagar TODOS os seus dados.\n\nTem certeza?')) return;
  if(!confirm('Última confirmação. Esta ação é IRREVERSÍVEL.\n\nContinuar com a exclusão?')) return;
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(LS_KEY_LEGACY);
  localStorage.removeItem('cortex_pomo');
  location.reload();
}

/**
 * Zera toda a interface (dados de transações, notas, projetos, hábitos, etc.)
 * mas MANTÉM preferências (tema, densidade, cor de acento, ordem da sidebar)
 * e informações pessoais (nome, documentos, contatos de emergência).
 */
function resetInterfaceFresh(){
  if(!confirm('🔄 ZERAR INTERFACE\n\nIsso vai apagar:\n• Transações, notas, mindset, mantras, rascunhos\n• Eventos do calendário, projetos, triggers\n• Tarefas, trackers (livros, metas, etc.)\n• Hábitos (positivos e ruins), treinos\n• Cartões dos Kanbans + conversa do CORTEX\n• Sessões do Pomodoro\n\nVai PRESERVAR:\n• Suas configurações de tema (cor, densidade, etc.)\n• Ordem da sidebar\n• Suas informações pessoais\n\nContinuar?')) return;
  if(!confirm('Última confirmação. Vai apagar todo o conteúdo. OK?')) return;

  // Preserva preferências
  const keepSettings = state.settings;
  const keepInfo = state.info;

  // Limpa dados
  state.transactions = [];
  state.notes = [];
  state.mindset = [];
  state.mantras = [];
  state.events = [];
  state.projects = [];
  state.triggers = [];
  state.drafts = [];
  state.habitsList = [];
  state.shopping = [];
  state.workouts = [];
  state.habits = [];
  state.cortex = { messages: [] };
  state.trackers = {
    todos:[], diet:[], books:[], goals:[], dreams:[], movies:[],
    pHabits:[], routines:[], challenges:[], skills:[], bucket:[],
    analysis: { fears:[], weaknesses:[], strengths:[] }
  };
  // Reseta colunas dos Kanbans para estado inicial vazio
  state.kanbans = {
    pessoal:      { columns: defaultKanban('pessoal') },
    profissional: { columns: defaultKanban('profissional') }
  };

  // Restaura preferências e info
  state.settings = keepSettings;
  state.info = keepInfo;

  // Limpa stats do Pomodoro
  localStorage.removeItem('cortex_pomo');

  save();
  flashStatus('✓ Interface zerada com sucesso');
  setTimeout(() => location.reload(), 600);
}

