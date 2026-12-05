BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.route, public.route_point IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.route WHERE id = 6 AND name <> 'На морозе и в тепле') THEN
        RAISE EXCEPTION 'Route ID 6 already belongs to another route';
    END IF;
END $$;

INSERT INTO public.route (id, name, description, season, length_km, route_category_id, image_url)
VALUES (6, 'На морозе и в тепле',
    'Начните у Калачной, погрейтесь за чашкой чая и пройдите до Красногвардейской улицы.',
    'Зимний', 0.70, 2, '/media/photos/mesto16_1.jpg')
ON CONFLICT (id) DO NOTHING;

SELECT setval('public.route_id_seq', 6)
FROM public.route_id_seq
WHERE last_value < 6 OR (last_value = 6 AND NOT is_called);

INSERT INTO public.route_point (route_id, place_id, order_number, stay_minutes)
SELECT 6, stop.place_id, stop.position, stop.minutes
FROM (VALUES (4, 1, 5), (16, 2, 20), (15, 3, 5)) AS stop(place_id, position, minutes)
WHERE NOT EXISTS (
    SELECT 1 FROM public.route_point WHERE route_id = 6 AND order_number = stop.position
);

COMMIT;
