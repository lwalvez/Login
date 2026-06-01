/* =========================================================
   CORTEX ASSISTANT · chat local que analisa seus dados
   ========================================================= */
let cortexMessages = [];

function renderCortex(){
  cortexMessages = (state.cortex && state.cortex.messages) || [];
  if(!cortexMessages.length){
    cortexMessages.push({id:uid(),role:'assistant',html:welcomeMessage(),time:Date.now()});
    persistCortexChat();
  }
  renderCortexChat();
  updateCortexGreeting();
}
function renderCortexChat(){
  const chat = document.getElementById('cortexChat');
  if(!chat) return;
  chat.innerHTML = cortexMessages.map(m=>{
    const content = m.role === 'user' ? escapeHtml(m.text||m.html||'') : (m.html||escapeHtml(m.text||''));
    return `
      <div class="cortex-msg ${m.role}">
        ${m.role==='assistant' ? `<div class="msg-avatar assistant">🧠</div>` : ''}
        <div class="msg-bubble ${m.role}">${content}</div>
        ${m.role==='user' ? `<div class="msg-avatar user">👤</div>` : ''}
      </div>
    `;
  }).join('');
  chat.scrollTop = chat.scrollHeight;
}
function persistCortexChat(){
  if(cortexMessages.length > 100) cortexMessages = cortexMessages.slice(-100);
  state.cortex = { messages: cortexMessages };
  save();
}
function sendCortex(){
  const input = document.getElementById('cortexInput');
  const text = (input.value || '').trim();
  if(!text) return;
  input.value = '';
  askCortex(text);
}
async function askCortex(question){
  cortexMessages.push({id:uid(),role:'user',text:question,time:Date.now()});
  const typingId = uid();
  cortexMessages.push({id:typingId,role:'assistant',html:`<div class="cortex-typing"><span></span><span></span><span></span></div>`,time:Date.now()});
  renderCortexChat();
  setCortexReactive(true);

  let response = '';
  try{
    response = await askCortexAI(question);
  }catch(err){
    console.warn('CORTEX AI indisponível, usando modo local:', err);
  }

  if(!response){
    response = processQuestion(question);
  }

  const idx = cortexMessages.findIndex(m=>m.id===typingId);
  if(idx>=0) cortexMessages[idx] = {id:typingId,role:'assistant',html:response,time:Date.now()};
  persistCortexChat();
  renderCortexChat();
  setTimeout(()=>setCortexReactive(false), 900);
}

async function askCortexAI(question){
  const payload = {
    message: question,
    appState: getCortexAIState(),
    history: cortexMessages
      .filter(m=>m.role==='user' || m.role==='assistant')
      .slice(-12)
      .map(m=>({ role:m.role, content: stripHtml(m.text || m.html || '') }))
  };

  const res = await fetch('/api/chat', {
    method:'POST',
    headers:{ 'Content-Type':'application/json' },
    body: JSON.stringify(payload)
  });
  if(!res.ok) throw new Error('HTTP '+res.status);
  const data = await res.json();

  if(data.action){
    applyCortexAction(data.action);
  }

  return sanitizeAssistantHtml(data.html || data.reply || '');
}

function getCortexAIState(){
  return {
    info: { name: state.info?.name || '', city: state.info?.city || '', state: state.info?.state || '' },
    today: todayStr(),
    events: (state.events||[]).slice(-80),
    todos: (state.trackers?.todos||[]).slice(-120),
    projects: (state.projects||[]).slice(-80),
    notes: (state.notes||[]).slice(-60).map(n=>({id:n.id,title:n.title,content:(n.content||'').slice(0,500),createdAt:n.createdAt})),
    transactions: (state.transactions||[]).slice(-120),
    bills: (state.bills||[]).slice(-80),
    habits: {
      positives: (state.trackers?.pHabits||[]).slice(-80),
      routines: (state.trackers?.routines||[]).slice(-80),
      bad: (state.habits||[]).slice(-80)
    },
    kanbans: state.kanbans || {},
    shopping: state.shopping || [],
    drafts: (state.drafts||[]).slice(-50)
  };
}

function applyCortexAction(action){
  if(!action || !action.type) return;
  state.trackers ||= {};
  state.trackers.todos ||= [];
  state.events ||= [];
  state.notes ||= [];
  state.projects ||= [];
  state.shopping ||= [];

  if(action.type === 'add_todo' && action.title){
    state.trackers.todos.push({
      id: uid(),
      title: String(action.title).trim(),
      priority: action.priority || 'média',
      dueDate: action.dueDate || '',
      done:false,
      createdAt:new Date().toISOString()
    });
    save();
    if(typeof renderTrackers === 'function') renderTrackers();
  }

  if(action.type === 'add_event' && action.title && action.date){
    state.events.push({
      id: uid(),
      title: String(action.title).trim(),
      date: action.date,
      startTime: action.startTime || '',
      endTime: action.endTime || '',
      allDay: !action.startTime,
      category: action.category || 'outros',
      note: action.note || ''
    });
    save();
    if(typeof renderCalendar === 'function') renderCalendar();
  }

  if(action.type === 'add_note' && (action.title || action.content)){
    state.notes.unshift({
      id: uid(),
      title: action.title || 'Nota rápida',
      content: action.content || '',
      createdAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    });
    save();
    if(typeof renderNotes === 'function') renderNotes();
  }

  if(action.type === 'add_shopping' && action.item){
    state.shopping.push({ id:uid(), text:String(action.item).trim(), done:false, createdAt:new Date().toISOString() });
    save();
  }
}

