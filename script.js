(() => {
  "use strict";

  const groups = Array.isArray(window.CATALOG_GROUPS) ? window.CATALOG_GROUPS : [];
  const sections = [
    { category: "vinos", label: "Vinos", anchor: "vinos" },
    { category: "piscos", label: "Piscos", anchor: "piscos" },
    { category: "cremas-complementos", label: "Cremas y complementos", anchor: "cremas-complementos" }
  ];

  const els = {
    ageGate: document.getElementById("ageGate"),
    confirmAge: document.getElementById("confirmAge"),
    denyAge: document.getElementById("denyAge"),
    ageDenied: document.getElementById("ageDenied"),
    site: document.getElementById("site"),
    catalogRoot: document.getElementById("catalogRoot"),
    searchInput: document.getElementById("searchInput"),
    resultsCount: document.getElementById("resultsCount"),
    emptyState: document.getElementById("emptyState"),
    clearSearch: document.getElementById("clearSearch"),
    cartDrawer: document.getElementById("cartDrawer"),
    drawerBackdrop: document.getElementById("drawerBackdrop"),
    openCart: document.getElementById("openCart"),
    closeCart: document.getElementById("closeCart"),
    cartItems: document.getElementById("cartItems"),
    cartEmpty: document.getElementById("cartEmpty"),
    cartCount: document.getElementById("cartCount"),
    cartTotal: document.getElementById("cartTotal"),
    sendWhatsApp: document.getElementById("sendWhatsApp"),
    clearCart: document.getElementById("clearCart"),
    orderPhone: document.getElementById("orderPhone"),
    toast: document.getElementById("toast"),
    menuToggle: document.getElementById("menuToggle"),
    mainNav: document.getElementById("mainNav")
  };

  let activeCategory = "all";
  let searchTerm = "";
  let cart = loadCart();
  let toastTimer;

  const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  const slugify = (value) => normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const formatMoney = (value) => `S/ ${Number(value).toFixed(2)}`;

  function getProduct(group, name, price) {
    return {
      id: `${group.id}-${slugify(name)}`,
      name,
      price,
      category: group.category,
      section: group.section,
      line: group.line,
      presentation: group.presentation
    };
  }

  const allProducts = groups.flatMap(group => group.products.map(([name, price]) => getProduct(group, name, price)));
  const productById = new Map(allProducts.map(product => [product.id, product]));

  function revealSite() {
    els.ageGate.hidden = true;
    els.site.setAttribute("aria-hidden", "false");
    document.body.classList.remove("age-locked");
  }

  function initializeAgeGate() {
    let verified = false;
    try { verified = sessionStorage.getItem("aladino-age-verified") === "yes"; } catch (_) {}
    if (verified) revealSite();

    els.confirmAge.addEventListener("click", () => {
      try { sessionStorage.setItem("aladino-age-verified", "yes"); } catch (_) {}
      revealSite();
      document.querySelector(".hero .button")?.focus();
    });

    els.denyAge.addEventListener("click", () => {
      els.ageDenied.hidden = false;
      els.confirmAge.hidden = true;
      els.denyAge.hidden = true;
      els.ageDenied.setAttribute("tabindex", "-1");
      els.ageDenied.focus();
    });
  }

  function productMatches(product) {
    if (activeCategory !== "all" && product.category !== activeCategory) return false;
    if (!searchTerm) return true;
    const haystack = normalize([product.name, product.line, product.presentation, product.section].join(" "));
    return haystack.includes(normalize(searchTerm));
  }

  function renderCatalog() {
    let visibleCount = 0;
    const sectionMarkup = sections.map(section => {
      if (activeCategory !== "all" && activeCategory !== section.category) return "";
      const groupMarkup = groups
        .filter(group => group.category === section.category)
        .map(group => {
          const visibleProducts = group.products
            .map(([name, price]) => getProduct(group, name, price))
            .filter(productMatches);
          if (!visibleProducts.length) return "";
          visibleCount += visibleProducts.length;
          const productRows = visibleProducts.map(product => `
            <li class="product-row">
              <span class="product-name" title="${product.name}">${product.name}</span>
              <span class="product-dots" aria-hidden="true"></span>
              <span class="product-price">S/ ${product.price}</span>
              <button class="add-product" type="button" data-product-id="${product.id}" aria-label="Agregar ${product.name}, ${group.presentation}, al pedido">+</button>
            </li>
          `).join("");
          return `
            <article class="catalog-card" data-wide="${visibleProducts.length > 9}">
              <header class="catalog-card__header">
                <h3>${group.line}</h3>
                <span class="catalog-card__presentation">${group.presentation}</span>
              </header>
              <ul class="product-list">${productRows}</ul>
            </article>
          `;
        }).join("");

      if (!groupMarkup) return "";
      return `
        <section class="catalog-section" id="${section.anchor}">
          <div class="section-heading"><h2>${section.label}</h2></div>
          <div class="group-grid">${groupMarkup}</div>
        </section>
      `;
    }).join("");

    els.catalogRoot.innerHTML = sectionMarkup;
    els.emptyState.hidden = visibleCount !== 0;
    els.catalogRoot.hidden = visibleCount === 0;
    els.resultsCount.textContent = visibleCount === 1 ? "1 producto disponible" : `${visibleCount} productos disponibles`;
  }

  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem("aladino-cart") || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch (_) {
      return {};
    }
  }

  function saveCart() {
    try { localStorage.setItem("aladino-cart", JSON.stringify(cart)); } catch (_) {}
  }

  function addToCart(productId) {
    if (!productById.has(productId)) return;
    cart[productId] = (cart[productId] || 0) + 1;
    saveCart();
    renderCart();
    showToast("Producto agregado al pedido");
  }

  function updateQuantity(productId, change) {
    if (!cart[productId]) return;
    cart[productId] += change;
    if (cart[productId] <= 0) delete cart[productId];
    saveCart();
    renderCart();
  }

  function removeFromCart(productId) {
    delete cart[productId];
    saveCart();
    renderCart();
  }

  function renderCart() {
    const entries = Object.entries(cart)
      .map(([id, quantity]) => ({ product: productById.get(id), quantity }))
      .filter(item => item.product && item.quantity > 0);

    const itemCount = entries.reduce((sum, item) => sum + item.quantity, 0);
    const total = entries.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

    els.cartCount.textContent = itemCount;
    els.cartTotal.textContent = formatMoney(total);
    els.cartEmpty.hidden = entries.length > 0;
    els.cartItems.hidden = entries.length === 0;
    els.sendWhatsApp.disabled = entries.length === 0;
    els.clearCart.disabled = entries.length === 0;

    els.cartItems.innerHTML = entries.map(({ product, quantity }) => `
      <article class="cart-item">
        <div>
          <h3>${product.name}</h3>
          <p>${product.line} · ${product.presentation}</p>
        </div>
        <strong class="cart-item__price">${formatMoney(product.price * quantity)}</strong>
        <div class="quantity" aria-label="Cantidad de ${product.name}">
          <button type="button" data-action="decrease" data-product-id="${product.id}" aria-label="Quitar uno">−</button>
          <span>${quantity}</span>
          <button type="button" data-action="increase" data-product-id="${product.id}" aria-label="Agregar uno">+</button>
        </div>
        <button class="remove-item" type="button" data-action="remove" data-product-id="${product.id}">Eliminar</button>
      </article>
    `).join("");
  }

  function openCart() {
    els.drawerBackdrop.hidden = false;
    els.cartDrawer.classList.add("is-open");
    els.cartDrawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    els.closeCart.focus();
  }

  function closeCart() {
    els.cartDrawer.classList.remove("is-open");
    els.cartDrawer.setAttribute("aria-hidden", "true");
    els.drawerBackdrop.hidden = true;
    document.body.style.overflow = "";
    els.openCart.focus();
  }

  function sendOrder() {
    const entries = Object.entries(cart)
      .map(([id, quantity]) => ({ product: productById.get(id), quantity }))
      .filter(item => item.product && item.quantity > 0);
    if (!entries.length) return;

    const total = entries.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const lines = [
      "Hola, deseo realizar el siguiente pedido de Aladino:",
      "",
      ...entries.map(({ product, quantity }) => `• ${quantity} x ${product.name} — ${product.line}, ${product.presentation} — ${formatMoney(product.price * quantity)}`),
      "",
      `Total: ${formatMoney(total)}`,
      "",
      "Por favor, confirmen disponibilidad y entrega."
    ];
    const url = `https://wa.me/${els.orderPhone.value}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener");
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 1800);
  }

  function bindEvents() {
    document.querySelector(".category-pills").addEventListener("click", event => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      activeCategory = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("is-active", item === button));
      renderCatalog();
    });

    els.searchInput.addEventListener("input", () => {
      searchTerm = els.searchInput.value;
      renderCatalog();
    });

    els.clearSearch.addEventListener("click", () => {
      searchTerm = "";
      activeCategory = "all";
      els.searchInput.value = "";
      document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("is-active", item.dataset.filter === "all"));
      renderCatalog();
      els.searchInput.focus();
    });

    els.catalogRoot.addEventListener("click", event => {
      const button = event.target.closest("[data-product-id]");
      if (button) addToCart(button.dataset.productId);
    });

    els.cartItems.addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const { action, productId } = button.dataset;
      if (action === "increase") updateQuantity(productId, 1);
      if (action === "decrease") updateQuantity(productId, -1);
      if (action === "remove") removeFromCart(productId);
    });

    els.openCart.addEventListener("click", openCart);
    els.closeCart.addEventListener("click", closeCart);
    els.drawerBackdrop.addEventListener("click", closeCart);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && els.cartDrawer.classList.contains("is-open")) closeCart();
    });

    els.clearCart.addEventListener("click", () => {
      cart = {};
      saveCart();
      renderCart();
    });
    els.sendWhatsApp.addEventListener("click", sendOrder);

    els.menuToggle.addEventListener("click", () => {
      const open = els.mainNav.classList.toggle("is-open");
      els.menuToggle.setAttribute("aria-expanded", String(open));
    });
    els.mainNav.addEventListener("click", event => {
      if (event.target.matches("a")) {
        els.mainNav.classList.remove("is-open");
        els.menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  initializeAgeGate();
  bindEvents();
  renderCatalog();
  renderCart();
})();
