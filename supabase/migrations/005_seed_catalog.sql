-- Seed the existing ApnaTea menu. Products are matched by category and name
-- so applying this migration's statements again does not duplicate products.
WITH seed(category_slug, name, description, price, image_url, requires_age_verification, display_order) AS (
  VALUES
    ('tea-coffee', 'Gur Chai (Special)', 'Slow-simmered traditional ginger and green cardamom chai brewed fresh with Assam leaves.', 15, '/assets/aistudio/adrak-chai-480w_e462fe0c.webp', FALSE, 1),
    ('tea-coffee', 'Apna Special Chai', 'Signature extra-frothy Amrutfulya house chai with rich malai aroma and bold tea flavor.', 20, '/assets/aistudio/special-chai-480w_5fd17fe0.webp', FALSE, 2),
    ('tea-coffee', 'Zesty Lemon Tea', 'Refreshing hot black tea infused with freshly squeezed lemon juice and mild spices.', 15, '/assets/aistudio/lemon-tea-480w_f98cdba1.webp', FALSE, 3),
    ('tea-coffee', 'Pure Green Tea', 'Light botanical whole-leaf green tea brewed gently without milk for a crisp finish.', 20, '/assets/aistudio/green-tea-480w_5204d329.webp', FALSE, 4),
    ('tea-coffee', 'Chocolate Chai', 'Velvety cocoa-blended milk tea topped with dark chocolate shavings and warm cinnamon.', 20, '/assets/aistudio/chocolate-tea-480w_79d08d82.webp', FALSE, 5),
    ('tea-coffee', 'Rose Tea', 'Fragrant tea with a delicate rose aroma.', 20, '', FALSE, 6),
    ('tea-coffee', 'Adrak Tea', 'Freshly brewed tea with warming ginger.', 20, '/assets/aistudio/adrak-tea-480w_afd79ed9.webp', FALSE, 7),
    ('tea-coffee', 'Masala Tea', 'A warming cup of tea infused with aromatic spices.', 20, '/assets/aistudio/masala-tea-480w_0d39630b.webp', FALSE, 8),
    ('tea-coffee', 'Elaichi Tea', 'Classic tea infused with fragrant cardamom.', 20, '/assets/aistudio/elaichi-tea-480w_9ffbff81.webp', FALSE, 9),
    ('tea-coffee', 'Hot Coffee', 'Classic café hot coffee brewed fresh and creamy.', 20, '', FALSE, 10),
    ('soft-drinks', 'Amul Lassi', 'Chilled Amul Lassi.', 20, '', FALSE, 1),
    ('soft-drinks', 'Campa Cola', 'Chilled Campa Cola.', 30, '', FALSE, 2),
    ('soft-drinks', 'Campa Orange', 'Chilled Campa Orange drink.', 30, '', FALSE, 3),
    ('soft-drinks', 'Coca-Cola', 'Chilled Coca-Cola Classic.', 30, '', FALSE, 4),
    ('soft-drinks', 'Maaza', 'Chilled mango Maaza drink.', 10, '', FALSE, 5),
    ('soft-drinks', 'Tropicana Mixed Fruit', 'Chilled Tropicana Mixed Fruit Delight (500ml Bottle).', 30, '', FALSE, 6),
    ('soft-drinks', 'Pepsi', 'Chilled Pepsi (600 ml Bottle).', 30, '', FALSE, 7),
    ('soft-drinks', 'Sprite', 'Chilled lemon-lime Sprite.', 30, '', FALSE, 8),
    ('drinking-water', 'Small Water Bottle 500ml', 'Chilled 500 ml drinking water bottle.', 10, '/src/assets/images/cafe_bottled_water_1795810097773.jpg', FALSE, 1),
    ('drinking-water', 'Big Water Bottle 1L', 'Chilled 1 litre drinking water bottle.', 20, '/src/assets/images/cafe_bottled_water_1795810097773.jpg', FALSE, 2),
    ('energy-drinks', 'Campa Energy', 'Campa Gold Boost energy drink, served chilled.', 30, '/src/assets/images/cafe_energy_drink_1795810098941.jpg', FALSE, 1),
    ('energy-drinks', 'Monster Energy', 'Monster Energy 473ml can, served chilled.', 125, '', FALSE, 2),
    ('energy-drinks', 'Non Stop Classic', 'Non Stop Classic 250 ml energy drink, served chilled.', 60, '', FALSE, 3),
    ('energy-drinks', 'Red Bull Energy Drink', 'Red Bull Energy Drink 250ml can, served chilled.', 125, '', FALSE, 4),
    ('shakes', 'Badam Milk Shake', 'Creamy milk shake topped with almonds and saffron.', 50, '', FALSE, 1),
    ('shakes', 'Chocolate Milkshake', 'Rich chocolate milkshake with a chocolate drizzle.', 50, '/src/assets/images/cafe_chocolate_shake_1795810099119.jpg', FALSE, 2),
    ('shakes', 'Cold Coffee', 'Chilled coffee topped with a scoop of ice cream.', 40, '/src/assets/images/cafe_cold_coffee_1795810097039.jpg', FALSE, 3),
    ('shakes', 'Kalakatta Shake', 'Sweet and creamy Kalakatta shake.', 20, '', FALSE, 4),
    ('shakes', 'Lassi', 'Cool and creamy lassi.', 20, '', FALSE, 5),
    ('shakes', 'Limu Pani', 'Refreshing lemon drink served chilled.', 20, '/src/assets/images/cafe_lemon_soda_1795810097341.jpg', FALSE, 6),
    ('shakes', 'Oreo Shake', 'Creamy Oreo shake topped with whipped cream and cookies.', 50, '', FALSE, 7),
    ('smoking-products', 'Gold Flake Medium', 'Standard king-size filter blend (Single Stick). Available strictly for verified adults (18+).', 15, '', TRUE, 1),
    ('smoking-products', 'Gold Flake Small', 'Dual-capsule cooling mint filter option (Single Stick). Strictly adults 18+ only.', 10, '', TRUE, 2),
    ('smoking-products', 'Special', 'Warm spiced clove aromatic filter stick (Single Stick). Strictly adults 18+ only.', 10, '', TRUE, 3),
    ('smoking-products', 'Classic', 'Factory-sealed 10-count box with mandatory health warning. Strictly adults 18+.', 30, '', TRUE, 4),
    ('smoking-products', 'Navy Cut', 'Factory-sealed 10-count box with mandatory health warning. Strictly adults 18+.', 15, '', TRUE, 5),
    ('smoking-products', 'Marlboro', 'Factory-sealed 10-count box with mandatory health warning. Strictly adults 18+.', 30, '', TRUE, 6)
)
INSERT INTO public.products (
  category_id, name, description, price, image_url, variants,
  requires_age_verification, display_order
)
SELECT
  category.id,
  seed.name,
  seed.description,
  seed.price,
  seed.image_url,
  '[]'::JSONB,
  seed.requires_age_verification,
  seed.display_order
FROM seed
JOIN public.categories AS category ON category.slug = seed.category_slug
WHERE NOT EXISTS (
  SELECT 1
  FROM public.products AS existing
  WHERE existing.category_id = category.id AND existing.name = seed.name
);
