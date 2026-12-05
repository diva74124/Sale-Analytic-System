import pg from 'pg';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3 = new S3Client({});
const pool = new pg.Pool({
  host: process.env.DB_HOST, user: process.env.DB_USER,
  password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  ssl: { rejectUnauthorized: false }, max: 1,
});

export const handler = async () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const month = d.toISOString().slice(0, 7);

  const total = await pool.query(
    `SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS orders
     FROM sales WHERE to_char(sold_at,'YYYY-MM')=$1`, [month]);
  const top = await pool.query(
    `SELECT p.name, SUM(s.quantity) AS units, SUM(s.total) AS revenue
     FROM sales s JOIN products p ON p.id=s.product_id
     WHERE to_char(s.sold_at,'YYYY-MM')=$1
     GROUP BY p.name ORDER BY units DESC LIMIT 5`, [month]);
  const all = await pool.query(
    `SELECT s.id, to_char(s.sold_at,'YYYY-MM-DD') AS sold_at, p.name AS product,
            p.category, s.quantity, s.total
     FROM sales s JOIN products p ON p.id=s.product_id ORDER BY s.sold_at`);

  const report = { month, ...total.rows[0], top_products: top.rows };
  const csv = ['id,sold_at,product,category,quantity,total']
    .concat(all.rows.map(r => [r.id, r.sold_at, r.product, r.category, r.quantity, r.total].join(',')))
    .join('\n');

  await s3.send(new PutObjectCommand({
    Bucket: process.env.BUCKET, Key: month + '/report.json',
    Body: JSON.stringify(report, null, 2), ContentType: 'application/json' }));
  await s3.send(new PutObjectCommand({
    Bucket: process.env.BUCKET, Key: 'data/sales.csv',
    Body: csv, ContentType: 'text/csv' }));
  return report;
};