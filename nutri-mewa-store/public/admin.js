const $ = s => document.querySelector(s);
async function api(url, options={}) {
  const res = await fetch(url, {headers:{"Content-Type":"application/json"}, ...options});
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function checkLogin(){
  const state=await api("/api/admin/me");
  $("#loginPanel").hidden=state.loggedIn; $("#dashboard").hidden=!state.loggedIn;
  if(state.loggedIn) { await loadOrders(); await loadProducts(); }
}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault(); const form=new FormData(e.target);
  try{await api("/api/admin/login",{method:"POST",body:JSON.stringify({username:form.get("username"),password:form.get("password")})});$("#loginError").textContent="";await checkLogin();}
  catch(err){$("#loginError").textContent=err.message;}
});
$("#logout").addEventListener("click",async()=>{await api("/api/admin/logout",{method:"POST"});checkLogin();});
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
  $("#ordersTab").hidden=btn.dataset.tab!=="orders";$("#productsTab").hidden=btn.dataset.tab!=="products";
}));
async function loadOrders(){
  const orders=await api("/api/admin/orders");
  $("#ordersList").innerHTML=orders.length?orders.map(o=>`<article class="order"><div><b>#${o.id} · ${esc(o.customer_name)}</b><p>${esc(o.phone)} · ${esc(o.address)}</p><p>${o.items.map(i=>`${esc(i.name)} × ${i.quantity}`).join(", ")}</p><p>${esc(o.note)}<br><small>${esc(o.created_at)}</small></p></div><select data-id="${o.id}">${["New","Contacted","Confirmed","Packed","Completed","Cancelled"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></article>`).join(""):'<p>No orders yet.</p>';
  $("#ordersList").querySelectorAll("select").forEach(sel=>sel.addEventListener("change",async()=>{await api(`/api/admin/orders/${sel.dataset.id}`,{method:"PATCH",body:JSON.stringify({status:sel.value})});}));
}
async function loadProducts(){
  const products=await api("/api/admin/products");
  $("#productsList").innerHTML=products.map(p=>`<article class="product-row"><img src="${esc(p.image)}" alt=""><div><b>${esc(p.name)}</b><p>${esc(p.description)}</p></div><button data-id="${p.id}" data-active="${p.active}">${p.active?"Hide":"Show"}</button></article>`).join("");
  $("#productsList").querySelectorAll("button").forEach(btn=>btn.addEventListener("click",async()=>{await api(`/api/admin/products/${btn.dataset.id}`,{method:"PATCH",body:JSON.stringify({active:!Number(btn.dataset.active)})});loadProducts();}));
}
$("#productForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=new FormData(e.target);
  try{await api("/api/admin/products",{method:"POST",body:JSON.stringify({name:f.get("name"),image:f.get("image"),description:f.get("description")})});e.target.reset();loadProducts();}
  catch(err){alert(err.message);}
});
checkLogin().catch(()=>{});
