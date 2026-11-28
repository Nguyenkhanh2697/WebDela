/* ============ SEARCH ============ */
function openSearch(){
  document.getElementById('overlayBg').classList.add('show');
  document.getElementById('searchPanel').classList.add('show');
  document.getElementById('searchInput').value='';
  renderSearch();
  setTimeout(()=>document.getElementById('searchInput').focus(),300);
}
function renderSearch(){
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const popular = currentLang==='en' ? ['Dresses','Knitwear','Denim','Sale','Sets'] : ['Đầm', 'Áo len', 'Denim', 'Sale', 'Set đồ'];
  document.getElementById('searchSuggestions').innerHTML = popular.map(label=>`<span class="chip" onclick="document.getElementById('searchInput').value='${label}';renderSearch();">${label}</span>`).join('');
  let results = q ? visibleProducts().filter(p=>productName(p).toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || catName(p.cat).toLowerCase().includes(q)) : visibleProducts().slice(0,8);
  if(q) fbq('track','Search',{search_string:q});
  document.getElementById('searchResultsGrid').innerHTML = results.slice(0,8).map(p=>`
    <div class="card" onclick="closeAllOverlays();openProduct('${p.id}')" style="cursor:pointer;">
      <div class="card-img"><img class="img1" src="${p.img1}" onload="this.parentElement.classList.add('img-loaded')" onerror="this.parentElement.classList.add('img-loaded')"></div>
      <div class="card-info"><h3 style="font-size:13.5px;">${productName(p)}</h3><div class="mono" style="font-size:12px;">${fmtVND(p.price)}</div></div>
    </div>
  `).join('') || `<div class="empty-state" style="grid-column:1/-1;">${t('search_no_results')}</div>`;
}

