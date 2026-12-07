-- Nelly Wear Migration 002: Seed Categories and Products

INSERT IGNORE INTO categories (slug, name, description, image_url) VALUES
  ('women', 'Women''s Wear', 'Explore beautiful dresses, tops, skirts and modern outfits designed to make every woman feel confident.', 'https://africart.s3.us-east-1.amazonaws.com/products/01KKGJQ7QN7NV3XH9W88M36PWB.jpg'),
  ('men', 'Men''s Wear', 'Discover stylish shirts, trousers, jackets and contemporary African-inspired outfits for men.', 'https://flexiafrica.com/cdn/shop/collections/mens-streetwear-912993.png?v=1763957565&width=3840'),
  ('accessories', 'Accessories', 'Complete your look with beautiful handbags, jewellery, beaded accessories and fashionable finishing touches.', 'https://www.luangisa.com/cdn/shop/products/Karungi-Leather-Bag-Model-02-Full-View_700x700.jpg?v=1696793225');

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'elegant-womens-dress', 'dress.html', id, 'Elegant Women''s Dress', 'Add elegance to your wardrobe with this beautiful women''s dress. Suitable for casual outings, special occasions and stylish everyday looks.', 2500, 15, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=600', 1 FROM categories WHERE slug = 'women';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'ladies-fashion-outfit', NULL, id, 'Ladies Fashion Outfit', 'A beautiful modern outfit for a confident look.', 2800, 12, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=600', 0 FROM categories WHERE slug = 'women';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'classic-casual-tshirt', 'tshirt.html', id, 'Classic Casual T-Shirt', 'A comfortable and stylish casual T-shirt suitable for everyday wear. Simple, fashionable and easy to match.', 1200, 25, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600', 1 FROM categories WHERE slug = 'men';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'classic-blue-jeans', 'jeans.html', id, 'Classic Blue Jeans', 'Stylish classic blue jeans designed for comfort and everyday fashion. Perfect for casual outfits.', 2000, 20, '["28","30","32","34","36"]', 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600', 1 FROM categories WHERE slug = 'men';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'stylish-jacket', 'jacket.html', id, 'Stylish Jacket', 'Complete your look with this stylish jacket. A versatile wardrobe piece for casual outings and everyday fashion.', 3500, 10, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600', 1 FROM categories WHERE slug = 'men';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'african-style-necklace', NULL, id, 'African Style Necklace', 'A beautiful statement necklace to complete your outfit.', 850, 30, '["One Size"]', 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=600', 0 FROM categories WHERE slug = 'accessories';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'elegant-fashion-handbag', NULL, id, 'Elegant Fashion Handbag', 'A stylish handbag for everyday use and special occasions.', 2200, 14, '["One Size"]', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600', 0 FROM categories WHERE slug = 'accessories';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'fashion-earrings', NULL, id, 'Fashion Earrings', 'Beautiful earrings to add a special touch to your look.', 650, 35, '["One Size"]', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=600', 0 FROM categories WHERE slug = 'accessories';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'beaded-fashion-bracelet', NULL, id, 'Beaded Fashion Bracelet', 'A colourful bracelet inspired by African jewellery styles.', 500, 40, '["One Size"]', 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=600', 0 FROM categories WHERE slug = 'accessories';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'classic-wristwatch', NULL, id, 'Classic Wristwatch', 'A timeless accessory for a polished appearance.', 1500, 18, '["One Size"]', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600', 0 FROM categories WHERE slug = 'accessories';

INSERT IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
SELECT 'stylish-sunglasses', NULL, id, 'Stylish Sunglasses', 'Fashionable sunglasses to complete your everyday style.', 1000, 22, '["One Size"]', 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600', 0 FROM categories WHERE slug = 'accessories';
