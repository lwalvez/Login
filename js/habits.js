/* =========================================================
   HÁBITOS · sistema completo (positivos)
   ========================================================= */
const HABIT_COLORS = ['#b061ff','#e26bff','#39d4ff','#5cffb1','#ffb86b','#ff7a9a','#ff8c50','#7e6aa8','#ffd700','#00ff41'];

function defaultHabitsList(){ return []; }
function hbpStreak(h){
  let s = 0;
  for(let i=0; i<730; i++){
    const d = new Date(); d.setDate(d.getDate() - i);
    if((h.log||{})[toDateStr(d)]) s++;
    else if(i > 0) break;
  }
  return s;
}
function hbpLongestStreak(h){
  const dates = Object.keys(h.log||{}).filter(k => (h.log||{})[k]).sort();
  if(!dates.length) return 0;
  let longest = 1, current = 1;
  for(let i=1; i<dates.length; i++){
    const diff = Math.round((new Date(dates[i]) - new Date(dates[i-1])) / 86400000);
    if(diff === 1) current++;
    else current = 1;
    if(current > longest) longest = current;
  }
  return longest;
}
function hbpCompletionRate(h, days=30){
  let done = 0;
  for(let i=0; i<days; i++){
    const d = new Date(); d.setDate(d.getDate() - i);
    if((h.log||{})[toDateStr(d)]) done++;
  }
  return Math.round(done/days*100);
}
function renderHabitsPage(){
  const list = (state.habitsList||[]).filter(h => !h.archived);
  const today = todayStr();

  // Stats
  const statsEl = document.getElementById('hbpStats');
  if(statsEl){
    const doneToday = list.filter(h => (h.log||{})[today]).length;
    const streaks = list.map(hbpStreak);
    const avgStreak = streaks.length ? Math.round(streaks.reduce((a,b)=>a+b,0)/streaks.length) : 0;
    const maxStreak = streaks.length ? Math.max(...streaks) : 0;
    statsEl.innerHTML = [
      statCard('Hábitos Ativos', list.length, '', '#b061ff'),
      statCard('Concluídos Hoje', `${doneToday}/${list.length}`, '', (doneToday>=list.length && list.length)?'#5cffb1':'#39d4ff'),
      statCard('Streak Médio', avgStreak+' dias', '', '#ffb86b'),
      statCard('Maior Streak', maxStreak+' dias', '', '#e26bff'),
    ].join('');
  }

  // Today
  const todayEl = document.getElementById('hbpTodayRow');
  if(todayEl){
    if(!list.length){
      todayEl.innerHTML = '<div style="color:var(--text-mute);font-size:13px;padding:14px 0">Nenhum hábito ainda — clique em <strong>+ Novo Hábito</strong> para começar.</div>';
    } else {
      todayEl.innerHTML = list.map(h => {
        const done = !!(h.log||{})[today];
        const streak = hbpStreak(h);
        return `
          <div class="habit-today-card ${done?'done':''}" style="--h-color:${h.color||'#b061ff'}" onclick="toggleHabitDay('${h.id}','${today}')">
            <div class="habit-today-emoji">${escapeHtml(h.emoji||'✨')}</div>
            <div class="habit-today-info">
              <div class="ht-name">${escapeHtml(h.name)}</div>
              <div class="ht-streak">🔥 ${streak} dias${h.targetTime && h.targetTime!=='qualquer' ? ' · '+escapeHtml(h.targetTime) : ''}</div>
            </div>
            <div class="habit-today-check"></div>
          </div>
        `;
      }).join('');
    }
  }

  // List with heatmap
  const listEl = document.getElementById('hbpListGrid');
  if(listEl){
    if(!list.length){
      listEl.innerHTML = '<div class="empty-tracker" style="grid-column:1/-1">✨ Nenhum hábito cadastrado.<br>Crie o primeiro e comece a construir sua melhor versão!</div>';
    } else {
      listEl.innerHTML = list.map(h => {
        const streak = hbpStreak(h);
        const longest = hbpLongestStreak(h);
        const rate = hbpCompletionRate(h);
        const doneToday = !!(h.log||{})[today];
        const days = [];
        for(let i=29; i>=0; i--){
          const d = new Date(); d.setDate(d.getDate() - i);
          const k = toDateStr(d);
          days.push({date:k, done:!!(h.log||{})[k], isToday:k===today});
        }
        return `
          <div class="habit-pro-card" style="--h-color:${h.color||'#b061ff'}">
            <div class="habit-pro-head">
              <div class="habit-pro-emoji">${escapeHtml(h.emoji||'✨')}</div>
              <div class="habit-pro-title-block">
                <h4 class="habit-pro-name">${escapeHtml(h.name)}</h4>
                <div class="habit-pro-meta">
                  ${h.category ? `<span class="badge-pill">${escapeHtml(h.category)}</span>` : ''}
                  ${(h.targetTime && h.targetTime !== 'qualquer') ? `<span class="badge-pill cyan">${escapeHtml(h.targetTime)}</span>` : ''}
                  ${h.type === 'weekly' ? `<span class="badge-pill warn">${h.frequency||3}×/semana</span>` : '<span class="badge-pill green">diário</span>'}
                </div>
              </div>
              <div class="habit-pro-actions">
                <button class="btn-icon" onclick="openHabitItemModal('${h.id}')" title="Editar">✏️</button>
                <button class="btn-icon" onclick="deleteHabitItem('${h.id}')" style="color:#ff7a9a" title="Excluir">🗑️</button>
              </div>
            </div>
            <div class="habit-pro-stats">
              <div class="habit-stat">
                <div class="habit-stat-value">🔥 ${streak}</div>
                <div class="habit-stat-label">Streak</div>
              </div>
              <div class="habit-stat">
                <div class="habit-stat-value">${longest}</div>
                <div class="habit-stat-label">Maior</div>
              </div>
              <div class="habit-stat">
                <div class="habit-stat-value">${rate}%</div>
                <div class="habit-stat-label">30d</div>
              </div>
            </div>
            <div class="habit-heatmap">
              ${days.map(d => `<div class="habit-day-dot ${d.done?'done':''} ${d.isToday?'today':''}" title="${d.date}${d.done?' ✓':''}"></div>`).join('')}
            </div>
            <button class="habit-pro-toggle ${doneToday?'done':''}" onclick="toggleHabitDay('${h.id}','${today}')">
              ${doneToday ? '✓ Feito hoje' : '○ Marcar como feito hoje'}
            </button>
            ${h.notes ? `<div class="habit-pro-notes">${escapeHtml(h.notes)}</div>` : ''}
          </div>
        `;
      }).join('');
    }
  }
}
function toggleHabitDay(id, date){
  const h = state.habitsList.find(x => x.id === id);
  if(!h) return;
  h.log = h.log || {};
  if(h.log[date]) delete h.log[date];
  else h.log[date] = true;
  save();
  renderHabitsPage();
}
function renderHbpColors(selected){
  const row = document.getElementById('hbpColorRow');
  if(!row) return;
  row.innerHTML = HABIT_COLORS.map(c => `
    <div class="color-opt ${c===selected?'selected':''}" style="background:${c};color:${c}" onclick="pickHbpColor('${c}')"></div>
  `).join('');
}
function pickHbpColor(c){
  document.getElementById('hbpColor').value = c;
  renderHbpColors(c);
}
function openHabitItemModal(id){
  const form = document.getElementById('habitItemForm');
  form.reset();
  document.getElementById('hbpId').value = '';
  document.getElementById('hbpColor').value = HABIT_COLORS[0];
  document.getElementById('hbpEmoji').value = '✨';
  document.getElementById('hbpType').value = 'daily';
  document.getElementById('hbpFreqField').style.display = 'none';
  document.getElementById('hbpTime').value = 'qualquer';
  renderHbpColors(HABIT_COLORS[0]);
  document.getElementById('hbpDeleteBtn').style.display = 'none';
  document.getElementById('hbpModalTitle').textContent = 'Novo Hábito';
  if(id){
    const h = state.habitsList.find(x => x.id === id);
    if(h){
      document.getElementById('hbpId').value = h.id;
      document.getElementById('hbpName').value = h.name;
      document.getElementById('hbpEmoji').value = h.emoji||'✨';
      document.getElementById('hbpCategory').value = h.category||'';
      document.getElementById('hbpTime').value = h.targetTime||'qualquer';
      document.getElementById('hbpType').value = h.type||'daily';
      document.getElementById('hbpFrequency').value = h.frequency||3;
      document.getElementById('hbpFreqField').style.display = (h.type==='weekly') ? '' : 'none';
      document.getElementById('hbpColor').value = h.color || HABIT_COLORS[0];
      renderHbpColors(h.color || HABIT_COLORS[0]);
      document.getElementById('hbpNotes').value = h.notes||'';
      document.getElementById('hbpDeleteBtn').style.display = '';
      document.getElementById('hbpModalTitle').textContent = 'Editar Hábito';
    }
  }
  openModal('habitItemModal');
}
function saveHabitItem(e){
  e.preventDefault();
  const id = document.getElementById('hbpId').value;
  const data = {
    name: document.getElementById('hbpName').value.trim(),
    emoji: document.getElementById('hbpEmoji').value.trim() || '✨',
    category: document.getElementById('hbpCategory').value.trim(),
    targetTime: document.getElementById('hbpTime').value,
    type: document.getElementById('hbpType').value,
    frequency: Number(document.getElementById('hbpFrequency').value) || 7,
    color: document.getElementById('hbpColor').value || HABIT_COLORS[0],
    notes: document.getElementById('hbpNotes').value.trim(),
  };
  if(id){
    const h = state.habitsList.find(x => x.id === id);
    Object.assign(h, data);
  } else {
    state.habitsList.push({id:uid(), ...data, log:{}, archived:false, createdAt:new Date().toISOString()});
  }
  save();
  closeModal('habitItemModal');
  renderHabitsPage();
}
function deleteHabitItem(idArg){
  const id = idArg || document.getElementById('hbpId').value;
  if(!id) return;
  if(!confirm('Excluir este hábito? Todo o histórico será perdido permanentemente.')) return;
  state.habitsList = state.habitsList.filter(h => h.id !== id);
  save();
  if(document.getElementById('habitItemModal').classList.contains('show')) closeModal('habitItemModal');
  renderHabitsPage();
}

