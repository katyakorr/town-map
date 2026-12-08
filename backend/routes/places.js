const express = require('express');
const router = express.Router();
const pool = require('../db');
const { placeData, queryValue, siteId } = require('../site-data');

const placeTables = 'FROM place p LEFT JOIN place_type pt ON pt.id = p.place_type_id';

router.get('/', async (req, res) => {
  try {
    const type = queryValue(req.query.type ?? req.query.category);
    const filter = type === 'museum' ? 'музей' : type;
    const result = await pool.query(`SELECT p.*, pt.name AS type_name ${placeTables}
      WHERE $1 = '' OR lower(pt.name) = $1 OR p.place_type_id::text = $1
      ORDER BY p.id`, [filter]);
    res.json(result.rows.map(placeData));
  } catch (error) {
    console.error('Ошибка получения достопримечательностей:', error);
    res.status(500).json({ error: 'Не удалось получить достопримечательности' });
  }
});

router.get('/:id', async (req, res) => {
  const id = siteId(req.params.id);
  const notFound = { error: 'Достопримечательность не найдена' };
  if (id === null) return res.status(404).json(notFound);
  try {
    const result = await pool.query(`
      SELECT p.*, pt.name AS type_name, COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name) ORDER BY r.id)
        FROM route r
        WHERE EXISTS (
          SELECT 1 FROM route_point rp WHERE rp.route_id = r.id AND rp.place_id = p.id
        )
      ), '[]'::jsonb) AS routes
      ${placeTables}
      WHERE p.id = $1
    `, [id]);
    if (!result.rows.length) {
      return res.status(404).json(notFound);
    }
    res.json(placeData(result.rows[0]));
  } catch (error) {
    console.error('Ошибка получения достопримечательности:', error);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

module.exports = router;
