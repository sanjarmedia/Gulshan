require('dotenv').config();
const path = require('path');
const express = require('express');
const pool = require('./db');
const { hashPassword, verifyPassword, signToken, authenticate, authorize } = require('./auth');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get(['/app', '/app/login'], (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'app.html')));

const C = 10; // Bayes ishonch parametri
const okLogo = (l) => typeof l === 'string' && l.startsWith('data:image/') && l.length < 300000 ? l : null;

// ---------- AUTH ----------
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password || password.length < 6) {
      return res.status(422).json({ error: 'Ism, email va kamida 6 belgili parol kiriting' });
    }
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3)
       RETURNING id, name, email, role`,
      [name.trim(), email.toLowerCase().trim(), hashPassword(password)]
    );
    const user = rows[0];
    res.status(201).json({ token: signToken({ id: user.id, name: user.name, role: user.role }), user });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });
    next(e);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [(email || '').toLowerCase().trim()]);
    if (!rows[0] || !verifyPassword(password || '', rows[0].password_hash)) {
      return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
    }
    const u = rows[0];
    res.json({ token: signToken({ id: u.id, name: u.name, role: u.role }), user: { id: u.id, name: u.name, email: u.email, role: u.role } });
  } catch (e) { next(e); }
});

// ---------- LUG'ATLAR ----------
app.get('/api/criteria', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM criteria ORDER BY weight DESC')).rows); }
  catch (e) { next(e); }
});
app.get('/api/categories', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM categories ORDER BY id')).rows); }
  catch (e) { next(e); }
});

// ---------- RESTORANLAR ----------
// Reyting: Bayes o'rtachasi BR = (C*M + n*avg) / (C + n)
const RATING_SQL = `
WITH stats AS (
  SELECT restaurant_id, COUNT(*)::int AS n, AVG(weighted_score) AS avg_w
  FROM reviews WHERE status = 'approved' GROUP BY restaurant_id
),
global AS (SELECT COALESCE(AVG(weighted_score), 7) AS m FROM reviews WHERE status='approved')
SELECT r.id, r.name, r.city, r.address, r.description, r.avg_price, r.logo,
       c.name AS category, r.category_id,
       COALESCE(s.n, 0) AS review_count,
       ROUND(COALESCE(s.avg_w, 0), 2) AS raw_avg,
       ROUND((${'$C'}::numeric * g.m + COALESCE(s.n,0) * COALESCE(s.avg_w, 0)) / (${'$C'}::numeric + COALESCE(s.n,0)), 2) AS rating
FROM restaurants r
LEFT JOIN categories c ON c.id = r.category_id
LEFT JOIN stats s ON s.restaurant_id = r.id
CROSS JOIN global g
`.replaceAll('$C', String(C));

app.get('/api/restaurants', async (req, res, next) => {
  try {
    const { q, category, sort } = req.query;
    const params = [];
    let where = [];
    if (q) { params.push(`%${q}%`); where.push(`(r.name ILIKE $${params.length} OR r.address ILIKE $${params.length})`); }
    if (category) { params.push(category); where.push(`r.category_id = $${params.length}`); }
    const order = sort === 'reviews' ? 'review_count DESC' : sort === 'new' ? 'r.id DESC' : 'rating DESC';
    const sql = RATING_SQL + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ` ORDER BY ${order}`;
    res.json((await pool.query(sql, params)).rows);
  } catch (e) { next(e); }
});

app.get('/api/restaurants/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(RATING_SQL + ' WHERE r.id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Korxona topilmadi' });

    const breakdown = await pool.query(
      `SELECT cr.code, cr.name, cr.weight, ROUND(AVG(rr.score), 1) AS avg_score
       FROM review_ratings rr
       JOIN reviews rv ON rv.id = rr.review_id AND rv.status='approved' AND rv.restaurant_id = $1
       JOIN criteria cr ON cr.id = rr.criterion_id
       GROUP BY cr.id ORDER BY cr.weight DESC`,
      [req.params.id]
    );
    const branches = await pool.query(
      'SELECT id, name, address, phone FROM branches WHERE restaurant_id=$1 ORDER BY id', [req.params.id]);
    const reviews = await pool.query(
      `SELECT rv.id, rv.text, rv.weighted_score, rv.owner_reply, rv.verified, rv.created_at, u.name AS author,
              b.name AS branch,
              json_agg(json_build_object('code', cr.code, 'score', rr.score) ORDER BY cr.weight DESC) AS scores
       FROM reviews rv
       JOIN users u ON u.id = rv.user_id
       LEFT JOIN branches b ON b.id = rv.branch_id
       JOIN review_ratings rr ON rr.review_id = rv.id
       JOIN criteria cr ON cr.id = rr.criterion_id
       WHERE rv.restaurant_id = $1 AND rv.status = 'approved'
       GROUP BY rv.id, u.name, b.name ORDER BY rv.created_at DESC`,
      [req.params.id]
    );
    res.json({ ...rows[0], branches: branches.rows, breakdown: breakdown.rows, reviews: reviews.rows });
  } catch (e) { next(e); }
});

app.post('/api/restaurants', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { name, category_id, address, description, avg_price, logo } = req.body || {};
    if (!name) return res.status(422).json({ error: 'Korxona nomi majburiy' });
    const { rows } = await pool.query(
      `INSERT INTO restaurants (name, category_id, owner_id, address, description, avg_price, logo)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [name, category_id || null, req.user.id, address || null, description || null, avg_price || null, okLogo(logo)]
    );
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

