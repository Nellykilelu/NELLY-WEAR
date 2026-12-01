
<?php
session_start();

$isLoggedIn = isset($_SESSION["customer_id"]);
$customerName = $_SESSION["customer_name"] ?? "";
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nelly Wear | African Fashion, Modern Style</title>

    <link rel="stylesheet" href="style.css">

    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: Arial, sans-serif;
            background: #fff;
            color: #222;
        }

        .welcome-message {
            background: #4b1f32;
            color: white;
            text-align: right;
            padding: 10px 7%;
            font-size: 13px;
        }

        .welcome-message a {
            color: #f0c9a4;
            text-decoration: none;
            margin-left: 8px;
        }

        header {
            background: white;
            padding: 20px 7%;
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 20px;
            border-bottom: 1px solid #eee;
        }

        .logo {
            font-size: 27px;
            font-weight: bold;
            color: #171717;
            text-decoration: none;
            letter-spacing: 2px;
        }

        nav {
            display: flex;
            gap: 25px;
            flex-wrap: wrap;
        }

        nav a,
        .account-links a {
            text-decoration: none;
            color: #333;
            font-size: 14px;
        }

        nav a:hover,
        .account-links a:hover {
            color: #8b4b5d;
        }

        .account-links {
            display: flex;
            gap: 15px;
            align-items: center;
            flex-wrap: wrap;
        }

        .account-links .signup {
            background: #4b1f32;
            color: white;
            padding: 11px 16px;
            border-radius: 4px;
        }

        /* AFRICAN-INSPIRED CAROUSEL */

        .hero {
            position: relative;
            height: 560px;
            overflow: hidden;
            padding: 0;
            color: white;
            background: #4b1f32;
        }

        .hero-slide {
            position: absolute;
            inset: 0;
            opacity: 0;
            visibility: hidden;
            transition: opacity 1s ease;
        }

        .hero-slide.active {
            opacity: 1;
            visibility: visible;
        }

        .hero-slide img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            object-position: center;
            position: absolute;
            inset: 0;
        }

        .hero-slide::after {
            content: "";
            position: absolute;
            inset: 0;
            background: linear-gradient(
                90deg,
                rgba(35, 12, 23, 0.82),
                rgba(56, 20, 36, 0.60),
                rgba(35, 12, 23, 0.12)
            );
        }

        .hero-content {
            position: relative;
            z-index: 2;
            height: 100%;
            max-width: 690px;
            padding: 60px 10%;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }

        .hero-eyebrow {
            color: #f0c9a4;
            letter-spacing: 4px;
            font-size: 13px;
            font-weight: bold;
            margin-bottom: 18px;
        }

        .hero h1 {
            font-family: Georgia, serif;
            font-size: 56px;
            line-height: 1.12;
            margin-bottom: 20px;
        }

        .hero-description {
            line-height: 1.8;
            margin-bottom: 30px;
            font-size: 16px;
            max-width: 520px;
        }

        .shop-button {
            display: inline-block;
            width: fit-content;
            background: #f4e6d7;
            color: #321522;
            padding: 15px 30px;
            text-decoration: none;
            font-weight: bold;
            letter-spacing: 1px;
            border-radius: 2px;
            transition: 0.3s;
        }

        .shop-button:hover {
            background: #b88965;
            color: white;
        }

        /* CAROUSEL ARROWS */

        .carousel-arrow {
            position: absolute;
            z-index: 5;
            top: 50%;
            transform: translateY(-50%);
            width: 46px;
            height: 46px;
            border: none;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.88);
            color: #4b1f32;
            font-size: 26px;
            cursor: pointer;
        }

        .carousel-arrow:hover {
            background: #b88965;
            color: white;
        }

        .carousel-arrow.prev {
            left: 25px;
        }

        .carousel-arrow.next {
            right: 25px;
        }

        /* CAROUSEL DOTS */

        .carousel-dots {
            position: absolute;
            z-index: 5;
            bottom: 25px;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            gap: 12px;
        }

        .carousel-dot {
            width: 12px;
            height: 12px;
            border: 2px solid white;
            border-radius: 50%;
            background: transparent;
            cursor: pointer;
        }

        .carousel-dot.active {
            background: #e5b98f;
            border-color: #e5b98f;
        }

        section {
            padding: 65px 7%;
        }

        .section-heading {
            text-align: center;
            margin-bottom: 35px;
        }

        .section-heading h2 {
            font-family: Georgia, serif;
            font-size: 32px;
            margin-bottom: 12px;
        }

        .section-heading p {
            color: #777;
        }

        .category-grid,
        .product-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 25px;
        }

        .category-card {
            text-align: center;
        }

        .category-card img {
            width: 100%;
            height: 340px;
            object-fit: cover;
            border-radius: 4px;
        }

        .category-card h3 {
            margin: 18px 0 12px;
        }

        .category-card a {
            display: inline-block;
            color: #8b4b5d;
            text-decoration: none;
            font-weight: bold;
        }

        .product-grid {
            grid-template-columns: repeat(4, 1fr);
        }

        .product-card {
            background: white;
            text-align: center;
            padding-bottom: 20px;
        }

        .product-card img {
            width: 100%;
            height: 300px;
            object-fit: cover;
            border-radius: 4px;
        }

        .product-card h3 {
            font-size: 16px;
            margin: 15px 5px 8px;
        }

        .product-card p {
            color: #8b4b5d;
            font-weight: bold;
            margin-bottom: 15px;
        }

        .product-card a {
            display: inline-block;
            background: #222;
            color: white;
            padding: 11px 18px;
            text-decoration: none;
            font-size: 13px;
        }

        .product-card a:hover {
            background: #8b4b5d;
        }

        .about {
            background: #f6f0eb;
            text-align: center;
        }

        .about p {
            max-width: 750px;
            margin: 15px auto;
            line-height: 1.9;
            color: #555;
        }

        .contact {
            text-align: center;
        }

        .contact p {
            margin: 12px;
            color: #555;
        }

        footer {
            background: #1d1d1d;
            color: white;
            text-align: center;
            padding: 28px 15px;
            line-height: 1.8;
        }

        /* TABLETS */

        @media (max-width: 900px) {
            header {
                justify-content: center;
            }

            .product-grid {
                grid-template-columns: repeat(2, 1fr);
            }

            .category-grid {
                grid-template-columns: repeat(2, 1fr);
            }
        }

        /* MOBILE PHONES */

        @media (max-width: 600px) {
            nav {
                justify-content: center;
                gap: 15px;
            }

            .account-links {
                justify-content: center;
            }

            .welcome-message {
                text-align: center;
            }

            .hero {
                height: 500px;
            }

            .hero-content {
                padding: 45px 13%;
            }

            .hero h1 {
                font-size: 38px;
            }

            .hero-description {
                font-size: 14px;
            }

            .carousel-arrow {
                width: 34px;
                height: 34px;
                font-size: 20px;
            }

            .carousel-arrow.prev {
                left: 8px;
            }

            .carousel-arrow.next {
                right: 8px;
            }

            .category-grid,
            .product-grid {
                grid-template-columns: 1fr;
            }

            .category-card img {
                height: 300px;
            }
        }
    </style>
