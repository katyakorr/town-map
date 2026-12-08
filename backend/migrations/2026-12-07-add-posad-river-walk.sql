BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.route, public.route_point IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.route WHERE id = 7 AND name <> 'Из Посада к водовозу') THEN
        RAISE EXCEPTION 'Route ID 7 already belongs to another route';
    END IF;

    IF (SELECT count(*) FROM public.place WHERE (id, name) IN (
        (9, 'Музей «Дом самовара»'),
        (1, 'Музей «Коломенская пастила»'),
        (7, 'Музей любимой игрушки'),
        (8, 'Шкала уровней паводковых вод')
    )) <> 4 THEN
        RAISE EXCEPTION 'The Posad river walk stops do not match the place catalog';
    END IF;
END $$;

INSERT INTO public.route (id, name, description, season, length_km, route_category_id, image_url)
VALUES (7, 'Из Посада к водовозу',
    'От Дома самовара по Арбатской улице мимо музеев пастилы и игрушки к отметкам весенних паводков у Москвы-реки.',
    'Всесезонный', 0.58, 1, '/media/photos/mesto8_2.jpg')
ON CONFLICT (id) DO NOTHING;

SELECT setval('public.route_id_seq', 7)
FROM public.route_id_seq
WHERE last_value < 7 OR (last_value = 7 AND NOT is_called);

INSERT INTO public.route_point (route_id, place_id, order_number, stay_minutes)
SELECT 7, stop.place_id, stop.position, stop.minutes
FROM (VALUES (9, 1, 6), (1, 2, 8), (7, 3, 7), (8, 4, 10)) AS stop(place_id, position, minutes)
WHERE NOT EXISTS (
    SELECT 1 FROM public.route_point WHERE route_id = 7 AND order_number = stop.position
);

COMMIT;
