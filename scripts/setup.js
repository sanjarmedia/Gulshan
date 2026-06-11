/* FoodRate — bazani tozalash, sxema yaratish va boshlang'ich ma'lumotlar.
   Ishga tushirish: npm run setup  */
require('dotenv').config();
const pool = require('../src/db');
const { hashPassword } = require('../src/auth');

const SCHEMA = `
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user','owner','admin')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL
);

CREATE TABLE criteria (
  id SERIAL PRIMARY KEY,
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(80) NOT NULL,
  weight NUMERIC(4,2) NOT NULL
);

CREATE TABLE restaurants (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  category_id INT REFERENCES categories(id),
  owner_id INT REFERENCES users(id) ON DELETE SET NULL,
  city VARCHAR(80) NOT NULL DEFAULT 'Toshkent',
  address VARCHAR(240),
  description TEXT,
  avg_price INT,
  logo TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE employees (
  id SERIAL PRIMARY KEY,
  restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  position VARCHAR(80) NOT NULL,
  phone VARCHAR(30),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE branches (
  id SERIAL PRIMARY KEY,
  restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  address VARCHAR(240),
  phone VARCHAR(30),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE reviews (
  id SERIAL PRIMARY KEY,
  restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (char_length(text) >= 10),
  weighted_score NUMERIC(4,2) NOT NULL,
  owner_reply TEXT,
  receipt_qr TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (status IN ('approved','pending','rejected')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (restaurant_id, user_id)
);

CREATE TABLE review_ratings (
  id SERIAL PRIMARY KEY,
  review_id INT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  criterion_id INT NOT NULL REFERENCES criteria(id),
  score INT NOT NULL CHECK (score BETWEEN 1 AND 10),
  UNIQUE (review_id, criterion_id)
);

CREATE INDEX idx_restaurants_cat ON restaurants(category_id);
CREATE INDEX idx_reviews_rest ON reviews(restaurant_id, created_at DESC);
`;

