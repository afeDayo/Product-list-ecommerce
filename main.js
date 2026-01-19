// main.js

// ───────────────────────────────────────────────────────────────────────────
// 1. Grab references to HTML elements
// ───────────────────────────────────────────────────────────────────────────
const productGrid = document.querySelector(".product-grid");
const templateItem = document.querySelector(".product-item.hidden");

const emptyCartEl = document.querySelector(".cart");
const filledCartEl = document.querySelector(".cart-fill");
const cartItemsContainer = filledCartEl.querySelector("div"); // container for line items
const filledCartHeading = filledCartEl.querySelector("h3"); // <h3>Your Cart (0)</h3>
const grandTotalEl = filledCartEl.querySelector(".grand-t");
const confirmOrderBtn = filledCartEl.querySelector("button");

const modalDesk = document.querySelector(".modal-desk");
const modalItemsContainer = modalDesk.querySelector(".p-4"); // container inside modal for injected items
const startNewOrderBtn = modalDesk.querySelector("button");

let backdropOverlay = null;

// ───────────────────────────────────────────────────────────────────────────
// 2. In‐memory cart: { [index]: { product, quantity } }
// ───────────────────────────────────────────────────────────────────────────
const cart = {};

// ───────────────────────────────────────────────────────────────────────────
// 3. Format number → “$X.XX”
// ───────────────────────────────────────────────────────────────────────────
const formatCurrency = (amount) => `$${amount.toFixed(2)}`;

// ───────────────────────────────────────────────────────────────────────────
// 4. Fetch products array from data.json
// ───────────────────────────────────────────────────────────────────────────
const fetchProducts = async () => {
  try {
    const res = await fetch("/data.json");
    if (!res.ok) throw new Error("Failed to load data.json");
    return await res.json();
  } catch (err) {
    console.error("Error fetching products:", err);
    return [];
  }
};

// ───────────────────────────────────────────────────────────────────────────
// 5. Render products by cloning the hidden template
// ───────────────────────────────────────────────────────────────────────────
const renderProducts = async () => {
  const products = await fetchProducts();

  // Store products globally for later use
  window._loadedProducts = products;

  // Clear any previously rendered clones
  productGrid
    .querySelectorAll(".product-item:not(.hidden)")
    .forEach((el) => el.remove());

  products.forEach((product, index) => {
    // 1) Clone the template
    const clone = templateItem.cloneNode(true);
    clone.classList.remove("hidden"); // un-hide the clone
    clone.setAttribute("data-index", index);

    // 2) Fill in images
    const mobileImg = clone.querySelector("[data-mobile-img]");
    const desktopImg = clone.querySelector("[data-desktop-img]");
    mobileImg.src = product.image.mobile;
    mobileImg.alt = product.name;
    desktopImg.src = product.image.desktop;
    desktopImg.alt = product.name;

    // 3) Fill in category, name, price
    clone.querySelector("[data-category]").textContent = product.category;
    clone.querySelector("[data-name]").textContent = product.name;
    clone.querySelector("[data-price]").textContent = formatCurrency(
      product.price
    );

    // 4) Append to grid
    productGrid.appendChild(clone);
  });

  // Wire up “Add to Cart” listeners on newly created clones
  attachAddToCartListeners();
};

// ───────────────────────────────────────────────────────────────────────────
// 6. Handle clicking “Add to Cart” on any cloned product
// ───────────────────────────────────────────────────────────────────────────
const attachAddToCartListeners = () => {
  productGrid.addEventListener("click", (event) => {
    const addBtn = event.target.closest(".add-to");
    if (!addBtn) return;

    const itemWrapper = addBtn.closest(".product-item");
    const index = Number(itemWrapper.dataset.index);

    // If already in cart, do nothing
    if (cart[index]) return;

    // 1) Replace “.add-to” with a new “.added-to” (quantity = 1)
    const addedDiv = document.createElement("div");
    addedDiv.classList.add(
      "added-to",
      "bg-[var(--Red)]",
      "w-[160px]",
      "flex",
      "items-center",
      "justify-between",
      "p-2.5",
      "rounded-3xl",
      "absolute",
      "bottom-[-21.5px]",
      "left-[24%]",
      "right-[24%]",
      "sm:left-[18%]",
      "sm:right-[18%]"
    );
    addedDiv.innerHTML = `
      <div class="decrement-btn border w-[20px] h-[20px] flex items-center justify-center rounded-full border-[var(--Rose-50)] cursor-pointer" tabindex="0">
        <img src="/assets/images/icon-decrement-quantity.svg" alt="Decrement" />
      </div>
      <p class="quantity-display text-[14px] font-semibold text-[var(--Rose-50)]">1</p>
      <div class="increment-btn border w-[20px] h-[20px] flex items-center justify-center rounded-full border-[var(--Rose-50)] cursor-pointer" tabindex="0">
        <img src="/assets/images/icon-increment-quantity.svg" alt="Increment" />
      </div>
    `;
    const parentRel = addBtn.parentElement;
    parentRel.replaceChild(addedDiv, addBtn);

    // 2) Add product to in-memory cart
    const productObj = window._loadedProducts[index];
    cart[index] = { product: productObj, quantity: 1 };

    // 3) Update cart UI
    refreshCartUI();
  });
};

