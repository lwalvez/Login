/* =========================================================
   MAIN · orquestra render + boot da aplicação
   ========================================================= */

function renderAll(){
  renderCortex();
  renderInfo();
  renderDashboard();
  renderTransactions();
  renderCalendar();
  renderTasks();
  renderTriggers();
  renderHabitsPage();
  renderNotes('notes');
  renderNotes('mindset');
  renderNotes('mantras');
  renderWorkouts();
  renderHabits();
  renderTrackersPage();
  renderProjects();
  renderKanbans();
  renderDrafts();
  renderVault();
  renderBills();
  if(typeof renderDynCards === 'function') renderDynCards();
}

/* boot */
load();
applySettings();
// garante CORTEX como página ativa no carregamento
document.querySelectorAll('.page').forEach(s=>s.classList.toggle('active', s.dataset.page==='cortex'));
document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active', b.dataset.page==='cortex'));
renderAll();
applyDashboardView();
applyClockVisibility();
pomoLoad();
initFileSync();
initCortexHero();
applyCortexSphere();
// re-saudação a cada minuto caso a hora mude (manhã→tarde)
setInterval(updateCortexGreeting, 60000);
window.addEventListener('beforeunload', ()=>{
  if(fileHandle && state.settings?.fileSync){
    try { writeToFile(); } catch(_){}
  }
});
