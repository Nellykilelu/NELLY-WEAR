
const productPrices = {
    "Classic Casual T-Shirt": 1200,
    "Classic Blue Jeans": 2000,
    "Elegant Women's Dress": 2500,
    "Stylish Jacket": 3500
};

function getCart() {
    return JSON.parse(localStorage.getItem("nellyCart")) || [];
}

function saveCart(cart) {
    localStorage.setItem("nellyCart", JSON.stringify(cart));
}

// Add products to the shopping cart
document.querySelectorAll('form[action="cart.php"]').forEach(function(form) {
    form.addEventListener("submit", function(event) {
        event.preventDefault();

        const product = form.querySelector('[name="product"]').value;
        const size = form.querySelector('[name="size"]').value;
        const quantity = parseInt(form.querySelector('[name="quantity"]').value);

        if (!product || !size || !quantity || quantity < 1) {
            alert("Please select a size and quantity.");
            return;
        }

        const cart = getCart();

        cart.push({
            product: product,
            size: size,
            quantity: quantity,
            price: productPrices[product]
        });

        saveCart(cart);

        window.location.href = "cart.html";
    });
});

// Display cart products
function displayCart() {
    const cartItems = document.getElementById("cart-items");
    const cartTotal = document.getElementById("cart-total");

    if (!cartItems || !cartTotal) {
        return;
    }

    const cart = getCart();
    cartItems.innerHTML = "";

    if (cart.length === 0) {
        cartItems.innerHTML = "<p>Your shopping cart is empty.</p>";
        cartTotal.textContent = "0";
        return;
    }

    let total = 0;

    cart.forEach(function(item, index) {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;

        cartItems.innerHTML += `
            <div class="cart-item">
                <div>
                    <h3>${item.product}</h3>
                    <p>Size: ${item.size}</p>
                    <p>Quantity: ${item.quantity}</p>
                    <p>Price: KSh ${item.price.toLocaleString()}</p>
                    <p>Subtotal: KSh ${itemTotal.toLocaleString()}</p>
                </div>
                <button class="remove-btn" onclick="removeItem(${index})">
                    Remove
                </button>
            </div>
        `;
    });

    cartTotal.textContent = total.toLocaleString();
}

// Remove a product
function removeItem(index) {
    const cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
    displayCart();
}

// Display cart when cart.html opens
displayCart();