// ───────────────────────────────────────────────────────────────────────────
// 7. Handle increment / decrement inside “.added-to”
// ───────────────────────────────────────────────────────────────────────────
const attachQuantityListeners = () => {
  productGrid.addEventListener("click", (event) => {
    const incBtn = event.target.closest(".increment-btn");
    const decBtn = event.target.closest(".decrement-btn");
    if (!incBtn && !decBtn) return;

    const itemWrapper = event.target.closest(".product-item");
    const index = Number(itemWrapper.dataset.index);
    if (!cart[index]) return;

    const quantityDisplay = itemWrapper.querySelector(".quantity-display");

    if (incBtn) {
      cart[index].quantity += 1;
      quantityDisplay.textContent = cart[index].quantity;
    } else if (decBtn) {
      if (cart[index].quantity > 1) {
        cart[index].quantity -= 1;
        quantityDisplay.textContent = cart[index].quantity;
      } else {
        removeFromCart(index);
        return;
      }
    }

    refreshCartUI();
  });
};

// ───────────────────────────────────────────────────────────────────────────
// 8. Remove an item from the cart entirely
// ───────────────────────────────────────────────────────────────────────────
const removeFromCart = (index) => {
  delete cart[index];

  // 1) Switch that product's UI back to “.add-to”
  const productWrapper = document.querySelector(
    `.product-item[data-index="${index}"]`
  );
  if (productWrapper) {
    const parentRel = productWrapper.querySelector(".relative");
    const existingAdded = parentRel.querySelector(".added-to");
    if (existingAdded) {
      const addDiv = document.createElement("div");
      addDiv.classList.add(
        "add-to",
        "bg-[var(--Rose-50)]",
        "flex",
        "items-center",
        "justify-center",
        "gap-2",
        "py-2.5",
        "w-[160px]",
        "border",
        "border-[var(--Rose-400)]",
        "rounded-3xl",
        "absolute",
        "bottom-[-21.5px]",
        "left-[24%]",
        "right-[24%]",
        "cursor-pointer",
        "sm:left-[18%]",
        "sm:right-[18%]"
      );
      addDiv.setAttribute("tabindex", "0");
      addDiv.innerHTML = `
        <img src="/assets/images/icon-add-to-cart.svg" alt="Add to cart icon" />
        <a href="#" class="text-[14px] font-semibold text-[var(--Rose-900)]">Add to Cart</a>
      `;
      parentRel.replaceChild(addDiv, existingAdded);
    }
  }

  // 2) Refresh cart UI
  refreshCartUI();
};