// ---------- SHARHLAR ----------
app.post('/api/reviews', authenticate, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { restaurant_id, text, scores, receipt_qr, branch_id } = req.body || {};
    if (!restaurant_id || !text || text.trim().length < 10) {
      return res.status(422).json({ error: 'Sharh matni kamida 10 belgidan iborat bo‘lsin' });
    }
    const { rows: crit } = await client.query('SELECT id, code, weight FROM criteria ORDER BY id');
    for (const c of crit) {
      const s = scores?.[c.code];
      if (!Number.isInteger(s) || s < 1 || s > 10) {
        return res.status(422).json({ error: `"${c.code}" mezoni uchun 1–10 oralig‘ida ball kiriting` });
      }
    }
    const weighted = crit.reduce((sum, c) => sum + Number(c.weight) * scores[c.code], 0);

    // Chek QR tekshiruvi: O'zbekiston fiskal cheklari soliq.uz havolasini beradi
    const qr = typeof receipt_qr === 'string' ? receipt_qr.trim().slice(0, 500) : null;
    const verified = !!qr && /^https?:\/\//i.test(qr);

    await client.query('BEGIN');
    let bId = null;
    if (branch_id) {
      const b = await client.query('SELECT id FROM branches WHERE id=$1 AND restaurant_id=$2', [branch_id, restaurant_id]);
      bId = b.rows[0] ? b.rows[0].id : null;
    }
    const { rows: rev } = await client.query(
      `INSERT INTO reviews (restaurant_id, branch_id, user_id, text, weighted_score, receipt_qr, verified)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, weighted_score, verified`,
      [restaurant_id, bId, req.user.id, text.trim(), weighted.toFixed(2), verified ? qr : null, verified]
    );
    for (const c of crit) {
      await client.query(
        'INSERT INTO review_ratings (review_id, criterion_id, score) VALUES ($1,$2,$3)',
        [rev[0].id, c.id, scores[c.code]]
      );
    }
    await client.query('COMMIT');
    res.status(201).json(rev[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23505') return res.status(409).json({ error: 'Siz bu korxonaga allaqachon baho qo‘ygansiz' });
    if (e.code === '23503') return res.status(404).json({ error: 'Korxona topilmadi' });
    next(e);
  } finally { client.release(); }
});

