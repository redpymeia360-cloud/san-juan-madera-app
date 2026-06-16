const STORAGE_KEY = "sanjuan_madera_app_db_v1";
const ADMIN_EMAIL = "admin@sanjuan.cl";
const ADMIN_PASS = "SANJUAN2026";
const IVA = 0.19;

let db = {
  products: [],
  sellers: [],
  clients: [],
  quotes: [],
  settings: {
    whatsapp: "",
    email: "",
    margen: 0,
    footer: "Precios sujetos a disponibilidad de stock, despacho y confirmación comercial."
  }
};
let currentQuote = [];
let selectedCategory = "Todas";
let isAdmin = false;
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);
const money = (value) => new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0
}).format(Number(value || 0));

const todayId = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}-${String(Date.now()).slice(-5)}`;
};

function toast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 3200);
}

function productImage(p) {
  const c = `${p.categoria || ""} ${p.nombre || ""}`.toLowerCase();
  if (c.includes("arcilla") || c.includes("ladrillo") || c.includes("teja") || c.includes("enchape") || c.includes("pastel")) {
    const images = ["arcilla_1.jpeg", "arcilla_2.jpeg", "arcilla_3.jpeg", "arcilla_4.jpeg"];
    return "assets/" + images[Math.abs((p.codigo || p.nombre || "").length) % images.length];
  }
  if (c.includes("cepillado")) return "assets/pino_cepillado.png";
  return "assets/madera_bundle.png";
}

function saveDB() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  renderAll();
}

function resetDBFromPreload() {
  const preload = window.SANJUAN_PRELOAD || { productos: [] };
  db = {
    products: (preload.productos || []).map((p, i) => ({
      id: p.id || p.codigo || `P-${i+1}`,
      codigo: p.codigo || p.id || `P-${i+1}`,
      nombre: p.nombre || p.producto || "Producto",
      tipo: p.tipo || "",
      categoria: p.categoria || "Productos",
      precio_unitario_neto: Number(p.precio_unitario_neto || p.precio_neto || 0),
      precio_pulgada_neto: p.precio_pulgada_neto || "",
      precio_unitario_bruto: p.precio_unitario_bruto || "",
      piezas_paquete: p.piezas_paquete || "",
      valor_paquete_neto: p.valor_paquete_neto || "",
      dimensiones: p.dimensiones || "",
      unidades_m2: p.unidades_m2 || "",
      stock: Number(p.stock || 100),
      unidad: p.unidad || "unidad",
      origen: p.origen || "Excel"
    })),
    sellers: [
      { codigo: "V001", nombre: "Asesor Comercial", telefono: "", correo: "" },
      { codigo: "V002", nombre: "Juan - Ferretería San Juan", telefono: "", correo: "" },
      { codigo: "V003", nombre: "Red de vendedores externos", telefono: "", correo: "" }
    ],
    clients: [],
    quotes: [],
    settings: {
      whatsapp: "",
      email: "",
      margen: 0,
      footer: "Precios sujetos a disponibilidad de stock, despacho y confirmación comercial."
    }
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

async function initDB() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      db = JSON.parse(stored);
      db.products = db.products || [];
      db.sellers = db.sellers || [];
      db.clients = db.clients || [];
      db.quotes = db.quotes || [];
      db.settings = db.settings || {};
      return;
    } catch (e) {
      console.warn("Storage inválido, cargando demo", e);
    }
  }
  try {
    const res = await fetch("data/products.json", { cache: "no-store" });
    const json = await res.json();
    window.SANJUAN_PRELOAD = json;
  } catch (e) {
    console.warn("Usando preload JS");
  }
  resetDBFromPreload();
}

function categories() {
  return ["Todas", ...Array.from(new Set(db.products.map(p => p.categoria || "Productos"))).sort()];
}

function filteredProducts() {
  const q = ($("searchProduct")?.value || "").toLowerCase().trim();
  return db.products.filter(p => {
    const matchesCat = selectedCategory === "Todas" || (p.categoria || "Productos") === selectedCategory;
    const hay = `${p.codigo} ${p.nombre} ${p.tipo} ${p.categoria}`.toLowerCase();
    return matchesCat && (!q || hay.includes(q));
  });
}

function renderCatalogControls() {
  const select = $("categoryFilter");
  const chips = $("categoryChips");
  if (!select || !chips) return;
  const cats = categories();
  select.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  select.value = selectedCategory;
  chips.innerHTML = cats.map(c => `<button class="chip ${c === selectedCategory ? "active" : ""}" data-cat="${escapeAttr(c)}">${escapeHtml(c)}</button>`).join("");
  chips.querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedCategory = btn.dataset.cat;
      renderCatalogControls();
      renderCatalog();
    });
  });
}

function renderCatalog() {
  const grid = $("productGrid");
  if (!grid) return;
  const items = filteredProducts();
  grid.innerHTML = items.map((p, i) => `
    <article class="product-card">
      <img src="${productImage(p)}" alt="${escapeAttr(p.nombre)}">
      <div class="product-body">
        <span class="product-code">${escapeHtml(p.codigo || "")}</span>
        <div class="product-title">${escapeHtml(p.nombre || "")}</div>
        <div class="price">${money(p.precio_unitario_neto)} <small>neto</small></div>
        <div class="product-meta">
          <span class="badge">${escapeHtml(p.categoria || "Producto")}</span>
          ${p.tipo ? `<span class="badge">${escapeHtml(p.tipo)}</span>` : ""}
          ${p.piezas_paquete ? `<span class="badge">Pack: ${escapeHtml(String(p.piezas_paquete))}</span>` : ""}
        </div>
        <button class="btn primary small add-product-card" data-code="${escapeAttr(p.codigo)}">Cotizar</button>
      </div>
    </article>
  `).join("") || `<p>No hay productos para el filtro seleccionado.</p>`;

  grid.querySelectorAll(".add-product-card").forEach(btn => {
    btn.addEventListener("click", () => {
      const product = db.products.find(p => p.codigo === btn.dataset.code);
      if (product) {
        addProductToQuote(product.codigo, 1);
        location.hash = "#cotizador";
      }
    });
  });

  if ($("kpiProducts")) $("kpiProducts").textContent = db.products.length;
}

function renderQuoteSelectors() {
  const productSelect = $("quoteProduct");
  const sellerSelect = $("quoteSeller");
  if (productSelect) {
    productSelect.innerHTML = db.products.map(p => `<option value="${escapeAttr(p.codigo)}">${escapeHtml(p.codigo)} - ${escapeHtml(p.nombre)} (${money(p.precio_unitario_neto)})</option>`).join("");
  }
  if (sellerSelect) {
    sellerSelect.innerHTML = db.sellers.map(s => `<option value="${escapeAttr(s.codigo)}">${escapeHtml(s.codigo)} - ${escapeHtml(s.nombre)}</option>`).join("");
  }
}

function addProductToQuote(code, qty) {
  const product = db.products.find(p => p.codigo === code);
  if (!product) return;
  const existing = currentQuote.find(item => item.codigo === code);
  if (existing) existing.qty += Number(qty || 1);
  else currentQuote.push({ codigo: product.codigo, qty: Number(qty || 1) });
  renderQuote();
  toast("Producto agregado a la cotización");
}

function quoteTotals() {
  const subtotal = currentQuote.reduce((sum, item) => {
    const p = db.products.find(prod => prod.codigo === item.codigo);
    return sum + (p ? Number(p.precio_unitario_neto || 0) * Number(item.qty || 0) : 0);
  }, 0);
  const discountPct = Math.max(0, Number($("discountInput")?.value || 0));
  const discount = Math.round(subtotal * (discountPct / 100));
  const netoFinal = Math.max(0, subtotal - discount);
  const iva = Math.round(netoFinal * IVA);
  const delivery = Math.max(0, Number($("deliveryInput")?.value || 0));
  const total = netoFinal + iva + delivery;
  return { subtotal, discountPct, discount, netoFinal, iva, delivery, total };
}

function renderQuote() {
  const list = $("quoteItems");
  if (!list) return;
  if (!currentQuote.length) {
    list.innerHTML = `<p class="hint">Agrega productos para preparar la cotización.</p>`;
  } else {
    list.innerHTML = currentQuote.map((item, i) => {
      const p = db.products.find(prod => prod.codigo === item.codigo);
      if (!p) return "";
      const line = Number(p.precio_unitario_neto || 0) * Number(item.qty || 0);
      return `<div class="quote-item">
        <div>
          <b>${escapeHtml(p.codigo)} - ${escapeHtml(p.nombre)}</b>
          <small>${escapeHtml(p.categoria || "")} · ${money(p.precio_unitario_neto)} neto x ${item.qty}</small>
        </div>
        <strong>${money(line)}</strong>
        <button class="icon-btn" data-remove="${i}" title="Eliminar">×</button>
      </div>`;
    }).join("");
    list.querySelectorAll("[data-remove]").forEach(btn => {
      btn.addEventListener("click", () => {
        currentQuote.splice(Number(btn.dataset.remove), 1);
        renderQuote();
      });
    });
  }
  const t = quoteTotals();
  if ($("subtotalNeto")) $("subtotalNeto").textContent = money(t.subtotal);
  if ($("discountAmount")) $("discountAmount").textContent = "-" + money(t.discount);
  if ($("ivaAmount")) $("ivaAmount").textContent = money(t.iva);
  if ($("deliveryAmount")) $("deliveryAmount").textContent = money(t.delivery);
  if ($("grandTotal")) $("grandTotal").textContent = money(t.total);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function saveQuote(asSale = false) {
  const form = $("clientForm");
  if (!form.reportValidity()) return null;
  if (!currentQuote.length) {
    toast("Agrega al menos un producto");
    return null;
  }
  const client = formData(form);
  const sellerCode = $("quoteSeller")?.value || "";
  const seller = db.sellers.find(s => s.codigo === sellerCode) || {};
  const totals = quoteTotals();
  const quote = {
    id: `COT-${todayId()}`,
    fecha: new Date().toISOString(),
    cliente: client,
    vendedor: sellerCode,
    vendedor_nombre: seller.nombre || sellerCode,
    items: currentQuote.map(item => {
      const p = db.products.find(prod => prod.codigo === item.codigo);
      return {
        codigo: item.codigo,
        nombre: p?.nombre || "",
        categoria: p?.categoria || "",
        precio_neto: Number(p?.precio_unitario_neto || 0),
        qty: Number(item.qty || 0),
        total_neto: Number(p?.precio_unitario_neto || 0) * Number(item.qty || 0)
      };
    }),
    totals,
    estado: asSale ? "Venta cerrada" : "Cotización",
    footer: db.settings.footer || ""
  };
  db.quotes.unshift(quote);
  db.clients.unshift(client);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  renderAll();
  toast(asSale ? "Venta registrada" : "Cotización guardada");
  return quote;
}

function quoteText(quote) {
  const items = quote.items.map(i => `• ${i.codigo} - ${i.nombre} | Cant: ${i.qty} | Neto: ${money(i.total_neto)}`).join("\n");
  return `Cotización ${quote.id}