function stripHtml(value){
  const div = document.createElement('div');
  div.innerHTML = String(value||'');
  return (div.textContent || div.innerText || '').trim();
}

function sanitizeAssistantHtml(value){
  const text = String(value || '').trim();
  if(!text) return '';
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>');
}
function clearCortexChat(){
  if(!confirm('Limpar histórico da conversa com o CORTEX?')) return;
  cortexMessages = [];
  state.cortex = { messages: [] };
  save();
  renderCortex();
}

function welcomeMessage(){
  const name = (state.info?.name || '').split(' ')[0];
  const greet = name ? `Olá, ${escapeHtml(name)}!` : 'Olá!';
  return `
    <div class="cortex-heading">🧠 ${greet}</div>
    <div>Sou seu assistente do CORTEX. Posso te ajudar com:</div>
    <ul class="cortex-list">
      <li><span>📅 <strong>Agenda</strong> · "hoje", "amanhã", "esta semana"</span></li>
      <li><span>✅ <strong>Tarefas</strong> · pendentes, atrasadas, prioridades</span></li>
      <li><span>💰 <strong>Finanças</strong> · saldo, gastos do mês, categorias</span></li>
      <li><span>🎯 <strong>Metas e projetos</strong> · progresso e prazos</span></li>
      <li><span>✨ <strong>Hábitos</strong> · streaks, status de hoje</span></li>
      <li><span>🚫 <strong>Hábitos ruins</strong> · tempo sem recair</span></li>
      <li><span>📚 <strong>Livros, filmes, skills</strong></span></li>
    </ul>
    <div style="margin-top:10px;font-size:12px;color:var(--text-mute)">Use os atalhos acima ou digite uma pergunta livre.</div>
  `;
}
function helpMessage(){ return welcomeMessage(); }
function fallbackResponse(q){
  return `
    <div class="cortex-heading">🤔 Hmm, não entendi</div>
    <div>Não consegui interpretar <em>"${escapeHtml(q)}"</em>.</div>
    <div style="margin-top:8px;font-size:12.5px;color:var(--text-dim)">Tente algo como:</div>
    <ul class="cortex-list">
      <li><span>"resumo de hoje"</span></li>
      <li><span>"tarefas atrasadas"</span></li>
      <li><span>"agenda da semana"</span></li>
      <li><span>"saldo do mês"</span></li>
      <li><span>"minhas metas"</span></li>
      <li><span>"hábitos hoje"</span></li>
    </ul>
  `;
}

function processQuestion(text){
  const q = text.toLowerCase().trim();
  if(!q) return fallbackResponse(text);
  if(/^(ol[áa]|oi|hey|hello|hi|opa|bom dia|boa tarde|boa noite)\b/.test(q)) return welcomeMessage();
  if(/ajuda|help|comando|o que voc[êe] faz|o que voce sabe/.test(q)) return helpMessage();
  if(/resumo.*(geral|tudo|completo)|panorama|vis[ãa]o geral/.test(q)) return generalSummary();
  if(/\bamanh[ãa]\b/.test(q)) return summaryTomorrow();
  if(/\bhoje\b|\bagora\b/.test(q)) return summaryToday();
  if(/\bsemana\b|pr[óo]ximos.*7|7 dias/.test(q)) return summaryWeek();
  if(/\bm[êe]s\b|mensal/.test(q)) return summaryMonth();
  if(/agenda|evento|calend[áa]rio|pr[óo]xim/.test(q)) return upcomingEvents();
  if(/tarefa|to[\s-]?do|pendente|atrasad/.test(q)) return tasksSummary();
  if(/\bmeta|objetivo/.test(q)) return goalsSummary();
  if(/h[áa]bito.*(ruim|mau|negat)|v[íi]cio|reca[íi]/.test(q)) return badHabitsSummary();
  if(/\bstreak\b|h[áa]bito/.test(q)) return habitsSummary();
  if(/projeto/.test(q)) return projectsSummary();
  if(/dinheiro|finan[çc]a|saldo|gast|receit|despes|economi/.test(q)) return financeSummary();
  if(/livro|lendo|leitura/.test(q)) return booksSummary();
  if(/treino|exerc[íi]cio|academia|musc/.test(q)) return workoutsSummary();
  if(/skill|habilidade/.test(q)) return skillsSummary();
  if(/sonho/.test(q)) return dreamsSummary();
  if(/filme/.test(q)) return moviesSummary();
  if(/rotina/.test(q)) return routinesSummary();
  if(/desafio|challenge/.test(q)) return challengesSummary();
  if(/pomodoro|foco|sess[ãa]o/.test(q)) return pomodoroSummary();
  if(/bucket|antes de morrer|sonho.*de vida/.test(q)) return bucketSummary();
  if(/an[áa]lise|medo|fraqueza|ponto forte/.test(q)) return analysisSummary();
  return fallbackResponse(text);
}

/* ---------- summaries ---------- */
function _statChip(icon, value, label, cls=''){
  return `<div class="cortex-stat ${cls}">${icon} <strong>${value}</strong> ${label}</div>`;
}
function _emptyCard(msg){
  return `<div style="margin-top:8px;font-size:12.5px;color:var(--text-mute)">${msg}</div>`;
}