app.post('/api/reviews/:id/reply', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { reply } = req.body || {};
    if (!reply) return res.status(422).json({ error: 'Javob matni bo‘sh' });
    const { rows } = await pool.query(
      `UPDATE reviews rv SET owner_reply = $1
       FROM restaurants r
       WHERE rv.id = $2 AND r.id = rv.restaurant_id
         AND (r.owner_id = $3 OR $4 = 'admin')
       RETURNING rv.id`,
      [reply.trim(), req.params.id, req.user.id, req.user.role]
    );
    if (!rows[0]) return res.status(403).json({ error: 'Bu sharhga javob berish huquqi yo‘q' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- PROFIL ----------
app.patch('/api/profile', authenticate, async (req, res, next) => {
  try {
    const { name, current_password, new_password } = req.body || {};
    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    const me = rows[0];
    if (new_password) {
      if (!current_password || !verifyPassword(current_password, me.password_hash)) {
        return res.status(422).json({ error: 'Joriy parol noto‘g‘ri' });
      }
      if (new_password.length < 6) return res.status(422).json({ error: 'Yangi parol kamida 6 belgi' });
    }
    const newName = (name || me.name).trim();
    await pool.query(
      'UPDATE users SET name=$1, password_hash=$2 WHERE id=$3',
      [newName, new_password ? hashPassword(new_password) : me.password_hash, me.id]
    );
    const user = { id: me.id, name: newName, email: me.email, role: me.role };
    res.json({ token: signToken({ id: me.id, name: newName, role: me.role }), user });
  } catch (e) { next(e); }
});

// ---------- FILIALLAR ----------
app.get('/api/restaurants/:id/branches', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, address, phone FROM branches WHERE restaurant_id=$1 ORDER BY id', [req.params.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

app.post('/api/branches', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { restaurant_id, name, address, phone } = req.body || {};
    if (!restaurant_id || !name) return res.status(422).json({ error: 'Korxona va filial nomi majburiy' });
    const own = await pool.query(
      `SELECT 1 FROM restaurants WHERE id=$1 AND (owner_id=$2 OR $3='admin')`,
      [restaurant_id, req.user.id, req.user.role]);
    if (!own.rows[0]) return res.status(403).json({ error: 'Bu korxonaga filial qo‘shish huquqi yo‘q' });
    const { rows } = await pool.query(
      `INSERT INTO branches (restaurant_id, name, address, phone) VALUES ($1,$2,$3,$4) RETURNING *`,
      [restaurant_id, name.trim(), address || null, phone || null]);
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

app.put('/api/branches/:id', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { name, address, phone } = req.body || {};
    if (!name) return res.status(422).json({ error: 'Filial nomi majburiy' });
    const { rows } = await pool.query(`
      UPDATE branches b SET name=$1, address=$2, phone=$3
      FROM restaurants r WHERE b.id=$4 AND r.id=b.restaurant_id AND (r.owner_id=$5 OR $6='admin')
      RETURNING b.*`,
      [name.trim(), address || null, phone || null, req.params.id, req.user.id, req.user.role]);
    if (!rows[0]) return res.status(403).json({ error: 'Huquq yo‘q yoki filial topilmadi' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

app.delete('/api/branches/:id', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      DELETE FROM branches b USING restaurants r
      WHERE b.id=$1 AND r.id=b.restaurant_id AND (r.owner_id=$2 OR $3='admin')
      RETURNING b.id`,
      [req.params.id, req.user.id, req.user.role]);
    if (!rows[0]) return res.status(403).json({ error: 'Huquq yo‘q yoki filial topilmadi' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- DIAGRAMMA MA'LUMOTLARI ----------
async function chartData(role, userId) {
  const own = role === 'admin' ? '' : 'AND r.owner_id = $1';
  const params = role === 'admin' ? [] : [userId];
  const daily = await pool.query(`
    SELECT to_char(d, 'DD.MM') AS day, COALESCE(c.n, 0)::int AS n
    FROM generate_series(current_date - interval '13 days', current_date, '1 day') d
    LEFT JOIN (
      SELECT date_trunc('day', rv.created_at) dd, COUNT(*) n
      FROM reviews rv JOIN restaurants r ON r.id = rv.restaurant_id
      WHERE rv.status='approved' ${own} GROUP BY dd
    ) c ON c.dd = d ORDER BY d`, params);
  const dist = await pool.query(`
    SELECT width_bucket(rv.weighted_score, 1, 10.0001, 9) AS bucket, COUNT(*)::int AS n
    FROM reviews rv JOIN restaurants r ON r.id = rv.restaurant_id
    WHERE rv.status='approved' ${own} GROUP BY bucket ORDER BY bucket`, params);
  const verified = await pool.query(`
    SELECT rv.verified, COUNT(*)::int AS n
    FROM reviews rv JOIN restaurants r ON r.id = rv.restaurant_id
    WHERE rv.status='approved' ${own} GROUP BY rv.verified`, params);
  return { daily: daily.rows, dist: dist.rows, verified: verified.rows };
}
app.get('/api/admin/charts', authenticate, authorize('admin'), async (req, res, next) => {
  try { res.json(await chartData('admin')); } catch (e) { next(e); }
});
app.get('/api/owner/charts', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try { res.json(await chartData(req.user.role, req.user.id)); } catch (e) { next(e); }
});

// ---------- XODIMLAR ----------
app.get('/api/employees', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT e.*, r.name AS restaurant FROM employees e
      JOIN restaurants r ON r.id = e.restaurant_id
      WHERE $1 = 'admin' OR r.owner_id = $2
      ORDER BY r.name, e.id`, [req.user.role, req.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

app.post('/api/employees', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { restaurant_id, name, position, phone } = req.body || {};
    if (!restaurant_id || !name || !position) {
      return res.status(422).json({ error: 'Korxona, ism va lavozim majburiy' });
    }
    const own = await pool.query(
      `SELECT 1 FROM restaurants WHERE id=$1 AND (owner_id=$2 OR $3='admin')`,
      [restaurant_id, req.user.id, req.user.role]);
    if (!own.rows[0]) return res.status(403).json({ error: 'Bu korxonaga xodim qo‘shish huquqi yo‘q' });
    const { rows } = await pool.query(
      `INSERT INTO employees (restaurant_id, name, position, phone) VALUES ($1,$2,$3,$4) RETURNING *`,
      [restaurant_id, name.trim(), position.trim(), phone || null]);
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

app.put('/api/employees/:id', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { name, position, phone } = req.body || {};
    const { rows } = await pool.query(`
      UPDATE employees e SET name=$1, position=$2, phone=$3
      FROM restaurants r WHERE e.id=$4 AND r.id=e.restaurant_id AND (r.owner_id=$5 OR $6='admin')
      RETURNING e.*`,
      [name, position, phone || null, req.params.id, req.user.id, req.user.role]);
    if (!rows[0]) return res.status(403).json({ error: 'Huquq yo‘q yoki xodim topilmadi' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

app.delete('/api/employees/:id', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      DELETE FROM employees e USING restaurants r
      WHERE e.id=$1 AND r.id=e.restaurant_id AND (r.owner_id=$2 OR $3='admin')
      RETURNING e.id`,
      [req.params.id, req.user.id, req.user.role]);
    if (!rows[0]) return res.status(403).json({ error: 'Huquq yo‘q yoki xodim topilmadi' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- ADMIN ----------
app.get('/api/stats', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT (SELECT COUNT(*) FROM restaurants)::int AS restaurants,
             (SELECT COUNT(*) FROM users)::int AS users,
             (SELECT COUNT(*) FROM reviews)::int AS reviews,
             (SELECT ROUND(AVG(weighted_score),2) FROM reviews) AS avg_score`);
    res.json(rows[0]);
  } catch (e) { next(e); }
});

app.delete('/api/reviews/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    await pool.query(`UPDATE reviews SET status='rejected' WHERE id=$1`, [req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Admin: barcha sharhlar (moderatsiya)
app.get('/api/admin/reviews', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT rv.id, rv.text, rv.weighted_score, rv.status, rv.verified, rv.created_at,
             u.name AS author, r.name AS restaurant, r.id AS restaurant_id, b.name AS branch
      FROM reviews rv
      JOIN users u ON u.id = rv.user_id
      JOIN restaurants r ON r.id = rv.restaurant_id
      LEFT JOIN branches b ON b.id = rv.branch_id
      ORDER BY rv.created_at DESC LIMIT 200`);
    res.json(rows);
  } catch (e) { next(e); }
});

// Admin: sharh holatini o'zgartirish (approve/reject)
app.patch('/api/admin/reviews/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(422).json({ error: 'Holat noto‘g‘ri' });
    }
    await pool.query('UPDATE reviews SET status=$1 WHERE id=$2', [status, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Admin: foydalanuvchilar
app.get('/api/admin/users', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, u.created_at,
             (SELECT COUNT(*) FROM reviews WHERE user_id = u.id)::int AS review_count
      FROM users u ORDER BY u.id`);
    res.json(rows);
  } catch (e) { next(e); }
});

// Admin: rol o'zgartirish
app.patch('/api/admin/users/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['user', 'owner', 'admin'].includes(role)) return res.status(422).json({ error: 'Rol noto‘g‘ri' });
    if (+req.params.id === req.user.id) return res.status(422).json({ error: 'O‘z rolingizni o‘zgartira olmaysiz' });
    await pool.query('UPDATE users SET role=$1 WHERE id=$2', [role, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Admin: korxonani o'chirish
app.delete('/api/restaurants/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM restaurants WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Owner/Admin: korxona ma'lumotlarini tahrirlash
app.put('/api/restaurants/:id', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { name, category_id, address, description, avg_price, logo, remove_logo } = req.body || {};
    if (!name) return res.status(422).json({ error: 'Korxona nomi majburiy' });
    const { rows } = await pool.query(
      `UPDATE restaurants SET name=$1, category_id=$2, address=$3, description=$4, avg_price=$5,
         logo = CASE WHEN $9 THEN NULL WHEN $10::text IS NOT NULL THEN $10 ELSE logo END
       WHERE id=$6 AND (owner_id=$7 OR $8='admin') RETURNING *`,
      [name, category_id || null, address || null, description || null, avg_price || null,
       req.params.id, req.user.id, req.user.role, !!remove_logo, okLogo(logo)]
    );
    if (!rows[0]) return res.status(403).json({ error: 'Bu korxonani tahrirlash huquqi yo‘q' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

// Owner: mening korxonalarim (reyting bilan)
app.get('/api/owner/restaurants', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const sql = RATING_SQL + (req.user.role === 'admin' ? '' : ' WHERE r.owner_id = $1') + ' ORDER BY rating DESC';
    const { rows } = await pool.query(sql, req.user.role === 'admin' ? [] : [req.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

// Owner: korxonalarimga kelgan sharhlar (javobsizlari birinchi)
app.get('/api/owner/reviews', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT rv.id, rv.text, rv.weighted_score, rv.owner_reply, rv.verified, rv.created_at,
             u.name AS author, r.name AS restaurant, r.id AS restaurant_id, b.name AS branch
      FROM reviews rv
      JOIN users u ON u.id = rv.user_id
      JOIN restaurants r ON r.id = rv.restaurant_id
      LEFT JOIN branches b ON b.id = rv.branch_id
      WHERE rv.status = 'approved' AND ($1 = 'admin' OR r.owner_id = $2)
      ORDER BY (rv.owner_reply IS NULL) DESC, rv.created_at DESC LIMIT 100`,
      [req.user.role, req.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

// Owner: mezonlar kesimida o'rtacha (mening korxonalarim)
app.get('/api/owner/breakdown', authenticate, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT cr.name, cr.weight, ROUND(AVG(rr.score), 1) AS avg_score
      FROM review_ratings rr
      JOIN reviews rv ON rv.id = rr.review_id AND rv.status='approved'
      JOIN restaurants r ON r.id = rv.restaurant_id
      JOIN criteria cr ON cr.id = rr.criterion_id
      WHERE $1 = 'admin' OR r.owner_id = $2
      GROUP BY cr.id ORDER BY cr.weight DESC`,
      [req.user.role, req.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

// ---------- XATO ----------
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Server xatosi' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`FoodRate ishga tushdi → http://localhost:${PORT}`));
