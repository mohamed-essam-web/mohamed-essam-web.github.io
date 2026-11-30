/* MegaMart demo store. "Database" = data/products.json (+ products added in the admin page, kept in localStorage).
   Cart and orders are kept in this browser's localStorage. No real server or payments. */
const LS = {get:(k,d)=>{try{return JSON.parse(localStorage.getItem('mm_'+k))??d}catch(e){return d}},set:(k,v)=>localStorage.setItem('mm_'+k,JSON.stringify(v))};

const SV=(b,sz=64)=>`<svg viewBox="0 0 64 64" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
const ICONS={
electronics:'<rect x="19" y="6" width="26" height="52" rx="5"/><line x1="28" y1="50" x2="36" y2="50"/><line x1="27" y1="12" x2="37" y2="12"/>',
fashion:'<path d="M22 8l-14 9 6 11 8-4v32h24V24l8 4 6-11-14-9c-2 5-6 7-10 7s-8-2-10-7z"/>',
home:'<path d="M8 30L32 9l24 21"/><path d="M14 26v28h36V26"/><rect x="27" y="36" width="10" height="18"/>',
beauty:'<rect x="22" y="26" width="20" height="30" rx="4"/><rect x="26" y="16" width="12" height="10"/><path d="M32 4v6M24 8l3 4M40 8l-3 4"/>',
sports:'<circle cx="32" cy="32" r="24"/><path d="M32 8v48M8 32h48M15 15c8 8 8 26 0 34M49 15c-8 8-8 26 0 34"/>',
toys:'<rect x="10" y="30" width="44" height="24" rx="3"/><rect x="14" y="20" width="14" height="10"/><rect x="36" y="20" width="14" height="10"/><circle cx="21" cy="36" r="0.5"/>',
cart:'<path d="M6 8h8l6 30h30l6-22H16"/><circle cx="24" cy="50" r="4"/><circle cx="46" cy="50" r="4"/>',
truck:'<rect x="4" y="16" width="34" height="28" rx="2"/><path d="M38 24h12l10 10v10H38"/><circle cx="16" cy="48" r="5"/><circle cx="48" cy="48" r="5"/>',
ret:'<path d="M12 28a22 22 0 1 1 4 18"/><path d="M12 14v14h14"/>',
lock:'<rect x="12" y="28" width="40" height="28" rx="4"/><path d="M20 28V20a12 12 0 0 1 24 0v8"/>',
chat:'<path d="M8 12h48v32H28L14 56V44H8z"/>',
bag:'<path d="M12 20h40l4 36H8z"/><path d="M22 28v-8a10 10 0 0 1 20 0v8"/>',
box:'<path d="M32 6l24 12v28L32 58 8 46V18z"/><path d="M8 18l24 12 24-12M32 30v28"/>'};
const ico=(k,sz)=>SV(ICONS[k]||ICONS.box,sz);
const pico=(p,sz=64)=>p.image?`<img class="product-photo" src="${p.image}" alt="${p.name.replace(/"/g,'')}" loading="lazy">`:`<span class="pi" style="color:hsl(${p.hue??(p.id*47)%360},55%,38%)">${ico(p.category,sz)}</span>`;
const $ = (s,r=document)=>r.querySelector(s);
const money = n => '$'+Number(n).toFixed(2);
const qs = new URLSearchParams(location.search);
let DB = {categories:[],products:[]};
async function loadDB(){
  const r = await fetch('data/products.json?v=4'); const j = await r.json();
  const extra = LS.get('extra',[]); const removed = LS.get('removed',[]);
  DB.categories = j.categories;
  DB.products = j.products.filter(p=>!removed.includes(p.id)).concat(extra);
}
const cart = {
  items:()=>LS.get('cart',[]),
  add(id,q=1){const c=this.items();const x=c.find(i=>i.id==id);x?x.qty+=q:c.push({id:+id,qty:q});LS.set('cart',c);header();toast('Added to cart')},
  set(id,q){let c=this.items().map(i=>i.id==id?{...i,qty:q}:i).filter(i=>i.qty>0);LS.set('cart',c);},
  clear(){LS.set('cart',[])},
  count(){return this.items().reduce((a,i)=>a+i.qty,0)},
  lines(){return this.items().map(i=>({...i,p:DB.products.find(p=>p.id==i.id)})).filter(l=>l.p)},
  total(){return this.lines().reduce((a,l)=>a+l.p.price*l.qty,0)}
};
function toast(m){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.append(t)}t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1600)}
function header(){
  const cur=qs.get('cat')||'';
  $('#hdr').innerHTML=`
  <header class="top"><a class="logo" href="index.html">Mega<b>Mart</b></a>
  <form class="search" action="shop.html"><input name="q" placeholder="Search products" value="${(qs.get('q')||'').replace(/"/g,'')}"><button>Search</button></form>
  <div class="links"><a href="orders.html">My orders</a><a href="admin.html">Admin</a><a href="cart.html">${ico('cart',20)} Cart<span class="badge">${cart.count()}</span></a></div></header>
  <nav class="cats"><a href="shop.html">All</a>${DB.categories.map(c=>`<a class="${cur==c.id?'on':''}" href="shop.html?cat=${c.id}">${c.name}</a>`).join('')}<a href="shop.html?deals=1">Deals</a></nav>`;
  $('#ftr').innerHTML='<footer>© MegaMart (demo) · Catalog, prices and reviews are fictional samples · Demo data stays in this browser · No real orders or payments · Designed by Mohamed Essam</footer>';
}
const stars=r=>'★'.repeat(Math.round(r))+'☆'.repeat(5-Math.round(r));
const disc=p=>p.oldPrice>p.price?Math.round((1-p.price/p.oldPrice)*100):0;
function card(p){const d=disc(p);return `<div class="p">${d?`<span class="tag">-${d}%</span>`:''}<a class="img" href="product.html?id=${p.id}">${pico(p,64)}</a><div class="b"><a href="product.html?id=${p.id}"><h3>${p.name}</h3></a><div class="stars">${stars(p.rating)} <small>(${p.reviews})</small></div><div class="pr">${money(p.price)}${d?`<s>${money(p.oldPrice)}</s>`:''}</div><button class="btn" onclick="cart.add(${p.id})">Add to cart</button></div></div>`}
const pages={
home(){
  const m=$('#main');
  m.innerHTML=`<div class="hero"><div><div class="eyebrow">A considered edit for everyday living</div><h1>Good finds.<br>Better days.</h1><p>Explore thoughtful picks for home, style and daily life, curated to make the ordinary feel a little brighter.</p><a class="btn" href="shop.html">Explore the collection</a></div><div class="hero-image" role="img" aria-label="Modern home interior"></div></div>
  <div class="wrap"><h2>Shop by category</h2><div class="cg">${DB.categories.map(c=>`<a class="cat" href="shop.html?cat=${c.id}"><span>${ico(c.id,44)}</span>${c.name}</a>`).join('')}</div>
  <h2>Top deals</h2><div class="pg">${[...DB.products].sort((a,b)=>disc(b)-disc(a)).slice(0,8).map(card).join('')}</div>
  <div class="perks"><div class="perk"><span>${ico('truck',34)}</span><h3>Delivery preview</h3><small>Example store flow</small></div><div class="perk"><span>${ico('ret',34)}</span><h3>Easy returns</h3><small>Policy concept</small></div><div class="perk"><span>${ico('lock',34)}</span><h3>Demo checkout</h3><small>No payment is processed</small></div><div class="perk"><span>${ico('chat',34)}</span><h3>Here to help</h3><small>Sample support</small></div></div></div>`;
},
shop(){
  const q=(qs.get('q')||'').toLowerCase(),cat=qs.get('cat'),deals=qs.get('deals');
  const draw=()=>{
    let l=DB.products.filter(p=>(!cat||p.category==cat)&&(!q||(p.name+p.description).toLowerCase().includes(q))&&(!deals||disc(p)>=30));
    const s=$('#sort').value;
    if(s=='pl')l.sort((a,b)=>a.price-b.price);if(s=='ph')l.sort((a,b)=>b.price-a.price);if(s=='r')l.sort((a,b)=>b.rating-a.rating);
    $('#grid').innerHTML=l.length?l.map(card).join(''):'<div class="empty">No products found.</div>';$('#cnt').textContent=l.length+' products';
  };
  const c=DB.categories.find(x=>x.id==cat);
  $('#main').innerHTML=`<div class="wrap"><h1 class="t">${deals?'Deals':c?c.name:q?'Results for "'+q.replace(/</g,'')+'"':'All products'}</h1><div class="bar"><span id="cnt"></span><select id="sort"><option value="">Featured</option><option value="pl">Price: low to high</option><option value="ph">Price: high to low</option><option value="r">Top rated</option></select></div><div class="pg" id="grid"></div></div>`;
  $('#sort').onchange=draw;draw();
},
product(){
  const p=DB.products.find(x=>x.id==qs.get('id'));
  if(!p){$('#main').innerHTML='<div class="empty">Product not found. <a href="shop.html">Back to shop</a></div>';return}
  const d=disc(p),cn=DB.categories.find(c=>c.id==p.category);
  document.title=p.name+' | MegaMart (demo)';
  $('#main').innerHTML=`<div class="wrap"><p style="margin-bottom:14px"><a href="shop.html">Shop</a> › <a href="shop.html?cat=${p.category}">${cn?cn.name:p.category}</a> › ${p.name}</p>
  <div class="detail"><div class="big">${pico(p,150)}</div><div><h1 class="t">${p.name}</h1><div class="stars">${stars(p.rating)} <small>${p.rating} (${p.reviews} sample reviews)</small></div>
  <div class="pr" style="font-size:2rem;margin:12px 0">${money(p.price)}${d?`<s>${money(p.oldPrice)}</s> <span class="tag" style="position:static">-${d}%</span>`:''}</div><p style="margin-bottom:14px">${p.description}</p><p style="margin-bottom:18px;color:#278a4a">In stock: ${p.stock} units</p>
  <div class="qty"><button onclick="q(-1)">−</button><b id="qv">1</b><button onclick="q(1)">+</button></div><div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap"><button class="btn" onclick="cart.add(${p.id},+$('#qv').textContent)">Add to cart</button><a class="btn alt" href="cart.html">View cart</a></div></div></div>
  <h2 style="margin-top:36px">You may also like</h2><div class="pg">${DB.products.filter(x=>x.category==p.category&&x.id!=p.id).slice(0,4).map(card).join('')}</div></div>`;
  window.q=n=>{const v=$('#qv');v.textContent=Math.max(1,Math.min(p.stock,+v.textContent+n))};
},
cart(){
  const draw=()=>{const L=cart.lines();
    $('#main').innerHTML=`<div class="wrap"><h1 class="t">Your cart</h1>`+(L.length?`<div class="two"><table><tr><th>Item</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr>${L.map(l=>`<tr><td><a href="product.html?id=${l.p.id}">${l.p.name}</a></td><td>${money(l.p.price)}</td><td><span class="qty"><button onclick="ch(${l.id},-1)">−</button>${l.qty}<button onclick="ch(${l.id},1)">+</button></span></td><td>${money(l.p.price*l.qty)}</td><td><button class="rm" onclick="ch(${l.id},-99)">Remove</button></td></tr>`).join('')}</table>
    <div class="box"><h3 style="margin-bottom:10px">Summary</h3><div class="tot"><span>Subtotal</span><span>${money(cart.total())}</span></div><div class="tot"><span>Shipping</span><span>${cart.total()>=50?'Free':money(5)}</span></div><div class="tot g"><span>Total</span><span>${money(cart.total()+(cart.total()>=50?0:5))}</span></div><a class="btn" style="display:block;margin-top:14px" href="checkout.html">Checkout</a></div></div>`:'<div class="empty">Your cart is empty. <a href="shop.html">Start shopping</a></div>')+'</div>';header()};
  window.ch=(id,n)=>{const i=cart.items().find(x=>x.id==id);cart.set(id,i.qty+n);draw()};draw();
},
checkout(){
  const L=cart.lines();if(!L.length){location.href='cart.html';return}
  const ship=cart.total()>=50?0:5,tot=cart.total()+ship;
  $('#main').innerHTML=`<div class="wrap"><h1 class="t">Checkout</h1><div class="two"><form class="box f" id="f"><h3>Delivery details</h3><input name="name" placeholder="Full name" required><input name="email" type="email" placeholder="Email" required><input name="phone" placeholder="Phone" required><input name="address" placeholder="Address" required><input name="city" placeholder="City" required><select name="pay"><option>Demo order (no payment)</option></select><button class="btn">Place order</button><small style="color:#778">Display-only demo. No payment is processed and orders stay in this browser only. Do not enter real personal information.</small></form>
  <div class="box"><h3 style="margin-bottom:10px">Order summary</h3>${L.map(l=>`<div class="tot"><span>${l.p.name} × ${l.qty}</span><span>${money(l.p.price*l.qty)}</span></div>`).join('')}<div class="tot"><span>Shipping</span><span>${ship?money(ship):'Free'}</span></div><div class="tot g"><span>Total</span><span>${money(tot)}</span></div></div></div></div>`;
  $('#f').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const o=LS.get('orders',[]);
    const id='MM-'+String(1000+o.length+1);o.unshift({id,date:new Date().toISOString(),customer:f,items:L.map(l=>({id:l.id,name:l.p.name,price:l.p.price,qty:l.qty})),shipping:ship,total:tot,status:'Processing'});
    LS.set('orders',o);cart.clear();location.href='orders.html?placed='+id};
},
orders(){
  const o=LS.get('orders',[]),pl=qs.get('placed');
  $('#main').innerHTML=`<div class="wrap"><h1 class="t">My orders</h1>${pl?`<div class="box" style="margin-bottom:20px;border-left:6px solid #278a4a">Thank you! Order <b>${pl}</b> was placed (demo).</div>`:''}`+(o.length?o.map(x=>`<div class="box" style="margin-bottom:16px"><div class="tot"><b>${x.id}</b><span>${new Date(x.date).toLocaleString()} · ${x.status}</span></div>${x.items.map(i=>`<div class="tot"><span>${i.name} × ${i.qty}</span><span>${money(i.price*i.qty)}</span></div>`).join('')}<div class="tot g"><span>Total (${x.customer.pay})</span><span>${money(x.total)}</span></div><small>Ship to: ${x.customer.name.replace(/</g,'')}, ${x.customer.address.replace(/</g,'')}, ${x.customer.city.replace(/</g,'')}</small></div>`).join(''):'<div class="empty">No orders yet. <a href="shop.html">Shop now</a></div>')+'</div>';
},
admin(){
  const draw=()=>{const o=LS.get('orders',[]);
    $('#main').innerHTML=`<div class="wrap"><h1 class="t">Admin dashboard (demo)</h1><p style="margin-bottom:18px;color:#667">Manage the demo database. Changes are saved in this browser only.</p>
    <div class="cg"><div class="box"><b style="font-size:1.8rem">${DB.products.length}</b><br>Products</div><div class="box"><b style="font-size:1.8rem">${DB.categories.length}</b><br>Categories</div><div class="box"><b style="font-size:1.8rem">${o.length}</b><br>Orders</div><div class="box"><b style="font-size:1.8rem">${money(o.reduce((a,x)=>a+x.total,0))}</b><br>Revenue</div></div>
    <div class="two"><div><h2>Products</h2><table><tr><th>ID</th><th>Name</th><th>Category</th><th>Price</th><th></th></tr>${DB.products.map(p=>`<tr><td>${p.id}</td><td>${p.name}</td><td>${p.category}</td><td>${money(p.price)}</td><td><button class="rm" onclick="del(${p.id})">Delete</button></td></tr>`).join('')}</table></div>
    <form class="box f" id="af"><h3>Add product</h3><input name="name" placeholder="Name" required><select name="category">${DB.categories.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}</select><input name="price" type="number" step="0.01" placeholder="Price" required><input name="oldPrice" type="number" step="0.01" placeholder="Old price (optional)"><textarea name="description" placeholder="Description" rows="3"></textarea><button class="btn">Add product</button><button type="button" class="btn alt" id="rs">Reset demo data</button></form></div>
    <h2 style="margin-top:30px">Orders</h2>${o.length?`<table><tr><th>ID</th><th>Customer</th><th>Total</th><th>Status</th></tr>${o.map(x=>`<tr><td>${x.id}</td><td>${x.customer.name.replace(/</g,'')}</td><td>${money(x.total)}</td><td>${x.status}</td></tr>`).join('')}</table>`:'<div class="empty">No orders yet.</div>'}</div>`;
    $('#af').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const ex=LS.get('extra',[]);const id=Math.max(100,...DB.products.map(p=>p.id))+1;
      ex.push({id,category:f.category,name:f.name,hue:Math.floor(Math.random()*360),price:+f.price,oldPrice:+f.oldPrice||+f.price,rating:4,reviews:0,description:f.description,stock:10});LS.set('extra',ex);loadDB().then(()=>{draw();header()})};
    $('#rs').onclick=()=>{['extra','removed','orders','cart'].forEach(k=>localStorage.removeItem('mm_'+k));loadDB().then(()=>{draw();header()})};
    window.del=id=>{const ex=LS.get('extra',[]);if(ex.some(p=>p.id==id))LS.set('extra',ex.filter(p=>p.id!=id));else LS.set('removed',[...LS.get('removed',[]),id]);loadDB().then(()=>{draw();header()})};
  };draw();
}};
loadDB().then(()=>{header();pages[document.body.dataset.page]()});