function summaryToday(){
  const today = todayStr();
  const events = (state.events||[]).filter(e=>e.date===today)
    .sort((a,b)=>(a.allDay?'00':a.startTime||'').localeCompare(b.allDay?'00':b.startTime||''));
  const todos = state.trackers?.todos || [];
  const overdue = todos.filter(t=>!t.done && t.dueDate && t.dueDate < today);
  const dueToday = todos.filter(t=>!t.done && t.dueDate === today);
  const phabits = state.trackers?.pHabits || [];
  const hToday = phabits.filter(h=>(h.log||{})[today]).length;
  const routines = state.trackers?.routines || [];
  const rToday = routines.filter(r=>(r.log||{})[today]).length;
  const tm = thisMonth();
  const mTxs = (state.transactions||[]).filter(t=>t.date.startsWith(tm));
  const rec = mTxs.filter(t=>t.type==='receita').reduce((s,t)=>s+Number(t.value),0);
  const des = mTxs.filter(t=>t.type==='despesa').reduce((s,t)=>s+Number(t.value),0);
  const dateLbl = new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});

  let h = `<div class="cortex-heading">📅 Resumo de Hoje</div>`;
  h += `<div class="cortex-sub">${dateLbl}</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('📅', events.length, 'evento(s)');
  h += _statChip('⚠️', overdue.length, 'atrasadas', overdue.length?'bad':'');
  h += _statChip('📋', dueToday.length, 'p/ hoje');
  h += _statChip('✨', `${hToday}/${phabits.length}`, 'hábitos', hToday>=phabits.length && phabits.length?'good':'');
  h += _statChip('🔄', `${rToday}/${routines.length}`, 'rotinas');
  h += _statChip('🍅', pomo.totalToday, 'pomodoros');
  h += `</div>`;

  if(events.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🗓️ Agenda do dia</div><ul class="cortex-list">`;
    events.forEach(e=>{
      const t = e.allDay ? 'Dia inteiro' : (e.startTime + (e.endTime?`–${e.endTime}`:''));
      h += `<li><span><strong>${t}</strong> · ${escapeHtml(e.title)}</span></li>`;
    });
    h += `</ul></div>`;
  }
  if(overdue.length){
    h += `<div class="cortex-card bad"><div class="cortex-card-title">⚠️ Tarefas atrasadas</div><ul class="cortex-list">`;
    overdue.slice(0,5).forEach(t=>{
      const d = Math.floor((Date.now()-new Date(t.dueDate).getTime())/86400000);
      h += `<li><span>${escapeHtml(t.title)} <span class="overdue-tag">(${d} dia${d!==1?'s':''} atrasada)</span></span></li>`;
    });
    if(overdue.length>5) h += `<li style="color:var(--text-mute)"><span>…e mais ${overdue.length-5}</span></li>`;
    h += `</ul></div>`;
  }
  if(dueToday.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📋 Para fazer hoje</div><ul class="cortex-list">`;
    dueToday.forEach(t=>h += `<li><span>${escapeHtml(t.title)}</span></li>`);
    h += `</ul></div>`;
  }
  h += `<div class="cortex-card"><div class="cortex-card-title">💰 Mês atual</div>`;
  h += `<div style="font-size:13px;line-height:1.7">Receitas: <strong style="color:var(--good)">${fmt(rec)}</strong> · Despesas: <strong style="color:var(--bad)">${fmt(des)}</strong><br>Saldo: <strong style="color:${rec-des>=0?'var(--good)':'var(--bad)'}">${fmt(rec-des)}</strong></div></div>`;
  if(!events.length && !overdue.length && !dueToday.length){
    h += _emptyCard('✨ Dia tranquilo! Nenhum evento ou tarefa pendente para hoje.');
  }
  return h;
}

function summaryTomorrow(){
  const d = new Date(); d.setDate(d.getDate()+1);
  const k = toDateStr(d);
  const events = (state.events||[]).filter(e=>e.date===k)
    .sort((a,b)=>(a.allDay?'00':a.startTime||'').localeCompare(b.allDay?'00':b.startTime||''));
  const todos = (state.trackers?.todos||[]).filter(t=>!t.done && t.dueDate===k);
  const dateLbl = d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  let h = `<div class="cortex-heading">⏭️ Amanhã</div>`;
  h += `<div class="cortex-sub">${dateLbl}</div>`;
  h += `<div class="cortex-stats">${_statChip('📅', events.length, 'evento(s)')}${_statChip('📋', todos.length, 'tarefa(s)')}</div>`;
  if(events.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🗓️ Eventos</div><ul class="cortex-list">`;
    events.forEach(e=>{
      const t = e.allDay ? 'Dia inteiro' : (e.startTime + (e.endTime?`–${e.endTime}`:''));
      h += `<li><span><strong>${t}</strong> · ${escapeHtml(e.title)}</span></li>`;
    });
    h += `</ul></div>`;
  }
  if(todos.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📋 Tarefas com prazo amanhã</div><ul class="cortex-list">`;
    todos.forEach(t=>h += `<li><span>${escapeHtml(t.title)}</span></li>`);
    h += `</ul></div>`;
  }
  if(!events.length && !todos.length) h += _emptyCard('Nada agendado para amanhã.');
  return h;
}

function summaryWeek(){
  const now = new Date();
  const ws = state.settings?.weekStart || 0;
  const offset = (now.getDay() - ws + 7) % 7;
  const start = new Date(now); start.setDate(now.getDate()-offset); start.setHours(0,0,0,0);
  const end = new Date(start); end.setDate(start.getDate()+6);
  const ks = toDateStr(start), ke = toDateStr(end);
  const events = (state.events||[]).filter(e=>e.date>=ks && e.date<=ke)
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.startTime||'').localeCompare(b.startTime||''));
  const todos = (state.trackers?.todos||[]).filter(t=>!t.done && t.dueDate && t.dueDate>=ks && t.dueDate<=ke);

  let h = `<div class="cortex-heading">🗓️ Esta Semana</div>`;
  h += `<div class="cortex-sub">${formatDate(ks)} → ${formatDate(ke)}</div>`;
  h += `<div class="cortex-stats">${_statChip('📅', events.length, 'evento(s)')}${_statChip('📋', todos.length, 'tarefa(s) c/ prazo')}</div>`;
  if(events.length){
    const byDay = {};
    events.forEach(e=>{ (byDay[e.date]=byDay[e.date]||[]).push(e); });
    h += `<div class="cortex-card"><div class="cortex-card-title">🗓️ Agenda da semana</div>`;
    Object.keys(byDay).sort().forEach(date=>{
      const d = new Date(date+'T00:00:00');
      const lbl = d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'}).replace('.','');
      h += `<div class="cortex-day-head">${lbl}</div>`;
      byDay[date].forEach(e=>{
        const t = e.allDay ? '(dia todo)' : (e.startTime||'');
        h += `<div style="font-size:12.5px;color:var(--text-dim);padding:2px 0">${t} · ${escapeHtml(e.title)}</div>`;
      });
    });
    h += `</div>`;
  }
  if(todos.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📋 Tarefas com prazo</div><ul class="cortex-list">`;
    todos.sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).forEach(t=>{
      h += `<li><span>${escapeHtml(t.title)} <span style="color:var(--text-mute)">— ${formatDate(t.dueDate)}</span></span></li>`;
    });
    h += `</ul></div>`;
  }
  if(!events.length && !todos.length) h += _emptyCard('Semana sem compromissos agendados.');
  return h;
}