// ───────────────────────────────────────────────────────────────────────────
// 9. Refresh Cart UI on every change
// ───────────────────────────────────────────────────────────────────────────
const refreshCartUI = () => {
  const keys = Object.keys(cart);

  if (keys.length === 0) {
    // Show empty cart, hide filled-cart
    emptyCartEl.classList.remove("hidden");
    filledCartEl.classList.add("hidden");

    // Reset cart heading to zero
    filledCartHeading.textContent = "Your Cart (0)";
    return;
  }

  // Show filled-cart, hide empty-cart
  emptyCartEl.classList.add("hidden");
  filledCartEl.classList.remove("hidden");

  // Calculate total quantity across all products
  const totalQuantity = keys.reduce((sum, key) => sum + cart[key].quantity, 0);
  filledCartHeading.textContent = `Your Cart (${totalQuantity})`;

  // Clear previous line items
  cartItemsContainer.innerHTML = "";

  let grandTotal = 0;

  keys.forEach((key) => {
    const { product, quantity } = cart[key];
    const lineTotal = product.price * quantity;
    grandTotal += lineTotal;

    const lineDiv = document.createElement("div");
    lineDiv.classList.add(
      "flex",
      "items-center",
      "justify-between",
      "py-3",
      "border-b",
      "border-[var(--Rose-100)]"
    );
    lineDiv.innerHTML = `
      <div class="flex flex-col items-start gap-1.5">
        <p class="text-[12px] font-semibold text-[var(--Rose-900)]">
          ${product.name}
        </p>
        <div class="flex items-center gap-3">
          <p class="no-pro text-[12px] font-semibold text-[var(--Red)]">
            ${quantity}x
          </p>
          <div class="flex items-center gap-2">
            <p class="price text-[12px] font-normal text-[var(--Rose-500)]">
              @ ${formatCurrency(product.price)}
            </p>
            <p class="total text-[12px] font-semibold text-[var(--Rose-500)]">
              ${formatCurrency(lineTotal)}
            </p>
          </div>
        </div>
      </div>
      <div
        class="cart-del border-2 w-[18px] h-[18px] flex items-center justify-center rounded-full border-[var(--Rose-300)] cursor-pointer"
        data-key="${key}"
        tabindex="0"
      >
        <img src="/assets/images/icon-remove-item.svg" alt="Remove item" />
      </div>
    `;
    cartItemsContainer.appendChild(lineDiv);
  });

  grandTotalEl.textContent = formatCurrency(grandTotal);

  // Attach listeners to each “.cart-del”
  cartItemsContainer.querySelectorAll(".cart-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      const keyToRemove = btn.dataset.key;
      removeFromCart(keyToRemove);
    });
  });
};

// ───────────────────────────────────────────────────────────────────────────
// 10. Populate the modal’s inner <div class="p-4"> with cart items
// ───────────────────────────────────────────────────────────────────────────
const populateModalItems = () => {
  modalItemsContainer.innerHTML = ""; // Clear old lines

  const keys = Object.keys(cart);
  let totalOnModal = 0;

  keys.forEach((key) => {
    const { product, quantity } = cart[key];
    const lineTotal = product.price * quantity;
    totalOnModal += lineTotal;

    const lineDiv = document.createElement("div");
    lineDiv.classList.add(
      "flex",
      "items-center",
      "justify-between",
      "py-3",
      "border-b",
      "border-[var(--Rose-300)]"
    );
    lineDiv.innerHTML = `
      <div class="flex items-center gap-2">
        <img
          src="${product.image.thumbnail}"
          alt="${product.name} thumbnail"
          class="rounded w-[50px]"
        />
        <div class="flex flex-col items-start gap-1.5">
          <p class="text-[12px] font-semibold text-[var(--Rose-900)]">
            ${product.name}
          </p>
          <div class="flex items-center gap-3">
            <p class="text-[12px] font-semibold text-[var(--Red)]">${quantity}x</p>
            <div class="flex items-center gap-2">
              <p class="text-[12px] font-normal text-[var(--Rose-500)]">
                @ ${formatCurrency(product.price)}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div>
        <p class="text-[14px] font-semibold text-[var(--Rose-900)]">
          ${formatCurrency(lineTotal)}
        </p>
      </div>
    `;
    modalItemsContainer.appendChild(lineDiv);
  });

  // Final “Order Total” row
  const totalDiv = document.createElement("div");
  totalDiv.classList.add("flex", "items-center", "justify-between", "pt-4");
  totalDiv.innerHTML = `
    <p class="text-[14px] font-normal text-[var(--Rose-900)]">Order Total</p>
    <h2 class="text-[24px] font-bold text-[var(--Rose-900)]">${formatCurrency(
      totalOnModal
    )}</h2>
  `;
  modalItemsContainer.appendChild(totalDiv);
};

