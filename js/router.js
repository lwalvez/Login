/* =========================================================
   ROUTING
   ========================================================= */
// Event delegation: sobrevive a reconstruções dinâmicas da nav
document.querySelector('.nav').addEventListener('click', e => {
  const btn = e.target.closest('.nav-item');
  if(!btn) return;
  const p = btn.dataset.page;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b === btn));
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('active', s.dataset.page === p));
  renderAll();
});

function closeModal(id){ document.getElementById(id).classList.remove('show'); }
function openModal(id){ document.getElementById(id).classList.add('show'); }
document.querySelectorAll('.modal-backdrop').forEach(m=>{
  m.addEventListener('click',e=>{ if(e.target===m) m.classList.remove('show'); });
});

