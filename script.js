(() => {
  'use strict';
  const cfg = window.ALADINO_CONFIG;
  if (!cfg || !Array.isArray(cfg.products)) throw new Error('No se pudo cargar el catálogo.');
  const filterEngine = window.ALADINO_FILTERS;
  if (!filterEngine) throw new Error('No se pudo cargar el motor de filtros.');
  const products = cfg.products.map((p, index) => ({...p, index}));
  const byId = new Map(products.map(p => [p.id, p]));
  const storageKey = 'aladino-cart-v2';
  const state = {cart: loadCart(), filters:{search:'',category:'',line:'',volume:'',sort:'catalog'}};
  const $ = s => document.querySelector(s);
  const els = {grid:$('#productGrid'), count:$('#resultCount'), empty:$('#emptyState'), search:$('#searchInput'), category:$('#categoryFilter'), line:$('#lineFilter'), volume:$('#volumeFilter'), sort:$('#sortSelect'), chips:$('#activeFilters'), badge:$('#cartBadge'), drawer:$('#cartDrawer'), backdrop:$('#cartBackdrop'), cartItems:$('#cartItems'), cartEmpty:$('#cartEmpty'), checkout:$('#cartCheckout'), total:$('#cartTotal'), whatsapps:$('#whatsappButtons'), toast:$('#toast')};
  const money = value => new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(value).replace('PEN','S/');
  const escapeHTML = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));

  function loadCart(){try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');return Object.fromEntries(Object.entries(saved).filter(([id,q])=>bySafeId(id)&&Number.isInteger(q)&&q>0));}catch{return {};}}
  function bySafeId(id){return /^([VPC])-\d{3}$/.test(id);}
  function saveCart(){localStorage.setItem(storageKey,JSON.stringify(state.cart));}
  function replaceOptions(select, values, selected){
    const fragment=document.createDocumentFragment();
    const all=document.createElement('option');all.value='';all.textContent='Todas';fragment.append(all);
    for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=value;fragment.append(option);}
    select.replaceChildren(fragment);select.value=selected;
  }
  function syncDependentFilters(){
    const previous={...state.filters};
    state.filters=filterEngine.reconcile(products,state.filters);
    const options=filterEngine.getOptions(products,state.filters);
    replaceOptions(els.category,options.categories,state.filters.category);
    replaceOptions(els.line,options.lines,state.filters.line);
    replaceOptions(els.volume,options.volumes,state.filters.volume);
    els.search.value=state.filters.search;
    els.sort.value=state.filters.sort;
    return ['category','line','volume'].some(key=>previous[key]&&previous[key]!==state.filters[key]);
  }

  function iconFor(product){
    const tall = ['Pavita','Galoncito plástico','Damajuana','Galón','Botella grande'].includes(product.container);
    if(product.container==='Lata') return `<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M29 10h42l5 10v82l-5 8H29l-5-8V20z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M28 25h48M28 94h48" stroke="currentColor" stroke-width="3"/><ellipse cx="50" cy="15" rx="19" ry="5" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
    if(product.container==='Orejita') return `<svg viewBox="0 0 110 120" aria-hidden="true"><path d="M36 13h34v14c0 8 13 12 13 23v50c0 8-6 12-14 12H34c-8 0-14-4-14-12V50c0-11 12-15 12-23V13z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M82 50c19-8 22 24 1 26" fill="none" stroke="currentColor" stroke-width="4"/></svg>`;
    if(product.container==='Botella con racimo') return `<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M39 6h22v24c0 8 13 14 13 24v60H26V54c0-10 13-16 13-24z" fill="none" stroke="currentColor" stroke-width="4"/><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="50" cy="60" r="6"/><circle cx="42" cy="69" r="6"/><circle cx="58" cy="69" r="6"/><circle cx="50" cy="78" r="6"/></g></svg>`;
    return `<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M${tall?'34':'39'} 6h${tall?'32':'22'}v24c0 8 ${tall?'17':'13'} 14 ${tall?'17':'13'} 25v59H${tall?'17':'26'}V55c0-11 ${tall?'17':'13'}-17 ${tall?'17':'13'}-25z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M${tall?'17':'26'} 72h${tall?'66':'48'}" stroke="currentColor" stroke-width="3"/></svg>`;
  }
  function filtered(){
    const f=state.filters;
    let out=filterEngine.filterProducts(products,f);
    if(f.sort==='price-asc')out.sort((a,b)=>a.price-b.price||a.index-b.index);
    if(f.sort==='price-desc')out.sort((a,b)=>b.price-a.price||a.index-b.index);
    if(f.sort==='name')out.sort((a,b)=>a.name.localeCompare(b.name,'es'));
    return out;
  }
  function productCard(p){const qty=state.cart[p.id]||0;return `<article class="product-card" data-id="${p.id}"><div class="product-visual"><span class="product-code">${p.id}</span>${iconFor(p)}</div><div class="product-body"><p class="product-category">${escapeHTML(p.category)} · ${escapeHTML(p.line)}</p><h3>${escapeHTML(p.name)}</h3><div class="product-meta"><span>${escapeHTML(p.container)}</span><span>${escapeHTML(p.volume)}</span>${p.note?`<span>${escapeHTML(p.note)}</span>`:''}</div><div class="product-buy"><span class="price">${money(p.price)}</span>${qty?stepper(p.id,qty,'card-stepper'):`<button class="add-button" type="button" data-action="add" data-id="${p.id}">Agregar</button>`}</div></div></article>`;}
  function stepper(id,qty,cls){return `<div class="${cls}" aria-label="Cantidad"><button type="button" data-action="decrease" data-id="${id}" aria-label="Quitar una unidad">−</button><output aria-label="Cantidad seleccionada">${qty}</output><button type="button" data-action="increase" data-id="${id}" aria-label="Agregar una unidad">+</button></div>`;}
  function renderProducts(){syncDependentFilters();const list=filtered();els.grid.innerHTML=list.map(productCard).join('');els.count.textContent=list.length;els.empty.hidden=list.length>0;els.grid.hidden=list.length===0;renderChips();}
  function renderChips(){const labels=[];if(state.filters.search)labels.push(`Búsqueda: ${state.filters.search}`);for(const k of ['category','line','volume'])if(state.filters[k])labels.push(state.filters[k]);els.chips.innerHTML=labels.map(x=>`<span class="filter-chip">${escapeHTML(x)}</span>`).join('');}
  function updateQty(id,delta){if(!byId.has(id))return;const next=(state.cart[id]||0)+delta;if(next<=0)delete state.cart[id];else state.cart[id]=Math.min(next,99);saveCart();renderProducts();renderCart();if(delta>0)showToast(`${byId.get(id).name} agregado`);}
  function cartStats(){return Object.entries(state.cart).reduce((a,[id,q])=>{const p=byId.get(id);if(p){a.units+=q;a.total+=p.price*q;}return a;},{units:0,total:0});}
  function renderCart(){const entries=Object.entries(state.cart).filter(([id,q])=>byId.has(id)&&q>0);const stats=cartStats();els.badge.textContent=stats.units;$('#openCart').setAttribute('aria-label',`Abrir carrito, ${stats.units} productos`);els.cartEmpty.hidden=entries.length>0;els.checkout.hidden=entries.length===0;els.cartItems.innerHTML=entries.map(([id,q])=>{const p=byId.get(id);return `<article class="cart-item"><div><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.line)} · ${escapeHTML(p.container)} ${escapeHTML(p.volume)}</p></div><span class="cart-item-price">${money(p.price*q)}</span><div class="cart-item-actions">${stepper(id,q,'cart-stepper')}<button type="button" class="remove-item" data-action="remove" data-id="${id}">Eliminar</button></div></article>`;}).join('');els.total.textContent=money(stats.total);renderWhatsapp();}
  function buildMessage(){const name=$('#customerName').value.trim();if(!name){$('#customerName').focus();showToast('Escribe tu nombre para enviar el pedido');return null;}const address=$('#customerAddress').value.trim(),note=$('#customerNote').value.trim();const stats=cartStats();const lines=[`*PEDIDO - ${cfg.storeName}*`,`Cliente: ${name}`];if(address)lines.push(`Distrito / dirección: ${address}`);lines.push('', '*Productos:*');Object.entries(state.cart).forEach(([id,q],i)=>{const p=byId.get(id);lines.push(`${i+1}. ${p.name} - ${p.line} - ${p.container} ${p.volume}`,`   ${q} x ${money(p.price)} = ${money(q*p.price)}`);});lines.push('',`*Total referencial: ${money(stats.total)}*`);if(note)lines.push(`Comentario: ${note}`);lines.push('','Solicito confirmar disponibilidad, entrega y forma de pago.');return lines.join('\n');}
  function renderWhatsapp(){els.whatsapps.innerHTML=cfg.whatsappNumbers.map(w=>`<button class="whatsapp-button" type="button" data-whatsapp="${w.number}"><span aria-hidden="true">✓</span>${w.display}</button>`).join('');}
  function openCart(){els.drawer.classList.add('open');els.drawer.setAttribute('aria-hidden','false');els.backdrop.hidden=false;document.body.style.overflow='hidden';$('#closeCart').focus();}
  function closeCart(){els.drawer.classList.remove('open');els.drawer.setAttribute('aria-hidden','true');els.backdrop.hidden=true;document.body.style.overflow='';$('#openCart').focus();}
  function clearFilters(){state.filters={search:'',category:'',line:'',volume:'',sort:'catalog'};renderProducts();}
  let toastTimer;function showToast(text){els.toast.textContent=text;els.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>els.toast.classList.remove('show'),1800);}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const {action,id}=b.dataset;if(action==='add'||action==='increase')updateQty(id,1);if(action==='decrease')updateQty(id,-1);if(action==='remove'){delete state.cart[id];saveCart();renderProducts();renderCart();}});
  function applyFilter(key,value){
    state.filters[key]=value;
    const adjusted=syncDependentFilters();
    renderProducts();
    if(adjusted)showToast('Se ajustaron filtros que ya no eran compatibles');
  }
  els.search.addEventListener('input',e=>applyFilter('search',e.target.value));
  for(const [el,key] of [[els.category,'category'],[els.line,'line'],[els.volume,'volume'],[els.sort,'sort']])el.addEventListener('change',e=>applyFilter(key,e.target.value));
  $('#clearFilters').addEventListener('click',clearFilters);$('#emptyClear').addEventListener('click',clearFilters);$('#openCart').addEventListener('click',openCart);$('#closeCart').addEventListener('click',closeCart);els.backdrop.addEventListener('click',closeCart);$('#continueShopping').addEventListener('click',closeCart);
  $('#clearCart').addEventListener('click',()=>{if(confirm('¿Vaciar todos los productos del pedido?')){state.cart={};saveCart();renderProducts();renderCart();}});
  els.whatsapps.addEventListener('click',e=>{const b=e.target.closest('[data-whatsapp]');if(!b)return;const msg=buildMessage();if(msg)window.open(`https://wa.me/${b.dataset.whatsapp}?text=${encodeURIComponent(msg)}`,'_blank','noopener');});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&els.drawer.classList.contains('open'))closeCart();});
  renderProducts();renderCart();
})();