async function main() {
  const client = await pool.connect();
  try {
    console.log('1/4  Sxema tozalanmoqda va qayta yaratilmoqda...');
    await client.query(SCHEMA);

    console.log('2/4  Mezonlar va kategoriyalar...');
    await client.query(`
      INSERT INTO criteria (code, name, weight) VALUES
      ('taste',   'Taom sifati',        0.30),
      ('service', 'Xizmat ko''rsatish', 0.25),
      ('ambiance','Muhit',              0.20),
      ('value',   'Narx-sifat',         0.15),
      ('hygiene', 'Gigiyena',           0.10);
    `);
    await client.query(`
      INSERT INTO categories (name) VALUES
      ('Milliy taomlar'), ('Fast-food'), ('Kafe'), ('Restoran'), ('Choyxona');
    `);

    console.log('3/4  Foydalanuvchilar...');
    const users = [
      ['Administrator', 'admin@foodrate.uz', 'admin123', 'admin'],
      ['Bekzod Karimov', 'owner@foodrate.uz', 'owner123', 'owner'],
      ['Gulshan Kurbonova', 'gulshan@foodrate.uz', 'user123', 'user'],
      ['Aziz To‘rayev', 'aziz@foodrate.uz', 'user123', 'user'],
      ['Malika Yusupova', 'malika@foodrate.uz', 'user123', 'user'],
    ];
    for (const [name, email, pass, role] of users) {
      await client.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)',
        [name, email, hashPassword(pass), role]
      );
    }

    console.log('4/4  Korxonalar va namunaviy sharhlar...');
    const rests = [
      ['Beshqozon oshxonasi', 1, 'Chilonzor, Bunyodkor shoh ko‘chasi 12', 'An’anaviy palov va milliy taomlar markazi.', 45000],
      ['Afsona', 4, 'Mirobod, Shahrisabz ko‘chasi 30', 'Zamonaviy talqindagi o‘zbek oshxonasi.', 120000],
      ['Street Burger', 2, 'Yunusobod, Amir Temur 88', 'Burger va fri — tez va arzon.', 35000],
      ['Safia Cafe', 3, 'Mirzo Ulug‘bek, Buyuk ipak yo‘li 41', 'Shirinliklar, qahva va nonushta.', 50000],
      ['Eski Shahar choyxonasi', 5, 'Olmazor, Qoratosh 7', 'So‘rilar, samovar choy va kabob.', 40000],
      ['Navvat', 4, 'Yakkasaroy, Sh.Rustaveli 19', 'Oilaviy restoran, milliy va yevropa menyusi.', 90000],
    ];
    const { rows: owner } = await client.query(`SELECT id FROM users WHERE role='owner'`);
    for (const [name, cat, addr, desc, price] of rests) {
      await client.query(
        `INSERT INTO restaurants (name, category_id, owner_id, address, description, avg_price)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [name, cat, owner[0].id, addr, desc, price]
      );
    }

    // Filiallar
    await client.query(`
      INSERT INTO branches (restaurant_id, name, address, phone) VALUES
      (1, 'Chilonzor filiali',  'Chilonzor, Bunyodkor shoh ko‘chasi 12', '+998712001122'),
      (1, 'Sergeli filiali',    'Sergeli, Yangi Sergeli ko‘chasi 5',     '+998712001123'),
      (1, 'Yunusobod filiali',  'Yunusobod, Amir Temur 101',             '+998712001124'),
      (2, 'Mirobod filiali',    'Mirobod, Shahrisabz ko‘chasi 30',       '+998712003344'),
      (2, 'Magic City filiali', 'Yakkasaroy, Bobur ko‘chasi 1',          '+998712003345'),
      (4, 'Markaziy filial',    'Mirzo Ulug‘bek, Buyuk ipak yo‘li 41',   '+998712005566');
    `);

    // Namunaviy sharhlar (har xil taqsimot — reyting farqlansin)
    const sample = [
      // [restaurant_id, user_email, matn, [taste,service,ambiance,value,hygiene]]
      [1, 'gulshan@foodrate.uz', 'Palov juda mazali, porsiya katta. Xizmat tez. Doim shu yerga kelamiz!', [10, 9, 8, 9, 8]],
      [1, 'aziz@foodrate.uz', 'Taomlar zo‘r, lekin tushlik payti juda gavjum bo‘ladi, joy topish qiyin.', [9, 7, 6, 9, 8]],
      [1, 'malika@foodrate.uz', 'Oilamiz bilan bordik, hammaga yoqdi. Narxlar ham hamyonbop.', [9, 8, 7, 10, 8]],
      [2, 'gulshan@foodrate.uz', 'Muhit ajoyib, taqdimot chiroyli. Narxi balandroq, lekin arziydi.', [9, 9, 10, 7, 9]],
      [2, 'malika@foodrate.uz', 'Xizmat a’lo darajada, ofitsiantlar e’tiborli. Shirinliklar zo‘r.', [8, 10, 9, 7, 9]],
      [3, 'aziz@foodrate.uz', 'Burgerlar yaxshi, tez tayyorlanadi. Zal kichkina, asosan olib ketishga.', [7, 8, 5, 8, 7]],
      [3, 'malika@foodrate.uz', 'O‘rtacha fast-food. Kartoshka sovuq keldi, almashtirib berishdi.', [6, 7, 5, 7, 6]],
      [4, 'gulshan@foodrate.uz', 'Qahvasi shahardagi eng zo‘rlaridan. Ishlash uchun ham qulay joy.', [9, 8, 9, 8, 9]],
      [5, 'aziz@foodrate.uz', 'Haqiqiy choyxona muhiti! Kabob a’lo, so‘rida o‘tirish maza.', [9, 8, 10, 9, 7]],
    ];
    const { rows: crit } = await client.query('SELECT id, code, weight FROM criteria ORDER BY id');
    for (const [rid, email, text, scores] of sample) {
      const { rows: u } = await client.query('SELECT id FROM users WHERE email=$1', [email]);
      const weighted = crit.reduce((s, c, i) => s + Number(c.weight) * scores[i], 0);
      const verified = Math.random() > 0.4; // demo: ba'zilari chek bilan
      const daysAgo = Math.floor(Math.random() * 14);
      const { rows: br } = await client.query(
        'SELECT id FROM branches WHERE restaurant_id=$1 ORDER BY random() LIMIT 1', [rid]);
      const { rows: rev } = await client.query(
        `INSERT INTO reviews (restaurant_id, branch_id, user_id, text, weighted_score, verified, receipt_qr, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7, now() - ($8 || ' days')::interval) RETURNING id`,
        [rid, br[0] ? br[0].id : null, u[0].id, text, weighted.toFixed(2), verified,
         verified ? 'https://ofd.soliq.uz/check?demo=' + rid : null, daysAgo]
      );
      for (let i = 0; i < crit.length; i++) {
        await client.query(
          'INSERT INTO review_ratings (review_id, criterion_id, score) VALUES ($1,$2,$3)',
          [rev[0].id, crit[i].id, scores[i]]
        );
      }
    }

    // Namunaviy xodimlar
    await client.query(`
      INSERT INTO employees (restaurant_id, name, position, phone) VALUES
      (1, 'Olim Rahimov',   'Bosh oshpaz',   '+998901112233'),
      (1, 'Dilnoza Sattorova','Administrator','+998901112234'),
      (2, 'Jasur Qodirov',  'Menejer',       '+998935550101'),
      (2, 'Nigora Aliyeva', 'Ofitsiant',     '+998935550102'),
      (3, 'Sardor Umarov',  'Oshpaz',        '+998971234567');
    `);

    console.log('\nTayyor! Baza to‘liq sozlandi.');
    console.log('Kirish uchun: admin@foodrate.uz/admin123, owner@foodrate.uz/owner123, gulshan@foodrate.uz/user123');
  } catch (e) {
    console.error('Xatolik:', e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
