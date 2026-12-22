const WA_NUMBER = "917838341820";
const grid = document.getElementById("productGrid");
const toast = document.getElementById("toast");
const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
const orderModal = document.getElementById("orderModal");
const cart = [];
document.getElementById("year").textContent = new Date().getFullYear();

function showToast(message) {
  toast.textContent = message; toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2600);
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function renderCart() {
  document.getElementById("cartItems").innerHTML = cart.length
    ? cart.map(item => `<div class="cart-row"><span>${safeText(item.name)}</span><span>× ${item.quantity}</span></div>`).join("")
    : "No products selected yet.";
}
function openOrder() {
  renderCart();
  orderModal.classList.add("open");
  orderModal.setAttribute("aria-hidden", "false");
}
document.getElementById("closeOrder").addEventListener("click", () => {
  orderModal.classList.remove("open"); orderModal.setAttribute("aria-hidden", "true");
});
orderModal.addEventListener("click", e => {
  if (e.target === orderModal) { orderModal.classList.remove("open"); orderModal.setAttribute("aria-hidden", "true"); }
});

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Could not load products");
    const products = await response.json();
    grid.innerHTML = products.map((p, i) => `
      <article class="product-card" style="animation-delay:${i * 90}ms">
        <div class="product-image"><img loading="lazy" src="${safeText(p.image)}" alt="${safeText(p.name)}" onerror="this.src='https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=900&q=80'"><span class="product-tag">Nutri Mewa pick</span></div>
        <div class="product-info"><h3>${safeText(p.name)}</h3><p>${safeText(p.description)}</p><div class="product-bottom"><span>Price on request</span><button class="enquire" data-name="${safeText(p.name)}">Add to enquiry +</button></div></div>
      </article>`).join("");
    grid.querySelectorAll(".enquire").forEach(btn => btn.addEventListener("click", () => {
      const existing = cart.find(item => item.name === btn.dataset.name);
      if (existing) existing.quantity += 1; else cart.push({name: btn.dataset.name, quantity: 1});
      renderCart();
      showToast(`${btn.dataset.name} added to your enquiry`);
      openOrder();
    }));
  } catch (error) {
    grid.innerHTML = '<p class="loading">Products are taking a little break. Please refresh the page.</p>';
  }
}
document.getElementById("orderForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!cart.length) { document.getElementById("formMessage").textContent = "Please add a product first."; return; }
  const form = new FormData(e.target);
  const payload = {
    customerName: form.get("customerName"),
    phone: form.get("phone"),
    address: form.get("address"),
    note: form.get("note"),
    items: cart
  };
  const submit = e.target.querySelector("button[type=submit]");
  submit.disabled = true; submit.textContent = "Submitting…";
  try {
    const response = await fetch("/api/orders", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not submit your enquiry.");
    const itemText = cart.map(i => `${i.name} x ${i.quantity}`).join(", ");
    const message = `Hello Nutri Mewa! My enquiry ID is #${data.orderId}. Name: ${payload.customerName}. Phone: ${payload.phone}. Products: ${itemText}. Address: ${payload.address || "Not provided"}. Note: ${payload.note || "None"}. Please share current prices and pack sizes.`;
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    document.getElementById("formMessage").textContent = `Enquiry #${data.orderId} saved. WhatsApp is opening…`;
    cart.length = 0; renderCart(); e.target.reset();
    setTimeout(() => { orderModal.classList.remove("open"); orderModal.setAttribute("aria-hidden","true"); }, 1200);
  } catch (err) {
    document.getElementById("formMessage").textContent = err.message;
  } finally {
    submit.disabled = false; submit.innerHTML = 'Submit & continue to WhatsApp <span>↗</span>';
  }
});
menuToggle.addEventListener("click", () => nav.classList.toggle("open"));
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("open")));
const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add("visible"); observer.unobserve(entry.target); }
}), { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));
loadProducts();
