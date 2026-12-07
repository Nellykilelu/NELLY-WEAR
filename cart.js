const fallbackPrices = {
  "Classic Casual T-Shirt": 1200,
  "Classic Blue Jeans": 2000,
  "Elegant Women's Dress": 2500,
  "Stylish Jacket": 3500,
};

function getCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem("nellyCart")) || [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("nellyCart", JSON.stringify(cart));
  if (typeof window.nellyUpdateCartCount === "function") {
    window.nellyUpdateCartCount();
  }
}

function showMessage(msg, type) {
  if (typeof window.nellyToast === "function") {
    window.nellyToast(msg, type);
  }
}

function escapeText(value) {
  if (typeof window.nellyEscapeHtml === "function") {
    return window.nellyEscapeHtml(value);
  }
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let catalogCache = null;

async function fetchCatalog() {
  if (catalogCache) return catalogCache;
  try {
    const res = await fetch("/api/products");
    if (res.ok) {
      catalogCache = await res.json();
      return catalogCache;
    }
  } catch {
    // fallback if offline
  }
  return [];
}

// Handle Add to Cart forms on product detail pages (dress.html, tshirt.html, jeans.html, jacket.html, product.html)
document.querySelectorAll('form[action="cart.php"]').forEach(function (form) {
  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const productInput = form.querySelector('[name="product"]');
    const productIdInput = form.querySelector('[name="productId"]');
    const sizeInput = form.querySelector('[name="size"]');
    const qtyInput = form.querySelector('[name="quantity"]');

    const productName = productInput ? productInput.value.trim() : "";
    const productId = productIdInput ? Number(productIdInput.value) : null;
    const size = sizeInput ? sizeInput.value.trim() : "";
    const quantity = qtyInput ? parseInt(qtyInput.value, 10) : 0;

    if (!productName || !size || !quantity || quantity < 1) {
      showMessage("Please select a size and valid quantity.", "error");
      return;
    }

    const catalog = await fetchCatalog();
    const matched = catalog.find(function (p) {
      return (
        (productId && p.id === productId) ||
        p.name.toLowerCase() === productName.toLowerCase()
      );
    });

    const price = matched
      ? matched.price
      : fallbackPrices[productName] || 0;
    const maxStock = matched ? matched.stock : 50;

    if (matched && matched.stock <= 0) {
      showMessage("Sorry, this product is currently out of stock.", "error");
      return;
    }

    const cart = getCart();
    const existing = cart.find(function (item) {
      const itemName = (item.product || item.name || "").toLowerCase();
      return itemName === productName.toLowerCase() && item.size === size;
    });

    const newQty = (existing ? existing.quantity : 0) + quantity;
    if (matched && newQty > maxStock) {
      showMessage(
        "Only " + maxStock + " item(s) available in stock for " + productName + ".",
        "warning"
      );
      return;
    }

    if (existing) {
      existing.quantity = newQty;
      existing.price = price;
      existing.productId = matched ? matched.id : existing.productId;
      existing.image_url = matched ? matched.image_url : existing.image_url;
    } else {
      cart.push({
        productId: matched ? matched.id : productId,
        product: productName,
        name: productName,
        size: size,
        quantity: quantity,
        price: price,
        image_url: matched ? matched.image_url : "",
      });
    }

    saveCart(cart);
    window.location.href = "cart.html";
  });
});

