/* ============ TOAST ============ */
// Giao diện mới: js/toast.js + css/toast.css (thẻ trắng có icon, tự đoán loại thông báo)
function showToast(msg){
  if(window.DelaToast) return DelaToast(msg, {theme:'shop'});
  const t = document.createElement('div');
  t.className='toast';
  t.textContent = msg;
  document.getElementById('toastWrap').appendChild(t);
  setTimeout(()=>{ t.style.opacity='0'; t.style.transition='opacity .3s'; setTimeout(()=>t.remove(),300); }, 2600);
}

/* ============ THEME ============ */
function toggleTheme(){
  theme = theme==='light'?'dark':'light';
  document.documentElement.classList.toggle('dark', theme==='dark');
  document.querySelectorAll('.mnav-theme').forEach(b=>b.setAttribute('aria-checked', theme==='dark')); // công tắc ở menu mobile
}