function summaryMonth(){
  const tm = thisMonth();
  const mTxs = (state.transactions||[]).filter(t=>t.date.startsWith(tm));
  const rec = mTxs.filter(t=>t.type==='receita').reduce((s,t)=>s+Number(t.value),0);
  const des = mTxs.filter(t=>t.type==='despesa').reduce((s,t)=>s+Number(t.value),0);
  const events = (state.events||[]).filter(e=>e.date.startsWith(tm)).length;
  const monthLbl = new Date(tm+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});

  // top categorias
  const cats = {};
  mTxs.filter(t=>t.type==='despesa').forEach(t=>cats[t.category]=(cats[t.category]||0)+Number(t.value));
  const top = Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5);

  let h = `<div class="cortex-heading">📊 ${monthLbl}</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('💰', fmt(rec-des), 'saldo', rec-des>=0?'good':'bad');
  h += _statChip('↑', fmt(rec), 'receitas', 'good');
  h += _statChip('↓', fmt(des), 'despesas', 'bad');
  h += _statChip('📅', events, 'eventos');
  h += _statChip('💳', mTxs.length, 'transações');
  h += `</div>`;
  if(top.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🏷️ Top categorias de gasto</div><ul class="cortex-list">`;
    top.forEach(([k,v])=>{
      const pct = des ? Math.round(v/des*100) : 0;
      h += `<li><span><strong style="text-transform:capitalize">${escapeHtml(k)}</strong> — ${fmt(v)} <span style="color:var(--neon)">(${pct}%)</span></span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function upcomingEvents(){
  const today = todayStr();
  const list = (state.events||[]).filter(e=>e.date>=today)
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.startTime||'').localeCompare(b.startTime||''))
    .slice(0,10);
  let h = `<div class="cortex-heading">🗓️ Próximos eventos</div>`;
  h += `<div class="cortex-stats">${_statChip('📅', list.length, 'próximos eventos')}</div>`;
  if(!list.length) return h + _emptyCard('Nenhum evento agendado.');
  h += `<div class="cortex-card"><ul class="cortex-list">`;
  list.forEach(e=>{
    const days = daysUntil(e.date);
    const dlbl = days===0?'hoje':days===1?'amanhã':`em ${days} dias`;
    const t = e.allDay ? 'Dia todo' : e.startTime;
    h += `<li><span><strong>${formatDate(e.date)}</strong> (${dlbl}) · ${t} · ${escapeHtml(e.title)}</span></li>`;
  });
  h += `</ul></div>`;
  return h;
}

function tasksSummary(){
  const today = todayStr();
  const all = state.trackers?.todos || [];
  const overdue = all.filter(t=>!t.done && t.dueDate && t.dueDate < today);
  const dueToday = all.filter(t=>!t.done && t.dueDate === today);
  const pending = all.filter(t=>!t.done);
  const high = pending.filter(t=>t.priority==='high');
  let h = `<div class="cortex-heading">✅ Tarefas</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('⚠️', overdue.length, 'atrasadas', overdue.length?'bad':'');
  h += _statChip('📅', dueToday.length, 'hoje');
  h += _statChip('🔥', high.length, 'prioridade alta', high.length?'warn':'');
  h += _statChip('📋', pending.length, 'pendentes');
  h += `</div>`;
  if(overdue.length){
    h += `<div class="cortex-card bad"><div class="cortex-card-title">⚠️ Atrasadas</div><ul class="cortex-list">`;
    overdue.slice(0,8).forEach(t=>{
      const d = Math.floor((Date.now()-new Date(t.dueDate).getTime())/86400000);
      h += `<li><span>${escapeHtml(t.title)} <span class="overdue-tag">(${d}d)</span></span></li>`;
    });
    h += `</ul></div>`;
  }
  if(high.length){
    h += `<div class="cortex-card warn"><div class="cortex-card-title">🔥 Prioridade alta</div><ul class="cortex-list">`;
    high.slice(0,8).forEach(t=>{
      const due = t.dueDate ? ` <span style="color:var(--text-mute)">— ${formatDate(t.dueDate)}</span>` : '';
      h += `<li><span>${escapeHtml(t.title)}${due}</span></li>`;
    });
    h += `</ul></div>`;
  }
  if(!pending.length) h += _emptyCard('🎉 Tudo em dia! Nenhuma tarefa pendente.');
  return h;
}

function goalsSummary(){
  const list = state.trackers?.goals || [];
  const active = list.filter(g=>g.status==='active');
  const done = list.filter(g=>g.status==='done');
  const avg = active.length ? Math.round(active.reduce((s,g)=>s+(Number(g.progress)||0),0)/active.length) : 0;
  let h = `<div class="cortex-heading">🎯 Metas</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('🚀', active.length, 'ativas');
  h += _statChip('✓', done.length, 'concluídas', 'good');
  h += _statChip('📊', avg+'%', 'progresso médio');
  h += `</div>`;
  if(active.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🎯 Metas em andamento</div><ul class="cortex-list">`;
    active.sort((a,b)=>(b.progress||0)-(a.progress||0)).forEach(g=>{
      const dl = g.deadline ? ` · prazo ${formatDate(g.deadline)}` : '';
      h += `<li><span><strong>${escapeHtml(g.title)}</strong> — <span style="color:var(--neon)">${g.progress||0}%</span>${dl}</span></li>`;
    });
    h += `</ul></div>`;
  } else h += _emptyCard('Nenhuma meta ativa. Que tal definir uma?');
  return h;
}