Cliente: ${quote.cliente.cliente || ""}
Empresa: ${quote.cliente.empresa || ""}
Vendedor: ${quote.vendedor_nombre || quote.vendedor}

Productos:
${items}

Subtotal neto: ${money(quote.totals.subtotal)}
Descuento: ${money(quote.totals.discount)}
IVA 19%: ${money(quote.totals.iva)}
Despacho: ${money(quote.totals.delivery)}
TOTAL: ${money(quote.totals.total)}

${quote.footer || db.settings.footer || ""}`;
}

function sendWhatsapp() {
  let quote = db.quotes[0];
  if (!quote || currentQuote.length) quote = saveQuote(false);
  if (!quote) return;
  const phone = (db.settings.whatsapp || quote.cliente.telefono || "").replace(/\D/g, "");
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(quoteText(quote))}`
    : `https://wa.me/?text=${encodeURIComponent(quoteText(quote))}`;
  window.open(url, "_blank");
}

function printQuote() {
  let quote = db.quotes[0];
  if (!quote || currentQuote.length) quote = saveQuote(false);
  if (!quote) return;
  const printWin = window.open("", "_blank");
  const lines = quote.items.map(i => `<tr><td>${escapeHtml(i.codigo)}</td><td>${escapeHtml(i.nombre)}</td><td>${i.qty}</td><td>${money(i.precio_neto)}</td><td>${money(i.total_neto)}</td></tr>`).join("");
  printWin.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${quote.id}</title>
    <style>body{font-family:Arial;margin:28px;color:#1f1408}h1{color:#8b3f00}table{width:100%;border-collapse:collapse;margin-top:18px}td,th{border:1px solid #ddd;padding:8px;text-align:left}.total{font-size:22px;font-weight:800;text-align:right;margin-top:18px}.box{background:#fff3df;padding:14px;border-radius:12px}</style>
    </head><body>
    <h1>Ferretería San Juan - Cotización</h1>
    <div class="box"><b>N°:</b> ${quote.id}<br><b>Fecha:</b> ${new Date(quote.fecha).toLocaleString("es-CL")}<br><b>Cliente:</b> ${escapeHtml(quote.cliente.cliente || "")}<br><b>Empresa:</b> ${escapeHtml(quote.cliente.empresa || "")}<br><b>Vendedor:</b> ${escapeHtml(quote.vendedor_nombre || "")}</div>
    <table><thead><tr><th>Código</th><th>Producto</th><th>Cantidad</th><th>Precio neto</th><th>Total neto</th></tr></thead><tbody>${lines}</tbody></table>
    <p class="total">Total: ${money(quote.totals.total)}</p>
    <p>${escapeHtml(quote.footer || "")}</p>
    <script>window.print()</script></body></html>`);
  printWin.document.close();
}

function renderAdminProducts() {
  const table = $("adminProductTable");
  if (!table) return;
  table.innerHTML = `<thead><tr><th>Código</th><th>Producto</th><th>Categoría</th><th>Precio neto</th><th>Stock</th><th>Acciones</th></tr></thead>
    <tbody>${db.products.map((p, i) => `
      <tr>
        <td><b>${escapeHtml(p.codigo)}</b></td>
        <td>${escapeHtml(p.nombre)}<br><small>${escapeHtml(p.tipo || "")}</small></td>
        <td>${escapeHtml(p.categoria || "")}</td>
        <td>${money(p.precio_unitario_neto)}</td>
        <td>${escapeHtml(String(p.stock ?? ""))}</td>
        <td>
          <button class="btn small" data-edit="${i}">Editar</button>
          <button class="btn danger small" data-delete="${i}">Eliminar</button>
        </td>
      </tr>`).join("")}</tbody>`;
  table.querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => editProduct(Number(btn.dataset.edit))));
  table.querySelectorAll("[data-delete]").forEach(btn => btn.addEventListener("click", () => {
    if (confirm("¿Eliminar producto?")) {
      db.products.splice(Number(btn.dataset.delete), 1);
      saveDB();
    }
  }));
}

function editProduct(index) {
  const p = db.products[index];
  const form = $("productForm");
  if (!p || !form) return;
  form.editIndex.value = index;
  form.codigo.value = p.codigo || "";
  form.nombre.value = p.nombre || "";
  form.categoria.value = p.categoria || "";
  form.tipo.value = p.tipo || "";
  form.precio_unitario_neto.value = p.precio_unitario_neto || 0;
  form.stock.value = p.stock || 0;
  form.piezas_paquete.value = p.piezas_paquete || "";
  form.valor_paquete_neto.value = p.valor_paquete_neto || "";
  location.hash = "#admin";
  toast("Producto listo para editar");
}

function resetProductForm() {
  const form = $("productForm");
  if (form) {
    form.reset();
    form.editIndex.value = "";
    form.stock.value = 100;
  }
}

function renderSellers() {
  const table = $("sellerTable");
  if (!table) return;
  table.innerHTML = `<thead><tr><th>Código</th><th>Nombre</th><th>WhatsApp</th><th>Correo</th><th>Acciones</th></tr></thead>
    <tbody>${db.sellers.map((s, i) => `
      <tr><td><b>${escapeHtml(s.codigo)}</b></td><td>${escapeHtml(s.nombre)}</td><td>${escapeHtml(s.telefono || "")}</td><td>${escapeHtml(s.correo || "")}</td>
      <td><button class="btn danger small" data-delete-seller="${i}">Eliminar</button></td></tr>`).join("")}</tbody>`;
  table.querySelectorAll("[data-delete-seller]").forEach(btn => btn.addEventListener("click", () => {
    if (confirm("¿Eliminar vendedor?")) {
      db.sellers.splice(Number(btn.dataset.deleteSeller), 1);
      saveDB();
    }
  }));
}

function renderQuotesTable() {
  const table = $("quotesTable");
  if (!table) return;
  table.innerHTML = `<thead><tr><th>ID</th><th>Fecha</th><th>Cliente</th><th>Vendedor</th><th>Estado</th><th>Total</th><th>Acciones</th></tr></thead>
    <tbody>${db.quotes.map((q, i) => `
      <tr>
        <td><b>${escapeHtml(q.id)}</b></td>
        <td>${new Date(q.fecha).toLocaleString("es-CL")}</td>
        <td>${escapeHtml(q.cliente?.cliente || "")}<br><small>${escapeHtml(q.cliente?.empresa || "")}</small></td>
        <td>${escapeHtml(q.vendedor_nombre || q.vendedor || "")}</td>
        <td>${escapeHtml(q.estado || "")}</td>
        <td>${money(q.totals?.total || 0)}</td>
        <td>
          <button class="btn small" data-sale="${i}">Marcar venta</button>
          <button class="btn small" data-copy="${i}">Copiar texto</button>
          <button class="btn danger small" data-delete-quote="${i}">Eliminar</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="7">No hay cotizaciones guardadas.</td></tr>`}</tbody>`;
  table.querySelectorAll("[data-sale]").forEach(btn => btn.addEventListener("click", () => {
    db.quotes[Number(btn.dataset.sale)].estado = "Venta cerrada";
    saveDB();
  }));
  table.querySelectorAll("[data-copy]").forEach(btn => btn.addEventListener("click", async () => {
    const q = db.quotes[Number(btn.dataset.copy)];
    await navigator.clipboard.writeText(quoteText(q));
    toast("Texto de cotización copiado");
  }));
  table.querySelectorAll("[data-delete-quote]").forEach(btn => btn.addEventListener("click", () => {
    if (confirm("¿Eliminar registro?")) {
      db.quotes.splice(Number(btn.dataset.deleteQuote), 1);
      saveDB();
    }
  }));
}

function renderReports() {
  const quotes = db.quotes || [];
  const sales = quotes.filter(q => q.estado === "Venta cerrada");
  const total = quotes.reduce((s, q) => s + Number(q.totals?.total || 0), 0);
  const avg = quotes.length ? total / quotes.length : 0;

  if ($("reportQuotes")) $("reportQuotes").textContent = quotes.length;
  if ($("reportSales")) $("reportSales").textContent = sales.length;
  if ($("reportTotal")) $("reportTotal").textContent = money(total);
  if ($("reportAvg")) $("reportAvg").textContent = money(avg);

  const bySeller = {};
  quotes.forEach(q => {
    const key = q.vendedor_nombre || q.vendedor || "Sin vendedor";
    bySeller[key] = (bySeller[key] || 0) + Number(q.totals?.total || 0);
  });
  const rows = Object.entries(bySeller).sort((a,b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(r => r[1]));
  const bars = $("sellerBars");
  if (bars) {
    bars.innerHTML = rows.map(([name, value]) => `
      <div class="bar-row">
        <span>${escapeHtml(name)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (value / max) * 100)}%"></div></div>
        <strong>${money(value)}</strong>
      </div>`).join("") || `<p class="hint">Aún no hay cotizaciones para mostrar ranking.</p>`;
  }
  const act = $("lastActivity");
  if (act) {
    act.innerHTML = quotes.slice(0, 6).map(q => `<div class="activity-item"><b>${escapeHtml(q.id)} · ${money(q.totals?.total || 0)}</b><span>${escapeHtml(q.cliente?.cliente || "Cliente")} - ${escapeHtml(q.estado || "Cotización")} - ${new Date(q.fecha).toLocaleString("es-CL")}</span></div>`).join("") || `<p class="hint">Aún no hay actividad comercial.</p>`;
  }
}

function renderSettingsForm() {
  const form = $("settingsForm");
  if (!form) return;
  form.whatsapp.value = db.settings.whatsapp || "";
  form.email.value = db.settings.email || "";
  form.margen.value = db.settings.margen || 0;
  form.footer.value = db.settings.footer || "";
}

function renderAll() {
  renderCatalogControls();
  renderCatalog();
  renderQuoteSelectors();
  renderQuote();
  renderAdminProducts();
  renderSellers();
  renderQuotesTable();
  renderReports();
  renderSettingsForm();
}

function setupEvents() {
  $("searchProduct")?.addEventListener("input", renderCatalog);
  $("categoryFilter")?.addEventListener("change", (e) => {
    selectedCategory = e.target.value;
    renderCatalogControls();
    renderCatalog();
  });
  $("addToQuote")?.addEventListener("click", () => {
    addProductToQuote($("quoteProduct").value, $("quoteQty").value);
  });
  ["discountInput", "deliveryInput"].forEach(id => $(id)?.addEventListener("input", renderQuote));
  $("saveQuote")?.addEventListener("click", () => {
    const q = saveQuote(false);
    if (q) {
      currentQuote = [];
      $("clientForm").reset();
      renderQuote();
    }
  });
  $("whatsappQuote")?.addEventListener("click", sendWhatsapp);
  $("printQuote")?.addEventListener("click", printQuote);

  $("loginBtn")?.addEventListener("click", () => {
    const ok = ($("adminUser").value || "").trim().toLowerCase() === ADMIN_EMAIL && ($("adminPass").value || "") === ADMIN_PASS;
    if (ok) {
      isAdmin = true;
      $("loginPanel").classList.add("hidden");
      $("adminPanel").classList.remove("hidden");
      $("logoutBtn").classList.remove("hidden");
      $("loginMsg").textContent = "";
      toast("Bienvenido al panel administrador");
    } else {
      $("loginMsg").textContent = "Clave incorrecta. Prueba con la clave demo SANJUAN2026.";
      $("loginMsg").style.color = "#dc2626";
    }
  });
  $("logoutBtn")?.addEventListener("click", () => {
    isAdmin = false;
    $("loginPanel").classList.remove("hidden");
    $("adminPanel").classList.add("hidden");
    $("logoutBtn").classList.add("hidden");
  });

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.remove("active"));
      btn.classList.add("active");
      $(btn.dataset.tab)?.classList.add("active");
    });
  });

  $("productForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const p = formData(form);
    const product = {
      id: p.codigo,
      codigo: p.codigo,
      nombre: p.nombre,
      categoria: p.categoria,
      tipo: p.tipo,
      precio_unitario_neto: Number(p.precio_unitario_neto || 0),
      stock: Number(p.stock || 0),
      piezas_paquete: p.piezas_paquete || "",
      valor_paquete_neto: Number(p.valor_paquete_neto || 0) || "",
      unidad: "unidad",
      origen: "Admin"
    };
    if (p.editIndex !== "") db.products[Number(p.editIndex)] = product;
    else db.products.unshift(product);
    resetProductForm();
    saveDB();
    toast("Producto guardado");
  });
  $("resetProductForm")?.addEventListener("click", resetProductForm);

  $("sellerForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const seller = formData(e.currentTarget);
    db.sellers.unshift(seller);
    e.currentTarget.reset();
    saveDB();
    toast("Vendedor agregado");
  });

  $("settingsForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    db.settings = { ...db.settings, ...formData(e.currentTarget) };
    db.settings.margen = Number(db.settings.margen || 0);
    saveDB();
    toast("Configuración guardada");
  });

  $("importExcelBtn")?.addEventListener("click", importExcel);
  $("exportDataBtn")?.addEventListener("click", exportJson);
  $("resetDemoBtn")?.addEventListener("click", () => {
    if (confirm("¿Restaurar datos demo? Se perderán cambios locales.")) {
      resetDBFromPreload();
      currentQuote = [];
      renderAll();
      toast("Demo restaurada");
    }
  });
  $("downloadCsv")?.addEventListener("click", downloadCsv);

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    $("installBtn")?.classList.remove("hidden");
  });
  $("installBtn")?.addEventListener("click", async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt = null;
    } else {
      toast("Para instalar: abre el menú del navegador y elige “Instalar app”.");
    }
  });
}

function parseProductsFromRows(rows) {
  const imported = [];
  let headerMap = null;

  const normalize = (s) => String(s || "").trim();
  const validCode = (s) => /^[A-Z]{1,5}[A-Z0-9-]*\d{2,}|^ARC-|^AUTO-/i.test(normalize(s));

  rows.forEach((row, rowIndex) => {
    const cells = row.map(normalize);
    const joined = cells.join(" | ").toUpperCase();

    if (joined.includes("COD") && (joined.includes("DESC") || joined.includes("PRODUCTO"))) {
      headerMap = {};
      cells.forEach((c, i) => {
        const u = c.toUpperCase();
        if (u.includes("COD")) headerMap.codigo = i;
        if (u.includes("DESC") || u === "PRODUCTO" || u.includes("DESCRIP")) headerMap.nombre = i;
        if (u.includes("TIPO")) headerMap.tipo = i;
        if (u.includes("CATEG")) headerMap.categoria = i;
        if (u.includes("UNITARIO") || u.includes("PRECIO NETO")) headerMap.precio = i;
        if (u.includes("STOCK")) headerMap.stock = i;
        if (u.includes("PZS") || u.includes("PAQUETE")) headerMap.piezas = i;
      });
      return;
    }

    let codigo = headerMap?.codigo !== undefined ? cells[headerMap.codigo] : cells.find(validCode);
    let nombre = headerMap?.nombre !== undefined ? cells[headerMap.nombre] : "";
    let tipo = headerMap?.tipo !== undefined ? cells[headerMap.tipo] : "";
    let categoria = headerMap?.categoria !== undefined ? cells[headerMap.categoria] : "";
    let precio = headerMap?.precio !== undefined ? Number(String(cells[headerMap.precio]).replace(/\./g,"").replace(",", ".")) : 0;
    let piezas = headerMap?.piezas !== undefined ? cells[headerMap.piezas] : "";

    if (!nombre) {
      nombre = cells.find(c => c.length > 8 && !validCode(c) && !/precio|unitario|producto|pzs|valor/i.test(c)) || "";
    }
    if (!codigo && nombre) {
      codigo = "IMP-" + String(imported.length + 1).padStart(3, "0");
    }
    if (!tipo) {
      tipo = cells.find(c => /cepillado|elaborado|impregnado|sub producto|muros|terminaciones|revestimiento/i.test(c)) || "";
    }
    if (!precio) {
      const nums = cells
        .map(c => Number(String(c).replace(/\./g, "").replace(",", ".")))
        .filter(n => Number.isFinite(n) && n > 0);
      const candidates = nums.filter(n => n >= 100 && n <= 10000000);
      precio = candidates[candidates.length - 1] || 0;
    }
    if (codigo && nombre && precio) {
      imported.push({
        id: codigo,
        codigo,
        nombre,
        tipo,
        categoria: categoria || inferCategory(nombre, tipo),
        precio_unitario_neto: Math.round(precio),
        piezas_paquete: piezas || "",
        valor_paquete_neto: "",
        stock: 100,
        unidad: "unidad",
        origen: "Importado por Excel"
      });
    }
  });
  return imported;
}

async function importExcel() {
  const input = $("excelInput");
  const log = $("importLog");
  if (!input?.files?.length) {
    toast("Selecciona un archivo Excel primero");
    return;
  }
  if (!window.XLSX) {
    toast("No se pudo cargar el lector Excel. Revisa conexión a internet.");
    return;
  }
  const file = input.files[0];
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer);
  let imported = [];
  workbook.SheetNames.forEach(name => {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: "" });
    imported = imported.concat(parseProductsFromRows(rows));
  });
  if (!imported.length) {
    log.textContent = "No se detectaron productos. Usa columnas como Código, Descripción Producto, Tipo de Producto, Precio Unitario Neto.";
    toast("No se detectaron productos");
    return;
  }
  imported.forEach(p => {
    const idx = db.products.findIndex(x => x.codigo === p.codigo);
    if (idx >= 0) db.products[idx] = { ...db.products[idx], ...p };
    else db.products.push(p);
  });
  saveDB();
  log.textContent = `Importación lista: ${imported.length} productos detectados y actualizados desde ${file.name}.`;
  toast("Excel importado");
}

function inferCategory(nombre, tipo) {
  const p = `${nombre} ${tipo}`.toLowerCase();
  if (p.includes("ladrillo") || p.includes("teja") || p.includes("enchape") || p.includes("pastel")) return "Arcillas y revestimientos";
  if (p.includes("cepillado")) return "Pino seco cepillado";
  if (p.includes("forro cabaña")) return "Forro cabaña";
  if (p.includes("forro") || p.includes("cielo")) return "Forros y cielos";
  if (p.includes("terraza")) return "Piso terraza";
  if (p.includes("tinglado")) return "Tinglado";
  if (p.includes("tapa") || p.includes("dimensionado") || p.includes("pellet")) return "Subproductos";
  return "Productos";
}

function exportJson() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  downloadBlob(blob, "respaldo_san_juan_madera_app.json");
}

function downloadCsv() {
  const rows = [
    ["ID", "Fecha", "Cliente", "Empresa", "Vendedor", "Estado", "Total"],
    ...db.quotes.map(q => [
      q.id,
      new Date(q.fecha).toLocaleString("es-CL"),
      q.cliente?.cliente || "",
      q.cliente?.empresa || "",
      q.vendedor_nombre || q.vendedor || "",
      q.estado || "",
      q.totals?.total || 0
    ])
  ];
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "reporte_cotizaciones_san_juan.csv");
}

function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[ch]));
}
function escapeAttr(value) { return escapeHtml(value).replace(/`/g, "&#096;"); }

(async function main() {
  await initDB();
  setupEvents();
  renderAll();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  }
})();