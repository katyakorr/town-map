BEGIN;

SET LOCAL lock_timeout = '5s';

-- Distances measured along frontend/data/walks.json, rounded to 10 m.
UPDATE public.route AS route
SET length_km = measured.km
FROM (VALUES
    (1, 'Музейный день', 1.09),
    (2, 'Кремль и Посад', 1.52),
    (3, 'Вкус Коломны', 0.70),
    (4, 'Литературная Коломна', 0.52),
    (5, 'Тайны и ремёсла', 1.47)
) AS measured(id, name, km)
WHERE route.id = measured.id AND route.name = measured.name
    AND route.length_km IS DISTINCT FROM measured.km;

-- The original dump's sequence is behind the IDs already in place_type.
LOCK TABLE public.place_type IN SHARE ROW EXCLUSIVE MODE;

SELECT setval('public.place_type_id_seq', types.max_id)
FROM (SELECT max(id) AS max_id FROM public.place_type) AS types
CROSS JOIN public.place_type_id_seq AS sequence
WHERE types.max_id > sequence.last_value
    OR (types.max_id = sequence.last_value AND NOT sequence.is_called);

INSERT INTO public.place_type (name)
SELECT requested.name
FROM (VALUES ('Бистро'), ('Кофейня')) AS requested(name)
WHERE NOT EXISTS (SELECT 1 FROM public.place_type WHERE name = requested.name);

UPDATE public.place AS place
SET place_type_id = place_type.id
FROM (VALUES
    (15, 'Бистро «Рульки вверх»', 'Бистро'),
    (16, 'Кофейня при музее «Калачная»', 'Кофейня'),
    (17, 'Кофейня в Посаде', 'Кофейня')
) AS assigned(id, name, type_name)
JOIN (
    SELECT name, min(id) AS id FROM public.place_type
    WHERE name IN ('Бистро', 'Кофейня') GROUP BY name
) AS place_type ON place_type.name = assigned.type_name
WHERE place.id = assigned.id AND place.name = assigned.name
    AND place.place_type_id IS DISTINCT FROM place_type.id;

COMMIT;
