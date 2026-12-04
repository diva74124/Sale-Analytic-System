const pool = require('./db');
const products = [
  ['Laptop','Electronics',450], ['Phone','Electronics',250],
  ['Rice 25kg','Food',30], ['Sneakers','Fashion',45],
  ['T-Shirt','Fashion',10], ['Headphones','Electronics',35],
];
(async () => {
  for (let i = 1; i <= 20; i++)
    await pool.query('INSERT INTO customers(name,email) VALUES($1,$2)',
      ['Customer ' + i, 'customer' + i + '@mail.com']);
  for (const [n, c, p] of products)
    await pool.query('INSERT INTO products(name,category,price) VALUES($1,$2,$3)', [n, c, p]);
  for (let i = 0; i < 300; i++) {
    const cust = 1 + Math.floor(Math.random() * 20);
    const prod = 1 + Math.floor(Math.random() * products.length);
    const qty = 1 + Math.floor(Math.random() * 5);
    const daysAgo = Math.floor(Math.random() * 180);
    await pool.query(
      'INSERT INTO sales(customer_id,product_id,quantity,total,sold_at) VALUES($1,$2,$3,$4,NOW() - make_interval(days => $5))',
      [cust, prod, qty, qty * products[prod - 1][2], daysAgo]);
  }
  console.log('Seeded');
  process.exit();
})();