function habitsSummary(){
  const list = state.trackers?.pHabits || [];
  const today = todayStr();
  const doneToday = list.filter(h=>(h.log||{})[today]).length;
  function streak(h){
    let s=0; for(let i=0;i<365;i++){
      const d=new Date(); d.setDate(d.getDate()-i);
      if((h.log||{})[toDateStr(d)]) s++; else if(i>0) break;
    } return s;
  }
  const streaks = list.map(streak);
  const maxS = streaks.length ? Math.max(...streaks) : 0;
  let h = `<div class="cortex-heading">✨ Hábitos</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('✓', `${doneToday}/${list.length}`, 'hoje', doneToday>=list.length && list.length?'good':'');
  h += _statChip('🔥', maxS, 'maior streak');
  h += `</div>`;
  if(list.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">✨ Status hoje</div><ul class="cortex-list">`;
    list.forEach((it,i)=>{
      const done = (it.log||{})[today];
      h += `<li><span>${it.emoji||'✨'} <strong>${escapeHtml(it.name)}</strong> ${done?'<span style="color:var(--good)">✓ feito</span>':'<span style="color:var(--text-mute)">⌛ pendente</span>'} · streak ${streaks[i]} dias</span></li>`;
    });
    h += `</ul></div>`;
  } else h += _emptyCard('Nenhum hábito configurado.');
  return h;
}

function badHabitsSummary(){
  const list = state.habits || [];
  let h = `<div class="cortex-heading">🚫 Hábitos Ruins</div>`;
  h += `<div class="cortex-stats">${_statChip('📊', list.length, 'rastreados')}</div>`;
  if(!list.length) return h + _emptyCard('Nenhum hábito ruim rastreado.');
  h += `<div class="cortex-card"><div class="cortex-card-title">Tempo desde última recaída</div><ul class="cortex-list">`;
  list.forEach(it=>{
    const diff = Date.now() - it.since;
    const d = Math.floor(diff/86400000);
    const hr = Math.floor((diff%86400000)/3600000);
    const status = d<1?'<span style="color:var(--bad)">Recente</span>':d<7?'<span style="color:var(--warn)">Construindo</span>':d<30?'<span style="color:var(--neon-4)">Firme</span>':'<span style="color:var(--good)">Sólido</span>';
    h += `<li><span>${it.emoji||'🚫'} <strong>${escapeHtml(it.name)}</strong> — ${d}d ${hr}h · ${status}</span></li>`;
  });
  h += `</ul></div>`;
  return h;
}

function projectsSummary(){
  const list = state.projects || [];
  const active = list.filter(p=>p.status==='ativo');
  const done = list.filter(p=>p.status==='concluido');
  const overdue = active.filter(p=>p.deadline && p.deadline < todayStr());
  let h = `<div class="cortex-heading">🚀 Projetos</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('🚀', active.length, 'ativos');
  h += _statChip('✓', done.length, 'concluídos', 'good');
  h += _statChip('⚠️', overdue.length, 'atrasados', overdue.length?'bad':'');
  h += `</div>`;
  if(active.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🚀 Em andamento</div><ul class="cortex-list">`;
    active.forEach(p=>{
      const pct = projectProgress(p);
      const days = p.deadline ? daysUntil(p.deadline) : null;
      const dlbl = days===null?'':days<0?` <span class="overdue-tag">(${-days}d atrasado)</span>`:` · ${days}d restantes`;
      h += `<li><span><strong>${escapeHtml(p.name)}</strong> — <span style="color:var(--neon)">${pct}%</span>${dlbl}</span></li>`;
    });
    h += `</ul></div>`;
  } else h += _emptyCard('Nenhum projeto ativo.');
  return h;
}