// ───────────────────────────────────────────────────────────────────────────
// 11. Show / hide “Order Confirmed” modal
// ───────────────────────────────────────────────────────────────────────────
const setupModalBehavior = () => {
  confirmOrderBtn.addEventListener("click", () => {
    if (Object.keys(cart).length === 0) return;

    // 1) Insert backdrop overlay
    backdropOverlay = document.createElement("div");
    backdropOverlay.id = "backdrop-overlay";
    Object.assign(backdropOverlay.style, {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      backgroundColor: "rgba(0, 0, 0, 0.4)",
      backdropFilter: "blur(4px)",
      zIndex: 1000,
    });
    document.body.appendChild(backdropOverlay);

    // 2) Populate the modal with current cart items
    populateModalItems();

    // 3) Un-hide the modal and apply positioning
    modalDesk.classList.remove("hidden");
    const isMobile = window.innerWidth <= 640; // Tailwind “sm” = 640px

    if (isMobile) {
      Object.assign(modalDesk.style, {
        display: "flex",
        position: "fixed",
        left: "0",
        right: "0",
        bottom: "-100%",
        transition: "bottom 0.3s ease-in-out",
        zIndex: 1001,
      });
      window.requestAnimationFrame(() => {
        modalDesk.style.bottom = "0";
      });
    } else {
      Object.assign(modalDesk.style, {
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: 1001,
      });
    }
  });

  startNewOrderBtn.addEventListener("click", () => {
    // 1) Remove backdrop
    if (backdropOverlay) {
      document.body.removeChild(backdropOverlay);
      backdropOverlay = null;
    }

    // 2) Hide modal by clearing inline display and re-adding .hidden
    modalDesk.style.display = "none";
    modalDesk.classList.add("hidden");

    // Clear leftover positioning styles
    modalDesk.style.bottom = "";
    modalDesk.style.top = "";
    modalDesk.style.left = "";
    modalDesk.style.transform = "";

    // 3) Clear in-memory cart
    Object.keys(cart).forEach((key) => delete cart[key]);

    // 4) Reset every product back to “.add-to”
    document.querySelectorAll(".product-item").forEach((item) => {
      const idx = item.dataset.index;
      if (!cart[idx]) {
        const parentRel = item.querySelector(".relative");
        const existingAdded = parentRel.querySelector(".added-to");
        if (existingAdded) {
          const addDiv = document.createElement("div");
          addDiv.classList.add(
            "add-to",
            "bg-[var(--Rose-50)]",
            "flex",
            "items-center",
            "justify-center",
            "gap-2",
            "py-2.5",
            "w-[160px]",
            "border",
            "border-[var(--Rose-400)]",
            "rounded-3xl",
            "absolute",
            "bottom-[-21.5px]",
            "left-[24%]",
            "right-[24%]",
            "cursor-pointer",
            "sm:left-[18%]",
            "sm:right-[18%]"
          );
          addDiv.setAttribute("tabindex", "0");
          addDiv.innerHTML = `
            <img src="/assets/images/icon-add-to-cart.svg" alt="Add to cart icon" />
            <a href="#" class="text-[14px] font-semibold text-[var(--Rose-900)]">Add to Cart</a>
          `;
          parentRel.replaceChild(addDiv, existingAdded);
        }
      }
    });

    // 5) Show empty cart
    refreshCartUI();
  });
};

// ───────────────────────────────────────────────────────────────────────────
// 12. Add focus/hover outlines for interactivity
// ───────────────────────────────────────────────────────────────────────────
const setupHoverFocusStates = () => {
  const interactiveSelectors = [
    ".add-to",
    ".increment-btn",
    ".decrement-btn",
    ".cart-del",
    "button",
    ".add-to a",
  ];
  document.querySelectorAll(interactiveSelectors.join(",")).forEach((el) => {
    el.addEventListener("focus", () => {
      el.style.outline = "2px solid var(--Red)";
    });
    el.addEventListener("blur", () => {
      el.style.outline = "";
    });
    el.addEventListener("mouseenter", () => {
      el.style.opacity = "0.9";
    });
    el.addEventListener("mouseleave", () => {
      el.style.opacity = "";
    });
  });
};

// ───────────────────────────────────────────────────────────────────────────
// 13. On page load: render products, wire up listeners, init cart
// ───────────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  await renderProducts();
  attachQuantityListeners();
  refreshCartUI();
  setupModalBehavior();
  setupHoverFocusStates();
});