</head>

<body>

    <!-- CUSTOMER LOGIN MESSAGE -->

    <?php if ($isLoggedIn): ?>
        <div class="welcome-message">
            Welcome back,
            <?php echo htmlspecialchars($customerName); ?>!
            <a href="logout.php">Sign Out</a>
        </div>
    <?php else: ?>
        <div class="welcome-message">
            Welcome to Nelly Wear.
            <a href="login.html">Sign In</a> |
            <a href="signup.html">Create Account</a>
        </div>
    <?php endif; ?>

    <!-- HEADER -->

    <header>

        <a href="index.php" class="logo">NELLY WEAR</a>

        <nav>
            <a href="index.php">Home</a>
            <a href="shop.html">Shop</a>
            <a href="categories.html">Categories</a>
            <a href="about.html">About Us</a>
            <a href="contact.html">Contact</a>
        </nav>

        <div class="account-links">

            <?php if (!$isLoggedIn): ?>
                <a href="login.html">Sign In</a>
                <a href="signup.html" class="signup">Create Account</a>
            <?php endif; ?>

            <a href="cart.html">Cart (0)</a>

        </div>

    </header>

    <!-- AFRICAN FASHION CAROUSEL -->

    <section class="hero" id="homeCarousel">

        <!-- SLIDE 1: AFRICAN WOMEN'S FASHION -->

        <div class="hero-slide active">

            <img
                src="https://image.okayafrica.com/?imageId=275229&width=1200"
                alt="African-inspired women's fashion">

            <div class="hero-content">

                <p class="hero-eyebrow">WELCOME TO NELLY WEAR</p>

                <h1>Celebrate Your Style. Embrace Your Roots.</h1>

                <p class="hero-description">
                    Discover a beautiful blend of African-inspired fashion
                    and modern elegance. Wear your confidence with Nelly Wear.
                </p>

                <a href="shop.html?category=women" class="shop-button">
                    SHOP WOMEN'S WEAR
                </a>

            </div>

        </div>

        <!-- SLIDE 2: AFRICAN MEN'S FASHION -->

        <div class="hero-slide">

            <img
                src="https://disruptmagazine.com/wp-content/uploads/2022/06/Sauti-Sol.jpg"
                alt="African men's fashion">

            <div class="hero-content">

                <p class="hero-eyebrow">STYLE WITH CHARACTER</p>

                <h1>Modern Looks. African Identity.</h1>

                <p class="hero-description">
                    From smart everyday outfits to bold African-inspired
                    menswear, find pieces that express who you are.
                </p>

                <a href="shop.html?category=men" class="shop-button">
                    EXPLORE MEN'S WEAR
                </a>

            </div>

        </div>

        <!-- SLIDE 3: AFRICAN PRINT FASHION -->

        <div class="hero-slide">

            <img
                src="https://s.alicdn.com/@sc04/kf/H8e98a545ed7d41218303c8c445ad27f5N/ZHAORUN-Gold-Ghana-Kente-100-Cotton-Wax-Fabric-Woven-Herringbone-African-Wax-Print-Batic-for-Girls-and-Boys-Dress.png"
                alt="Colourful African wax print outfits">

            <div class="hero-content">

                <p class="hero-eyebrow">COLOUR. CULTURE. CONFIDENCE.</p>

                <h1>Tradition Meets Modern Fashion.</h1>

                <p class="hero-description">
                    Bring colour into your wardrobe with striking prints,
                    beautiful details and timeless African-inspired style.
                </p>

                <a href="shop.html" class="shop-button">
                    DISCOVER THE COLLECTION
                </a>

            </div>

        </div>

        <!-- SLIDE 4: AFRICAN ACCESSORIES -->

        <div class="hero-slide">

            <img
                src="https://ngaska.com/cdn/shop/products/5_8e59cf85-99b0-4592-94a1-1843d2496ab1_1024x1024%402x.png?v=1626933938"
                alt="African-inspired beaded accessories">

            <div class="hero-content">

                <p class="hero-eyebrow">THE FINISHING TOUCH</p>

                <h1>Accessories That Tell A Story.</h1>

                <p class="hero-description">
                    Complete your look with beautiful African-inspired
                    accessories and statement pieces.
                </p>

                <a href="shop.html?category=accessories" class="shop-button">
                    SHOP ACCESSORIES
                </a>

            </div>

        </div>

        <!-- LEFT ARROW -->

        <button class="carousel-arrow prev"
                id="previousSlide"
                aria-label="Previous slide">
            &#10094;
        </button>

        <!-- RIGHT ARROW -->

        <button class="carousel-arrow next"
                id="nextSlide"
                aria-label="Next slide">
            &#10095;
        </button>

        <!-- FOUR SLIDE DOTS -->

        <div class="carousel-dots">

            <button class="carousel-dot active"
                    aria-label="Go to slide 1"></button>

            <button class="carousel-dot"
                    aria-label="Go to slide 2"></button>

            <button class="carousel-dot"
                    aria-label="Go to slide 3"></button>

            <button class="carousel-dot"
                    aria-label="Go to slide 4"></button>

        </div>

    </section>

    <!-- CATEGORIES SECTION -->

    <section>

        <div class="section-heading">
            <h2>Shop By Category</h2>
            <p>Find your perfect style.</p>
        </div>

        <div class="category-grid">

            <div class="category-card">

                <img
                    src="https://image.okayafrica.com/?imageId=275229&width=900"
                    alt="African women's fashion">

                <h3>Women's Wear</h3>

                <a href="shop.html?category=women">Explore</a>

            </div>

            <div class="category-card">

                <img
                    src="https://disruptmagazine.com/wp-content/uploads/2022/06/Sauti-Sol.jpg"
                    alt="African men's fashion">

                <h3>Men's Wear</h3>

                <a href="shop.html?category=men">Explore</a>

            </div>

            <div class="category-card">

                <img
                    src="https://ngaska.com/cdn/shop/products/5_8e59cf85-99b0-4592-94a1-1843d2496ab1_1024x1024%402x.png?v=1626933938"
                    alt="African beaded accessories">

                <h3>Accessories</h3>

                <a href="shop.html?category=accessories">Explore</a>

            </div>

        </div>

    </section>

    <!-- FEATURED PRODUCTS -->

    <section>

        <div class="section-heading">
            <h2>Our Collection</h2>
            <p>Explore some of our latest fashion pieces.</p>
        </div>

        <div class="product-grid">

            <div class="product-card">

                <img
                    src="https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=600"
                    alt="Elegant women's dress">

                <h3>Elegant Women's Dress</h3>

                <p>KSh 2,500</p>

                <a href="dress.html">View Details</a>

            </div>

            <div class="product-card">

                <img
                    src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600"
                    alt="Classic casual T-shirt">

                <h3>Classic Casual T-Shirt</h3>

                <p>KSh 1,200</p>

                <a href="tshirt.html">View Details</a>

            </div>

            <div class="product-card">

                <img
                    src="https://images.unsplash.com/photo-1542272604-787c3835535d?w=600"
                    alt="Classic blue jeans">

                <h3>Classic Blue Jeans</h3>

                <p>KSh 2,000</p>

                <a href="jeans.html">View Details</a>

            </div>

            <div class="product-card">

                <img
                    src="https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600"
                    alt="Stylish jacket">

                <h3>Stylish Jacket</h3>

                <p>KSh 3,500</p>

                <a href="jacket.html">View Details</a>

            </div>

        </div>

    </section>

    <!-- ABOUT SECTION -->

    <section class="about">

        <div class="section-heading">
            <h2>About Nelly Wear</h2>
        </div>

        <p>
            Nelly Wear is a clothing shopping platform based in Nakuru, Kenya.
            Our goal is to make shopping for fashionable and affordable
            clothing easier and more convenient for our customers.
        </p>

        <p>
            We believe that everyone deserves to look stylish and confident.
            Inspired by the beauty of African fashion and modern trends,
            Nelly Wear brings style closer to you.
        </p>

        <a href="about.html"
           class="shop-button"
           style="background:#222; color:white;">
            LEARN MORE
        </a>

    </section>

    <!-- CONTACT SECTION -->

    <section class="contact">

        <div class="section-heading">
            <h2>Get In Touch</h2>
            <p>We would love to hear from you.</p>
        </div>

        <p><strong>Location:</strong> Nakuru, Kenya</p>

        <p><strong>Email:</strong> info@nellywear.com</p>

        <a href="contact.html"
           class="shop-button"
           style="background:#222; color:white;">
            CONTACT US
        </a>

    </section>

    <!-- FOOTER -->

    <footer>

        <h3>NELLY WEAR</h3>

        <p>Fashion Made Simple. African Inspired.</p>

        <p>© 2026 Nelly Wear. All Rights Reserved.</p>

    </footer>

    <!-- CAROUSEL JAVASCRIPT -->

    <script>

        const slides = document.querySelectorAll(".hero-slide");
        const dots = document.querySelectorAll(".carousel-dot");

        const nextButton = document.getElementById("nextSlide");
        const previousButton = document.getElementById("previousSlide");
        const carousel = document.getElementById("homeCarousel");

        let currentSlide = 0;
        let slideTimer;

        function showSlide(index) {

            slides[currentSlide].classList.remove("active");
            dots[currentSlide].classList.remove("active");

            currentSlide = (index + slides.length) % slides.length;

            slides[currentSlide].classList.add("active");
            dots[currentSlide].classList.add("active");

        }

        function nextSlide() {
            showSlide(currentSlide + 1);
        }

        function previousSlide() {
            showSlide(currentSlide - 1);
        }

        function startAutoSlide() {

            clearInterval(slideTimer);

            slideTimer = setInterval(function () {
                nextSlide();
            }, 5000);

        }

        nextButton.addEventListener("click", function () {
            nextSlide();
            startAutoSlide();
        });

        previousButton.addEventListener("click", function () {
            previousSlide();
            startAutoSlide();
        });

        dots.forEach(function (dot, index) {

            dot.addEventListener("click", function () {
                showSlide(index);
                startAutoSlide();
            });

        });

        carousel.addEventListener("mouseenter", function () {
            clearInterval(slideTimer);
        });

        carousel.addEventListener("mouseleave", function () {
            startAutoSlide();
        });

        startAutoSlide();

    </script>

</body>
</html>
