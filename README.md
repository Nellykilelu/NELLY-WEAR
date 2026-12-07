# NELLY WEAR — Web-Based Clothing E-Commerce System

An online clothing store for **Nelly Wear**, a fashion business in Nakuru, Kenya, selling women's wear, men's wear and fashion accessories with an African-inspired style. Customers create an account, browse the collection by category, add items to a shopping cart, enter their delivery details at checkout and continue to an M-Pesa payment page.

| | |
|---|---|
| **Project** | Diploma in Information Technology final project |
| **Institution** | Kabarak University, Department of Computer Science |
| **Author** | Nelly Naisula (DIT/N/3143/09/25) |
| **Supervisor** | Mr. Victor Rotich |
| **Live Website** | https://ais-pre-3a5dxm3s2jwjz77fgi4u37-34722788103.europe-west2.run.app |
| **Status** | Customer accounts, catalogue, category filter, cart, checkout, order tracking, Pay on Delivery / manual M-Pesa confirmation, and admin dashboard active |

---

## Contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [System architecture](#system-architecture)
4. [Project structure](#project-structure)
5. [Installation](#installation)
6. [Running the system](#running-the-system)
7. [Working on the code in VS Code](#working-on-the-code-in-vs-code)
8. [Database](#database)
9. [Security](#security)
10. [Testing](#testing)
11. [Known issues and limitations](#known-issues-and-limitations)
12. [Planned work](#planned-work)
13. [Troubleshooting](#troubleshooting)
14. [License](#license)

---

## Features

- **Home page** (`index.php`) with a four-slide banner (women's wear, men's wear, African prints and accessories), a Shop by Category section and the collection.
- **Customer accounts**: customers create an account with their full name, email address and a password of at least 8 characters, typed twice. After signing in, the home page greets them by name ("Welcome back, …!") and shows a **Sign Out** link.
- **Product catalogue**: 11 products with images, descriptions and prices in Kenya Shillings.
- **Category filter**: the Shop page shows **All Products**, **Women's Wear**, **Men's Wear** or **Accessories** (`shop.html?category=women`, `men` or `accessories`). The Categories page links straight to each filtered view.
- **Product details pages** for the dress, T-shirt, jeans and jacket, with size (Small, Medium, Large, XL) and quantity.
- **Shopping cart**: lists each item with size, quantity, price and subtotal, calculates the total and lets the customer remove items. The cart is kept in the browser, so it survives moving between pages.
- **Checkout**: order summary plus the customer's name, M-Pesa phone number (`07XXXXXXXX`, `01XXXXXXXX` or `254…`), email address and delivery location, all checked before the customer can continue.
- **M-Pesa payment page**: shows the customer's details and the amount to pay. *The actual M-Pesa payment is not connected yet* (see [Planned work](#planned-work)).
- **About Us** and **Contact** pages; the contact form opens the visitor's email program addressed to `info@nellywear.com`.

---

## Technology stack

| Layer | Technology |
|---|---|
| Front end | HTML5, CSS3, JavaScript |
| Back end | PHP 8 with `mysqli` prepared statements |
| Database | MySQL / MariaDB (database `nelly_wear`) |
| Web server | Apache (XAMPP) |
| Fonts and images | Google Fonts (Playfair Display, Poppins); product photos from Unsplash |
| Version control | Git and GitHub |

The fonts and product images are loaded from the internet, so the computer needs an internet connection for the pages to look complete.

---

## System architecture

```
 Web browser (HTML, CSS, JavaScript)
     │   - pages, category filter, shopping cart
     │   - cart and checkout details kept in localStorage (nellyCart, nellyCheckout)
     │
     │  HTTP requests / HTML pages
     ▼
 Apache + PHP (XAMPP)
     │   - signup.php, login.php, logout.php, index.php
     │   - sessions remember the signed-in customer
     │
     │  mysqli prepared statements (db.php)
     ▼
 MySQL / MariaDB database: nelly_wear
         - customers  (built)
         - categories, products, orders, order_items  (planned)
```

---

## Project structure

```
NELLY-WEAR/
├── index.php            Home page (banner, categories, collection, welcome message after sign in)
├── index.html           Earlier version of the home page (still linked by the Home link of most pages)
├── shop.html            11 products, category buttons and the category filter
├── categories.html      Women's Wear, Men's Wear and Accessories, linked to the filtered Shop page
├── dress.html           Product details pages: image, price, description,
├── tshirt.html          size, quantity and Add to Cart
├── jeans.html
├── jacket.html
├── cart.html            Shopping cart page
├── cart.js              Cart code shared by the cart and product pages (add, show, total, remove)
├── checkout.html        Order summary and customer / delivery details form
├── payment.html         M-Pesa payment page
├── about.html           About Nelly Wear, mission and vision
├── contact.html         Contact details and message form
├── signup.html          Create Account form  ──► signup.php
├── signup.php           Checks the details and saves the new customer (hashed password)
├── login.html           Sign In form  ──► login.php
├── login.php            Checks the password and starts the customer's session
├── logout.php           Ends the session and returns to the Sign In page
├── db.php               Database connection (nelly_wear)
├── style.css            Styles used by the home pages (other pages contain their own styles)
│
├── auth.css, auth.js    Earlier files, no longer used by any page
├── script.js            Earlier cart counter script, not used by any page
├── hello.php            Development check that the mysqli extension is enabled
└── test_connection.php  Empty development file
```

---

## Installation

### Requirements

- Windows 10/11 (or any system that runs XAMPP)
- [XAMPP](https://www.apachefriends.org) with PHP 8 and MySQL/MariaDB
- A modern web browser (tested on Google Chrome)
- Git (optional, to clone the repository)

### Steps

1. **Get the code** into XAMPP's web folder:
   ```bash
   cd C:\xampp\htdocs
   git clone https://github.com/Nellykilelu/NELLY-WEAR.git
   ```
   or download the ZIP from GitHub and extract it to `C:\xampp\htdocs\NELLY-WEAR`.

2. **Start Apache and MySQL** in the XAMPP Control Panel.

3. **Create the database.** Open **http://localhost/phpmyadmin**, click the **SQL** tab and run:
   ```sql
   CREATE DATABASE IF NOT EXISTS nelly_wear
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

   USE nelly_wear;

   CREATE TABLE IF NOT EXISTS customers (
       id         INT AUTO_INCREMENT PRIMARY KEY,
       full_name  VARCHAR(100) NOT NULL,
       email      VARCHAR(150) NOT NULL UNIQUE,
       password   VARCHAR(255) NOT NULL,
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
   );
   ```
   The column names `id`, `full_name`, `email` and `password` must stay exactly as shown, because `signup.php` and `login.php` use them.

4. **Check the connection settings** in `db.php`. The default XAMPP settings are used:
   ```php
   $conn = new mysqli("localhost", "root", "", "nelly_wear");
   ```
   If your MySQL `root` account has a password, put it in the third value (`""`).

5. Open **http://localhost/NELLY-WEAR/index.php**.

---

## Running the system

1. Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
2. Go to **http://localhost/NELLY-WEAR/index.php**.
3. Click **Create Account**, fill in the form and click **Create My Account**. You are taken to the Sign In page.
4. Sign in with the same email address and password. The home page now shows **Welcome back, *your name*!** and a **Sign Out** link.

### How a customer buys a product

1. Open **Shop** (or **Categories** → **Explore Collection**) and pick a category.
2. For the dress, T-shirt, jeans or jacket, click **View Details**, choose a size and quantity and click **Add to Cart**. Other products are added with the **Add to Cart** button on the Shop page.
3. Review the cart, remove anything not needed and click **Proceed to Checkout**.
4. Enter your name, M-Pesa phone number, email address and delivery location, then click **Continue to Payment**.
5. The payment page shows the amount to pay. *The Pay with M-Pesa button only shows a message for now.*

> Open the system through `http://localhost/...`, not by double-clicking the files. PHP pages (sign up, sign in, home page greeting) only work when Apache runs them.

---

## Working on the code in VS Code

1. Open the folder: **File → Open Folder… → `C:\xampp\htdocs\NELLY-WEAR`**, or from a terminal:
   ```bash
   code C:\xampp\htdocs\NELLY-WEAR
   ```
2. Keep Apache and MySQL running in XAMPP.
3. Edit a file, save it (**Ctrl+S**) and refresh the browser (**F5**). There is no build step.

Recommended extension: **PHP Intelephense** (code completion and error highlighting).

### Saving changes to GitHub

```bash
git add .
git commit -m "Short description of the change"
git push
```

---

## Database

The database is named `nelly_wear`.

| Table | Purpose | Status |
|---|---|---|
| `customers` | Name, email address and hashed password of each customer | **Built** |
| `categories` | Women's Wear, Men's Wear and Accessories | Planned |
| `products` | Name, description, price, image and category of each product | Planned |
| `orders` | Customer, date, delivery location, total amount and status of each order | Planned |
| `order_items` | Products in each order, with size, quantity and price | Planned |

Products and prices are currently written into the HTML pages and the price list in `cart.js`, and the cart and checkout details are kept in the browser's `localStorage`. They are not saved in the database yet.

---

## Security

| Measure | How it is implemented |
|---|---|
| Password storage | `password_hash()` / `password_verify()` (bcrypt); passwords are never stored as plain text |
| SQL injection | Sign up and sign in use `mysqli` prepared statements |
| Session security | The session ID is regenerated when a customer signs in; Sign Out destroys the session |
| Registration checks | The browser checks required fields, email format and the 8-character minimum; PHP checks all of these again, plus matching passwords and duplicate email |
| Error messages | A failed sign in shows only "Incorrect email or password", without saying which one was wrong |

**Before going live:** create a separate MySQL user with a strong password for the site instead of `root`, and turn off `display_errors` in `db.php` and `signup.php` so that error details are not shown to customers.

---

## Testing

The system was tested on 1 December 2026 in Google Chrome on Windows, with PHP 8.3 and MariaDB 10.11 (XAMPP), using fictitious customer details.

| Result | Number of test cases |
|---|---|
| Passed | 16 |
| Partly passed | 4 |
| Failed | 2 |
| Not yet implemented | 3 |
| **Total** | **25** |

Passed tests include account creation and all its validation messages, duplicate email, password hashing, sign in, wrong password, sign out, product display, category filter, adding from the details pages, removing items, cart totals, checkout validation and the empty-cart message. The full test cases and results are in Chapter Four of the project report.

**Still to do:** user acceptance testing with Nelly Wear and potential customers.

---

## Known issues and limitations

- Products added directly from the **Shop** page (the outfit and the accessories) appear in the cart with the name **"undefined"**. The price and total are correct. The Shop page saves the name as `name`, while `cart.js` reads `product`.
- The quantity cannot be changed on the cart page.
- The menu always shows **Cart (0)**.
- Most pages link **Home** to `index.html`, so the "Welcome back" message is only visible on `index.php`.
- On phone-width screens (about 390 px), part of the top bar and menu on the home page runs off the screen.
- There is no product search.
- Orders are not stored for the business, and there are no administrator pages.
- M-Pesa payment is not connected.
- Tested in Google Chrome only.

---

## Planned work

1. Save each order and its items in the database, linked to the signed-in customer.
2. Store products and categories in the database and show them from there.
3. Add administrator pages, behind their own login, to manage products, categories and orders.
4. Connect M-Pesa payments through the [Safaricom Daraja API](https://developer.safaricom.co.ke).
5. Fix the known cart issues, point every Home link to `index.php`, add product search and improve the phone layout.
6. Add a `database/setup.sql` script and remove the unused files.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| Page does not load at http://localhost/NELLY-WEAR | Apache is not running — start it in XAMPP |
| "CONNECTION ERROR: …" | MySQL is not running, the `nelly_wear` database does not exist, or the password in `db.php` is wrong |
| "Unknown column …" or registration error | The `customers` table is missing or its columns are named differently — run the SQL in [Installation](#installation) step 3 |
| Sign up / sign in shows PHP code or does nothing | The page was opened as a file — open it through http://localhost/ |
| Apache will not start | Port 80 is in use (often Skype or IIS) — close that program or change Apache's port |
| Images or fonts missing | No internet connection — they are loaded online |
| Cart shows "undefined" | Known issue for products added from the Shop page (see above) |

---

## License

© 2026 Nelly Naisula. All rights reserved.
Developed as an academic project for Kabarak University. No part of this project may be reproduced or distributed without the written permission of the author or Kabarak University.
