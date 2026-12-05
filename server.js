require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/sales', async (req, res) => {
  try {
    const { customer_id, product_id, quantity } = req.body;
    const p = await pool.query('SELECT price FROM products WHERE id=$1', [product_id]);
    if (!p.rows.length) return res.status(404).json({ error: 'Product not found' });
    const total = p.rows[0].price * quantity;
    const r = await pool.query(
      'INSERT INTO sales (customer_id, product_id, quantity, total) VALUES ($1,$2,$3,$4) RETURNING *',
      [customer_id, product_id, quantity, total]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/sales', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT s.id, c.name AS customer, p.name AS product, s.quantity, s.total, s.sold_at
       FROM sales s JOIN customers c ON c.id=s.customer_id
       JOIN products p ON p.id=s.product_id
       ORDER BY s.sold_at DESC LIMIT 100`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/products/top', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.name, SUM(s.quantity) AS units, SUM(s.total) AS revenue
       FROM sales s JOIN products p ON p.id=s.product_id
       GROUP BY p.name ORDER BY units DESC LIMIT 5`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/revenue', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS orders
       FROM sales WHERE to_char(sold_at,'YYYY-MM')=$1`, [req.query.month]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/stats/summary', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS orders FROM sales`);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/stats/monthly', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT to_char(sold_at,'YYYY-MM') AS month, SUM(total) AS revenue
       FROM sales GROUP BY 1 ORDER BY 1`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/stats/category', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.category, SUM(s.total) AS revenue
       FROM sales s JOIN products p ON p.id=s.product_id
       GROUP BY p.category ORDER BY revenue DESC`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/stats/trend', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.category, EXTRACT(DOW FROM s.sold_at)::int AS dow, SUM(s.quantity) AS units
       FROM sales s JOIN products p ON p.id=s.product_id
       GROUP BY 1,2 ORDER BY 1,2`);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.listen(process.env.PORT || 3000, () => console.log('API running'));
