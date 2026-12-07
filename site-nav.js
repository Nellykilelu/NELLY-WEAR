(function () {
  window.__nellyCsrfToken = "";
  window.__nellySession = { customer: null, admin: null };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  window.nellyEscapeHtml = escapeHtml;

  window.nellyToast = function (message, type) {
    let container = document.getElementById("nelly-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "nelly-toast-container";
      container.style.cssText =
        "position:fixed;bottom:22px;right:22px;z-index:9999;display:flex;flex-direction:column;gap:10px;max-width:340px;";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    const bg =
      type === "error"
        ? "#8f2430"
        : type === "warning"
          ? "#9b7540"
          : "#171717";
    toast.style.cssText =
      "background:" +
      bg +
      ";color:#fff;padding:13px 18px;border-radius:6px;border-left:4px solid #d8b77a;box-shadow:0 8px 24px rgba(0,0,0,0.2);font-size:13px;line-height:1.5;";
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      toast.remove();
    }, 3500);
  };

  window.nellyUpdateCartCount = function () {
    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem("nellyCart")) || [];
      if (!Array.isArray(cart)) cart = [];
    } catch {
      cart = [];
    }
    const count = cart.reduce(function (sum, item) {
      return sum + (parseInt(item.quantity, 10) || 1);
    }, 0);

    document.querySelectorAll('a[href="cart.html"]').forEach(function (link) {
      if (link.closest("header") || link.classList.contains("cart-nav-link")) {
        link.textContent = "Cart (" + count + ")";
      }
    });
  };

  function updateHeaderAndFooter(session) {
    const header = document.querySelector("header");
    if (header) {
      const loginLinks = header.querySelectorAll('a[href="login.html"]');
      const signupLinks = header.querySelectorAll('a[href="signup.html"]');

      if (session && session.customer) {
        loginLinks.forEach(function (el) {
          el.textContent = "My Orders";
          el.setAttribute("href", "orders.html");
        });
        signupLinks.forEach(function (el) {
          el.textContent = "Sign Out";
          el.setAttribute("href", "logout.php");
        });
      } else if (session && session.admin) {
        loginLinks.forEach(function (el) {
          el.textContent = "Admin";
          el.setAttribute("href", "admin.html");
        });
        signupLinks.forEach(function (el) {
          el.textContent = "Sign Out";
          el.setAttribute("href", "logout.php");
        });
      }
    }

    const footer = document.querySelector("footer");
    if (footer && !footer.querySelector('a[href="admin.html"]')) {
      const p = document.createElement("p");
      p.style.marginTop = "8px";
      p.style.fontSize = "12px";
      p.innerHTML =
        '<a href="orders.html" style="color:#d8b77a;text-decoration:none;margin:0 8px;">Track My Orders</a> | ' +
        '<a href="admin.html" style="color:#d8b77a;text-decoration:none;margin:0 8px;">Admin Portal</a>';
      footer.appendChild(p);
    }
  }

  window.nellyEnsureSession = async function () {
    try {
      const res = await fetch("/api/session", { credentials: "same-origin" });
      if (!res.ok) return window.__nellySession;
      const data = await res.json();
      window.__nellySession = data;
      window.__nellyCsrfToken = data.csrfToken || "";
      updateHeaderAndFooter(data);
      return data;
    } catch {
      return window.__nellySession;
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    window.nellyUpdateCartCount();
    window.nellyEnsureSession();
  });
})();