// Display cart products on cart.html with live catalog sync
async function displayCart() {
  const cartItems = document.getElementById("cart-items");
  const cartTotal = document.getElementById("cart-total");

  if (!cartItems || !cartTotal) {
    return;
  }

  let cart = getCart();
  const catalog = await fetchCatalog();

  // Normalize and sync prices/names from DB
  cart = cart.map(function (item) {
    const label = item.product || item.name || "Product";
    const matched = catalog.find(function (p) {
      return (
        (item.productId && p.id === Number(item.productId)) ||
        p.name.toLowerCase() === label.toLowerCase()
      );
    });
    return {
      productId: matched ? matched.id : item.productId || null,
      product: matched ? matched.name : label,
      name: matched ? matched.name : label,
      size: item.size || "One Size",
      quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
      price: matched ? matched.price : Number(item.price || fallbackPrices[label] || 0),
      stock: matched ? matched.stock : 50,
      image_url: matched ? matched.image_url : item.image_url || "",
    };
  });
  saveCart(cart);

  cartItems.innerHTML = "";

  if (cart.length === 0) {
    cartItems.innerHTML =
      '<div style="text-align:center;padding:30px 10px;"><p style="color:#777;margin-bottom:14px;">Your shopping cart is empty.</p><a href="shop.html" style="display:inline-block;background:#171717;color:#fff;padding:11px 22px;text-decoration:none;border-radius:4px;">Browse Collection</a></div>';
    cartTotal.textContent = "0";
    return;
  }

  let total = 0;

  cart.forEach(function (item, index) {
    const itemTotal = item.price * item.quantity;
    total += itemTotal;
    const stockWarning =
      item.stock <= 0
        ? '<p style="color:#a83232;font-weight:bold;">Out of stock — please remove this item</p>'
        : item.quantity > item.stock
          ? '<p style="color:#a83232;font-weight:bold;">Only ' + item.stock + ' available in stock</p>'
          : '<p style="color:#555;font-size:12px;">In stock: ' + item.stock + '</p>';

    const imgHtml = item.image_url
      ? '<img src="' +
        escapeText(item.image_url) +
        '" alt="' +
        escapeText(item.product) +
        '" style="width:82px;height:96px;object-fit:cover;border-radius:6px;flex-shrink:0;">'
      : "";

    cartItems.innerHTML += `
      <div class="cart-item">
        <div style="display:flex;gap:16px;align-items:center;">
          ${imgHtml}
          <div>
            <h3>${escapeText(item.product)}</h3>
            <p>Size: ${escapeText(item.size)}</p>
            <p>Price: KSh ${item.price.toLocaleString()}</p>
            ${stockWarning}
            <div style="display:flex;align-items:center;gap:8px;margin-top:8px;">
              <button type="button" class="qty-btn" onclick="updateQuantity(${index}, -1)" aria-label="Decrease quantity" style="width:30px;height:30px;border:1px solid #ccc;background:#faf8f4;border-radius:4px;cursor:pointer;font-weight:bold;">-</button>
              <span style="min-width:24px;text-align:center;font-weight:bold;">${item.quantity}</span>
              <button type="button" class="qty-btn" onclick="updateQuantity(${index}, 1)" aria-label="Increase quantity" style="width:30px;height:30px;border:1px solid #ccc;background:#faf8f4;border-radius:4px;cursor:pointer;font-weight:bold;">+</button>
              <span style="margin-left:10px;font-weight:bold;color:#9b7540;">Subtotal: KSh ${itemTotal.toLocaleString()}</span>
            </div>
          </div>
        </div>
        <button type="button" class="remove-btn" onclick="removeItem(${index})">
          Remove
        </button>
      </div>
    `;
  });

  cartTotal.textContent = total.toLocaleString();
}

window.updateQuantity = async function (index, delta) {
  const cart = getCart();
  const item = cart[index];
  if (!item) return;

  const catalog = await fetchCatalog();
  const matched = catalog.find(function (p) {
    return (
      (item.productId && p.id === Number(item.productId)) ||
      p.name.toLowerCase() === (item.product || item.name || "").toLowerCase()
    );
  });
  const maxStock = matched ? matched.stock : 50;
  const nextQty = (parseInt(item.quantity, 10) || 1) + delta;

  if (nextQty < 1) {
    return;
  }
  if (matched && nextQty > maxStock) {
    showMessage(
      "Cannot exceed available stock (" + maxStock + ") for " + item.product + ".",
      "warning"
    );
    return;
  }

  item.quantity = nextQty;
  saveCart(cart);
  displayCart();
};

window.removeItem = function (index) {
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  displayCart();
  showMessage("Item removed from cart.");
};

displayCart();
