// Cantina Manager - localStorage DB + Senha + Relatórios filtrados
const ADMIN_PASS = "1234"; // 🔑 Troque a senha aqui
const DB = { products: 'cm_products_v1', orders: 'cm_orders_v1', customers: 'cm_customers_v1' };
const $$ = (s, el=document)=>[...el.querySelectorAll(s)];
const $ = (s, el=document)=>el.querySelector(s);
const money = v => (v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function get(key){ try{return JSON.parse(localStorage.getItem(key))||[]}catch(e){return []} }
function set(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

// Função de senha admin
function checkAdminPassword(){
  const pass = prompt("Digite a senha de administrador:");
  if(pass === ADMIN_PASS){ return true; }
  else { toast("Senha incorreta ❌", false); return false; }
}

// Seed demo (first load)
(function seed(){
  if(get(DB.products).length===0){
    set(DB.products,[
      {id:crypto.randomUUID(), name:'Coxinha', price:7.5, stock:40, min:10},
      {id:crypto.randomUUID(), name:'Pão de Queijo', price:5.0, stock:30, min:8},
      {id:crypto.randomUUID(), name:'Suco 300ml', price:6.0, stock:25, min:6},
      {id:crypto.randomUUID(), name:'Refrigerante Lata', price:8.0, stock:20, min:6}
    ]);
  }
})();

// Toast
function toast(msg, ok=true){
  const t=document.createElement('div');
  t.textContent=msg;
  t.style.cssText='position:fixed;bottom:14px;left:50%;transform:translateX(-50%);padding:10px 14px;border-radius:999px;z-index:100;background:'+(ok?'#0f1c17':'#3b1217')+';border:1px solid '+(ok?'#244b3f':'#7a1f2a')+';color:'+(ok?'#b5ffde':'#ffb4c0');
  document.body.appendChild(t); setTimeout(()=>t.remove(),1600);
}

// Tabs com proteção
$$('.tab').forEach(tab=>{
  tab.addEventListener('click',()=>{
    const id = tab.dataset.tab;
    if(id === "vendas" || id === "relatorios"){ if(!checkAdminPassword()) return; }
    $$('.tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    $$('.view').forEach(v=>v.style.display='none');
    $('#'+id).style.display='block';
  });
});

// default
document.addEventListener('DOMContentLoaded',()=>{
  $$('.tab')[0]?.click();
  renderProducts();
  renderOrderForm();
  renderOrders();
  renderKPIs();
  renderAlerts();
});

// ======================= PRODUCTS =======================
function renderProducts(){
  const list = get(DB.products);
  const tbody = $('#prod-tbody');
  tbody.innerHTML = list.map(p=>`
    <tr>
      <td>${p.name}</td>
      <td class="right">${money(p.price)}</td>
      <td class="right">${p.stock}</td>
      <td class="right">${p.min}</td>
      <td class="right">
        <button class="btn secondary" onclick='editProduct("${p.id}")'>Editar</button>
        <button class="btn danger" onclick='deleteProduct("${p.id}")'>Excluir</button>
      </td>
    </tr>`).join('');
  const sel = $('#order-item');
  sel.innerHTML = '<option value="" disabled selected>Selecione…</option>' + list.map(p=>`<option value="${p.id}">${p.name} — ${money(p.price)} (Estoque: ${p.stock})</option>`).join('');
}

function saveProduct(e){
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd.entries());
  if(!data.name || !data.price) return toast('Preencha nome e preço', false);
  data.price = parseFloat(data.price);
  data.stock = parseInt(data.stock||0);
  data.min = parseInt(data.min||0);
  const list = get(DB.products);
  if(data.id){ const i=list.findIndex(x=>x.id===data.id); if(i>-1) list[i]=data; }
  else{ data.id = crypto.randomUUID(); list.push(data); }
  set(DB.products, list); e.target.reset(); renderProducts(); renderAlerts(); toast('Produto salvo');
}

function editProduct(id){
  if(!checkAdminPassword()) return;
  const p = get(DB.products).find(x=>x.id===id);
  if(!p) return;
  $('#prod-id').value = p.id;
  $('#prod-name').value = p.name;
  $('#prod-price').value = p.price;
  $('#prod-stock').value = p.stock;
  $('#prod-min').value = p.min;
  $$('.tab')[1].click();
}

function deleteProduct(id){
  if(!checkAdminPassword()) return;
  if(!confirm('Remover este produto?')) return;
  set(DB.products, get(DB.products).filter(x=>x.id!==id));
  renderProducts(); renderAlerts(); toast('Produto removido');
}

// ======================= ORDERS =======================
let cart = [];
function renderOrderForm(){
  $('#cart-list').innerHTML = cart.map((c,i)=>`
    <div class="row" style="align-items:center;border-bottom:1px solid #1d2438;padding:8px 0">
      <div style="flex:2">${c.name}</div>
      <div style="flex:1" class="right">${c.qty}</div>
      <div style="flex:1" class="right">${money(c.price*c.qty)}</div>
      <div style="flex:1" class="right"><button class="btn danger" onclick="removeFromCart(${i})">Remover</button></div>
    </div>
  `).join('');
  const total = cart.reduce((s,c)=>s+c.price*c.qty,0);
  $('#cart-total').textContent = money(total);
}

function addItemToCart(){
  const pid = $('#order-item').value;
  const qty = parseInt($('#order-qty').value||1);
  if(!pid) return toast('Selecione um item', false);
  const p = get(DB.products).find(x=>x.id===pid);
  if(!p) return toast('Produto inválido', false);
  if(qty>p.stock) return toast('Estoque insuficiente', false);
  const idx = cart.findIndex(x=>x.id===pid);
  if(idx>-1){ cart[idx].qty+=qty; } else { cart.push({id:p.id,name:p.name,price:p.price,qty}); }
  renderOrderForm();
}

function removeFromCart(i){ cart.splice(i,1); renderOrderForm(); }

function finalizeOrder(e){
  e.preventDefault();
  if(cart.length===0) return toast('Carrinho vazio', false);
  const customer = $('#order-customer').value.trim();
  const paid = parseFloat($('#order-paid').value||0);
  const total = cart.reduce((s,c)=>s+c.price*c.qty,0);
  if(paid<total) return toast('Valor pago insuficiente', false);

  const list = get(DB.products);
  cart.forEach(c=>{
    const i = list.findIndex(x=>x.id===c.id);
    if(i>-1) list[i].stock -= c.qty;
  });
  set(DB.products, list);

  const now = new Date();
  const dayKey = now.toISOString().slice(0,10);

  const order = {
    id: crypto.randomUUID(),
    date: now.toISOString(),
    dayKey: dayKey,
    items: cart,
    total,
    paid,
    change: paid-total,
    customer: customer||null
  };
  const orders = get(DB.orders);
  orders.push(order); set(DB.orders, orders);
  cart = []; renderOrderForm(); renderProducts(); renderOrders(); renderKPIs(); renderAlerts();
  $('#order-form').reset();
  toast('Pedido finalizado ✔');
  $('#receipt').style.display='block';
  $('#rec-total').textContent = money(total);
  $('#rec-change').textContent = money(order.change);
  $('#rec-id').textContent = order.id.slice(0,8).toUpperCase();
  setTimeout(()=>{ $('#receipt').style.display='none'; }, 3000);

  // PIX
  showPixQR(total);
}

// PIX QR Code
function showPixQR(total){
  const pixModal = document.getElementById('pix-modal');
  const pixQrDiv = document.getElementById('pix-qr');
  const pixLinkP = document.getElementById('pix-link');

  const chavePix = "josejunio676@gmail.com"; // PIX oficial
  const valor = total.toFixed(2); // valor do pedido
  const descricao = encodeURIComponent("Pagamento Cantina Manager");

  // Link oficial do Banco Central para QR Code PIX
  const pixLink = `https://pix.bcb.gov.br/qrcode?p=${chavePix}&amount=${valor}&message=${descricao}`;

  pixQrDiv.innerHTML = "";
  // Gerar QR Code usando QRCode.js
  QRCode.toCanvas(pixQrDiv, pixLink, {width:200}, function (error) { 
    if(error) console.error(error); 
  });

  pixLinkP.innerHTML = `<small>Ou clique para copiar link:</small><br><a href="${pixLink}" target="_blank">${pixLink}</a>`;
  pixModal.style.display = "flex";

  document.getElementById('pix-close').onclick = ()=> pixModal.style.display = "none";
}

// Alterar finalizeOrder para chamar showPixQR(total)
function finalizeOrder(e){
  e.preventDefault();
  if(cart.length===0) return toast('Carrinho vazio', false);
  const customer = $('#order-customer').value.trim();
  const paid = parseFloat($('#order-paid').value||0);
  const total = cart.reduce((s,c)=>s+c.price*c.qty,0);
  if(paid<total) return toast('Valor pago insuficiente', false);

  const list = get(DB.products);
  cart.forEach(c=>{
    const i = list.findIndex(x=>x.id===c.id);
    if(i>-1) list[i].stock -= c.qty;
  });
  set(DB.products, list);

  const now = new Date();
  const dayKey = now.toISOString().slice(0,10);

  const order = {
    id: crypto.randomUUID(),
    date: now.toISOString(),
    dayKey: dayKey,
    items: cart,
    total,
    paid,
    change: paid-total,
    customer: customer||null
  };
  const orders = get(DB.orders);
  orders.push(order); set(DB.orders, orders);
  cart = []; renderOrderForm(); renderProducts(); renderOrders(); renderKPIs(); renderAlerts();
  $('#order-form').reset();
  toast('Pedido finalizado ✔');
  $('#receipt').style.display='block';
  $('#rec-total').textContent = money(total);
  $('#rec-change').textContent = money(order.change);
  $('#rec-id').textContent = order.id.slice(0,8).toUpperCase();
  setTimeout(()=>{ $('#receipt').style.display='none'; }, 3000);

  // Abrir modal PIX com QR Code
  showPixQR(total);
}


// ======================= ORDERS & REPORTS =======================
function getOrdersByDay(dayKey){ return get(DB.orders).filter(o => o.dayKey === dayKey); }
function getOrdersByMonth(year, month){ return get(DB.orders).filter(o => { const d = new Date(o.date); return d.getFullYear()===year && (d.getMonth()+1)===month; }); }

function renderOrders(){
  const tbody = $('#orders-tbody');
  const orders = get(DB.orders).slice().reverse();
  tbody.innerHTML = orders.map(o=>`
    <tr>
      <td>${new Date(o.date).toLocaleString('pt-BR')}</td>
      <td>${o.customer||'-'}</td>
      <td>${o.items.map(i=>i.name+' x'+i.qty).join(', ')}</td>
      <td class="right">${money(o.total)}</td>
    </tr>`).join('');
}

function renderKPIs(){
  const orders = get(DB.orders);
  const revenue = orders.reduce((s,o)=>s+o.total,0);
  const tickets = orders.length;
  const avg = tickets? revenue/tickets : 0;
  const itemsSold = orders.flatMap(o=>o.items).reduce((s,i)=>s+i.qty,0);
  $('#kpi-revenue').textContent = money(revenue);
  $('#kpi-orders').textContent = tickets;
  $('#kpi-avg').textContent = money(avg);
  $('#kpi-items').textContent = itemsSold;
}

function renderAlerts(){
  const low = get(DB.products).filter(p=>p.stock<=p.min);
  const box = $('#lowstock');
  if(low.length===0){ box.innerHTML = '<div class="badge">Estoque OK</div>'; return; }
  box.innerHTML = low.map(p=>`<div class="alert"><strong>Baixo estoque:</strong> ${p.name} • Atual: ${p.stock} • Mín.: ${p.min}</div>`).join('');
}

function exportCSV(period='all'){
  if(!checkAdminPassword()) return;
  let orders = get(DB.orders);
  if(period==='today'){ const todayKey = new Date().toISOString().slice(0,10); orders=getOrdersByDay(todayKey); }
  if(period==='month'){ const now = new Date(); orders=getOrdersByMonth(now.getFullYear(), now.getMonth()+1); }
  const rows = [['Data','Cliente','Itens','Total']].concat(orders.map(o=>[
    new Date(o.date).toLocaleString('pt-BR'),
    o.customer||'',
    o.items.map(i=>`${i.name} x${i.qty}`).join(' | '),
    o.total.toFixed(2).replace('.',',')
  ]));
  const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(';')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `relatorio_vendas_${period}.csv`; a.click();
  URL.revokeObjectURL(url);
}
fetch('/vendas', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ id_aluno: 1, responsavel: 'Carlos' })
})
.then(res => res.json())
.then(data => console.log(data));