function financeSummary(){
  const tm = thisMonth();
  const mTxs = (state.transactions||[]).filter(t=>t.date.startsWith(tm));
  const rec = mTxs.filter(t=>t.type==='receita').reduce((s,t)=>s+Number(t.value),0);
  const des = mTxs.filter(t=>t.type==='despesa').reduce((s,t)=>s+Number(t.value),0);
  const saldo = rec - des;
  const today = todayStr();
  const todayTxs = (state.transactions||[]).filter(t=>t.date===today);
  const todayDes = todayTxs.filter(t=>t.type==='despesa').reduce((s,t)=>s+Number(t.value),0);

  let h = `<div class="cortex-heading">💰 Finanças</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('💵', fmt(saldo), 'saldo do mês', saldo>=0?'good':'bad');
  h += _statChip('↑', fmt(rec), 'receitas', 'good');
  h += _statChip('↓', fmt(des), 'despesas', 'bad');
  h += _statChip('📆', fmt(todayDes), 'gasto hoje');
  h += `</div>`;
  const cats = {};
  mTxs.filter(t=>t.type==='despesa').forEach(t=>cats[t.category]=(cats[t.category]||0)+Number(t.value));
  const top = Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5);
  if(top.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🏷️ Onde foi seu dinheiro</div><ul class="cortex-list">`;
    top.forEach(([k,v])=>{
      const pct = des ? Math.round(v/des*100) : 0;
      h += `<li><span style="text-transform:capitalize"><strong>${escapeHtml(k)}</strong> — ${fmt(v)} <span style="color:var(--neon)">(${pct}%)</span></span></li>`;
    });
    h += `</ul></div>`;
  }
  const recent = [...mTxs].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  if(recent.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📋 Últimas transações</div><ul class="cortex-list">`;
    recent.forEach(t=>{
      const sign = t.type==='despesa'?'−':'+';
      const col = t.type==='despesa'?'var(--bad)':'var(--good)';
      h += `<li><span>${formatDate(t.date)} · ${escapeHtml(t.desc)} — <strong style="color:${col}">${sign} ${fmt(t.value)}</strong></span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function booksSummary(){
  const list = state.trackers?.books || [];
  const reading = list.filter(b=>b.status==='lendo');
  const finished = list.filter(b=>b.status==='lido');
  const queue = list.filter(b=>b.status==='quero');
  let h = `<div class="cortex-heading">📚 Livros</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('📖', reading.length, 'lendo agora');
  h += _statChip('✓', finished.length, 'lidos', 'good');
  h += _statChip('📋', queue.length, 'na fila');
  h += `</div>`;
  if(reading.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📖 Lendo</div><ul class="cortex-list">`;
    reading.forEach(b=>{
      const pct = b.pages ? Math.round((Number(b.currentPage)||0)/Number(b.pages)*100) : 0;
      h += `<li><span><strong>${escapeHtml(b.title)}</strong>${b.author?` — ${escapeHtml(b.author)}`:''} · pg ${b.currentPage||0}/${b.pages||'?'} (${pct}%)</span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function workoutsSummary(){
  const list = [...(state.workouts||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const week = list.filter(w=>{
    const days = (Date.now()-new Date(w.date).getTime())/86400000;
    return days <= 7;
  });
  const totalMin = list.reduce((s,w)=>s+(Number(w.duration)||0),0);
  let h = `<div class="cortex-heading">🏋️ Treinos</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('💪', week.length, 'nos últimos 7 dias', week.length>=4?'good':'');
  h += _statChip('📊', list.length, 'total registrados');
  h += _statChip('⏱️', totalMin+' min', 'tempo total');
  h += `</div>`;
  if(list.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🏋️ Treinos recentes</div><ul class="cortex-list">`;
    list.slice(0,5).forEach(w=>{
      h += `<li><span><strong>${escapeHtml(w.name)}</strong> · ${formatDate(w.date)} · ${w.duration}min · ${escapeHtml(w.type)}</span></li>`;
    });
    h += `</ul></div>`;
  } else h += _emptyCard('Nenhum treino registrado.');
  return h;
}

function skillsSummary(){
  const list = state.trackers?.skills || [];
  const totalH = list.reduce((s,k)=>s+(Number(k.hours)||0),0);
  const inProgress = list.filter(k=>(Number(k.currentLevel)||0)<(Number(k.targetLevel)||0));
  let h = `<div class="cortex-heading">🧩 Skills</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('🎓', list.length, 'total');
  h += _statChip('📈', inProgress.length, 'em desenvolvimento');
  h += _statChip('⏱️', totalH+' h', 'investidas');
  h += `</div>`;
  if(list.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">🧩 Nível atual</div><ul class="cortex-list">`;
    list.forEach(k=>{
      h += `<li><span><strong>${escapeHtml(k.name)}</strong> · ${k.currentLevel||0}/10 → meta ${k.targetLevel||10} · ${k.hours||0}h</span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function dreamsSummary(){
  const list = state.trackers?.dreams || [];
  const tm = thisMonth();
  const mo = list.filter(d=>(d.date||'').startsWith(tm)).length;
  const lucid = list.filter(d=>d.lucid).length;
  let h = `<div class="cortex-heading">💭 Sonhos</div>`;
  h += `<div class="cortex-stats">${_statChip('📊', list.length, 'total')}${_statChip('📆', mo, 'este mês')}${_statChip('✨', lucid, 'lúcidos')}</div>`;
  return h;
}

function moviesSummary(){
  const list = state.trackers?.movies || [];
  const watched = list.filter(m=>m.status==='visto');
  const queue = list.filter(m=>m.status==='quero');
  let h = `<div class="cortex-heading">🎬 Filmes</div>`;
  h += `<div class="cortex-stats">${_statChip('✓', watched.length, 'vistos', 'good')}${_statChip('📋', queue.length, 'watchlist')}</div>`;
  if(queue.length){
    h += `<div class="cortex-card"><div class="cortex-card-title">📋 Próximos a assistir</div><ul class="cortex-list">`;
    queue.slice(0,5).forEach(m=>h += `<li><span>${escapeHtml(m.title)}${m.year?` (${m.year})`:''}</span></li>`);
    h += `</ul></div>`;
  }
  return h;
}

function routinesSummary(){
  const list = state.trackers?.routines || [];
  const today = todayStr();
  const doneToday = list.filter(r=>(r.log||{})[today]).length;
  let h = `<div class="cortex-heading">🔄 Rotinas</div>`;
  h += `<div class="cortex-stats">${_statChip('✓', `${doneToday}/${list.length}`, 'feitas hoje')}</div>`;
  if(list.length){
    h += `<div class="cortex-card"><ul class="cortex-list">`;
    list.forEach(r=>{
      const done = (r.log||{})[today];
      h += `<li><span><strong>${escapeHtml(r.name)}</strong> · ${r.time} ${done?'<span style="color:var(--good)">✓</span>':'<span style="color:var(--text-mute)">⌛</span>'}</span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function challengesSummary(){
  const list = state.trackers?.challenges || [];
  let h = `<div class="cortex-heading">🏆 Desafios</div>`;
  h += `<div class="cortex-stats">${_statChip('🏁', list.length, 'desafios')}</div>`;
  if(list.length){
    h += `<div class="cortex-card"><ul class="cortex-list">`;
    list.forEach(c=>{
      const completed = (c.completedDays||[]).length;
      const pct = c.days ? Math.round(completed/c.days*100) : 0;
      h += `<li><span><strong>${escapeHtml(c.title)}</strong> — ${completed}/${c.days} (${pct}%)</span></li>`;
    });
    h += `</ul></div>`;
  }
  return h;
}

function pomodoroSummary(){
  let h = `<div class="cortex-heading">🍅 Pomodoro</div>`;
  h += `<div class="cortex-stats">${_statChip('🍅', pomo.totalToday, 'sessões hoje')}${_statChip('🔥', pomo.sessionsInCycle, 'no ciclo atual')}</div>`;
  h += _emptyCard(`Modo atual: <strong>${pomo.mode==='idle'?'parado':pomo.mode==='work'?'foco':pomo.mode==='shortBreak'?'pausa curta':'pausa longa'}</strong>`);
  return h;
}

function bucketSummary(){
  const list = state.trackers?.bucket || [];
  const done = list.filter(b=>b.done);
  let h = `<div class="cortex-heading">⭐ Bucket List</div>`;
  h += `<div class="cortex-stats">${_statChip('🎯', list.length, 'sonhos')}${_statChip('✓', done.length, 'realizados', 'good')}${_statChip('📊', list.length?Math.round(done.length/list.length*100)+'%':'0%', 'progresso de vida')}</div>`;
  return h;
}

function analysisSummary(){
  const a = state.trackers?.analysis || {fears:[],weaknesses:[],strengths:[]};
  let h = `<div class="cortex-heading">🔍 Autoconhecimento</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('😨', a.fears.length, 'medos', 'bad');
  h += _statChip('⚠️', a.weaknesses.length, 'fraquezas', 'warn');
  h += _statChip('💪', a.strengths.length, 'pontos fortes', 'good');
  h += `</div>`;
  return h;
}

function generalSummary(){
  const today = todayStr();
  const events = (state.events||[]).filter(e=>e.date===today).length;
  const overdue = (state.trackers?.todos||[]).filter(t=>!t.done && t.dueDate && t.dueDate<today).length;
  const phabits = state.trackers?.pHabits || [];
  const hToday = phabits.filter(h=>(h.log||{})[today]).length;
  const tm = thisMonth();
  const mTxs = (state.transactions||[]).filter(t=>t.date.startsWith(tm));
  const rec = mTxs.filter(t=>t.type==='receita').reduce((s,t)=>s+Number(t.value),0);
  const des = mTxs.filter(t=>t.type==='despesa').reduce((s,t)=>s+Number(t.value),0);
  const active = (state.projects||[]).filter(p=>p.status==='ativo').length;
  const actGoals = (state.trackers?.goals||[]).filter(g=>g.status==='active').length;

  let h = `<div class="cortex-heading">📊 Panorama Geral</div>`;
  h += `<div class="cortex-sub">${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>`;
  h += `<div class="cortex-stats">`;
  h += _statChip('📅', events, 'eventos hoje');
  h += _statChip('⚠️', overdue, 'atrasadas', overdue?'bad':'');
  h += _statChip('✨', `${hToday}/${phabits.length}`, 'hábitos hoje');
  h += _statChip('💵', fmt(rec-des), 'saldo mês', rec-des>=0?'good':'bad');
  h += _statChip('🚀', active, 'projetos ativos');
  h += _statChip('🎯', actGoals, 'metas ativas');
  h += _statChip('🍅', pomo.totalToday, 'pomodoros');
  h += `</div>`;
  h += `<div style="margin-top:10px;font-size:12px;color:var(--text-mute)">💡 Dica: peça mais detalhes sobre qualquer uma dessas áreas (ex: "tarefas", "finanças", "projetos").</div>`;
  return h;
}

/* =========================================================
   CORTEX SPHERE · liga/desliga o efeito de partículas
   ========================================================= */
function toggleCortexSphere(value){
  if(typeof value === 'boolean'){
    state.settings.cortexSphereEnabled = value;
  } else {
    state.settings.cortexSphereEnabled = state.settings.cortexSphereEnabled === false;
  }
  save();
  applyCortexSphere();
}
function applyCortexSphere(){
  const enabled = state.settings.cortexSphereEnabled !== false;
  const wrap = document.getElementById('cortexCanvasWrap');
  if(wrap) wrap.style.display = enabled ? 'grid' : 'none';

  if(enabled){
    if(!cortexParticles) initCortexHero();
    else if(!cortexParticles.running){
      cortexParticles.running = true;
      requestAnimationFrame(cortexParticles.animate);
    }
  } else {
    if(cortexParticles) cortexParticles.stop();
  }
  // sphere control: emoji button
  const ctrl = document.getElementById('cortexSphereControl');
  const icon = document.getElementById('sphereToggleIcon');
  if(ctrl){
    ctrl.classList.toggle('is-on', enabled);
    ctrl.classList.toggle('is-off', !enabled);
    ctrl.title = enabled ? 'Esfera ligada · clique para desligar' : 'Esfera desligada · clique para ligar';
  }
  if(icon) icon.textContent = enabled ? '🌌' : '⚪';
}

/* =========================================================
   CORTEX HERO · partículas reativas + saudação dinâmica
   ========================================================= */
let cortexParticles = null;

class ParticleSphere {
  constructor(canvas){
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.reactive = false;
    this.intensity = 0;       // 0 = idle, 1 = respondendo
    this.rotation = 0;
    this.running = true;
    this.init();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }
  init(){
    const count = 8000;
    const radius = 1200; // canvas 2880 · radius 1200 = mantém densidade visual ~2× maior
    for(let i = 0; i < count; i++){
      // distribuição esférica uniforme
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const phi = Math.acos(u);
      const r = radius * (0.86 + Math.random() * 0.18);
      this.particles.push({
        baseR: r,
        theta, phi,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.0015 + Math.random() * 0.003,
        size: 1.6 + Math.random() * 3.6,
        opacity: 0.4 + Math.random() * 0.6
      });
    }
  }
  setReactive(active){
    this.reactive = active;
  }
  stop(){ this.running = false; }
  animate(){
    if(!this.running) return;
    const target = this.reactive ? 1 : 0;
    this.intensity += (target - this.intensity) * 0.07;

    const ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    const cx = w / 2, cy = h / 2;

    // Fade dos frames anteriores SEM pintar quadrado (destination-out)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0, 0, 0, ${0.18 - this.intensity * 0.05})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';

    this.rotation += 0.0018 + this.intensity * 0.009;
    const t = performance.now();
    const pulseAmp = 0.04 + this.intensity * 0.12;

    // Cor de acento do tema
    const root = getComputedStyle(document.documentElement);
    const neon = root.getPropertyValue('--neon').trim() || '#b061ff';
    const [nr, ng, nb] = this._hexToRgb(neon);

    const cosR = Math.cos(this.rotation);
    const sinR = Math.sin(this.rotation);

    const projected = [];
    for(let i = 0; i < this.particles.length; i++){
      const p = this.particles[i];
      const pulse = 1 + Math.sin(t * p.wobbleSpeed + p.wobble) * pulseAmp;
      const r = p.baseR * pulse;
      const sx = Math.sin(p.phi);
      const x0 = r * sx * Math.cos(p.theta);
      const y0 = r * sx * Math.sin(p.theta);
      const z0 = r * Math.cos(p.phi);
      // rotação em Y
      const x = x0 * cosR - z0 * sinR;
      const z = x0 * sinR + z0 * cosR;
      // projeção perspectiva (ajustada pra esfera 2× — canvas 2880)
      const fov = 1800;
      const scale = fov / (fov + z + 1400);
      projected.push({
        sx: cx + x * scale,
        sy: cy + y0 * scale,
        z,
        size: p.size * scale * (0.9 + this.intensity * 0.6),
        opacity: p.opacity * (0.45 + scale * 0.55)
      });
    }
    projected.sort((a, b) => a.z - b.z);

    for(let i = 0; i < projected.length; i++){
      const p = projected[i];
      const idle = 1 - this.intensity;
      // mistura entre branco frio (idle) e neon de acento (reactive)
      const r = Math.round(220 * idle + nr * this.intensity);
      const g = Math.round(210 * idle + ng * this.intensity);
      const b = Math.round(245 * idle + nb * this.intensity);
      const alpha = Math.min(1, p.opacity * (0.55 + this.intensity * 0.45));
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(0.3, p.size), 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(this.animate);
  }
  _hexToRgb(hex){
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if(!m) return [176, 97, 255];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
}

function initCortexHero(){
  if(state.settings?.cortexSphereEnabled === false){
    updateCortexGreeting();
    return;
  }
  const canvas = document.getElementById('cortexCanvas');
  if(!canvas) return;
  if(cortexParticles){ cortexParticles.stop(); }
  cortexParticles = new ParticleSphere(canvas);
  updateCortexGreeting();
}
function updateCortexGreeting(){
  const el = document.getElementById('cortexGreeting');
  if(!el) return;
  const hour = new Date().getHours();
  let salu = 'Bom dia';
  if(hour >= 12 && hour < 18) salu = 'Boa tarde';
  else if(hour >= 18 || hour < 5) salu = 'Boa noite';
  const name = (state.info?.name || '').split(' ')[0];
  const treat = name ? name : 'Mestre';
  el.textContent = `${salu}, ${treat}. O que faremos hoje?`;
}
function setCortexReactive(active){
  if(cortexParticles) cortexParticles.setReactive(active);
  const wrap = document.getElementById('cortexCanvasWrap');
  if(wrap) wrap.classList.toggle('reactive', active);
}

