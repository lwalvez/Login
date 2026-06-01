/* =========================================================
   UTILS · helpers genéricos (escape, format, etc)
   ========================================================= */
function escapeHtml(s){
  return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function escapeAttr(s){ return escapeHtml(s); }
function formatDate(s){
  if(!s) return '';
  const [y,m,d] = s.split('-');
  return `${d}/${m}/${y}`;
}
