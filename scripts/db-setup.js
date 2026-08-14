// scripts/db-setup.js
const fs = require('fs');
const path = require('path');
const pgp = require('pg-promise')();
require('dotenv').config({ path: '.env.local' });

// We need a standard connection string:
// postgresql://postgres:[password]@db.ynybmlhziiybicuqctpr.supabase.co:5432/postgres
const dbConn = process.env.DATABASE_URL;

if (!dbConn) {
  console.error('Error: DATABASE_URL is not defined in .env.local');
  console.error('Please add DATABASE_URL=postgresql://postgres:[PASSWORD]@db.ynybmlhziiybicuqctpr.supabase.co:5432/postgres to .env.local');
  process.exit(1);
}

const db = pgp(dbConn);

async function run() {
  try {
    console.log('Reading schema.sql...');
    const schemaSql = fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8');
    
    console.log('Applying schema database migrations...');
    await db.none(schemaSql);
    console.log('Schema applied successfully!');

    console.log('Reading seed.sql...');
    const seedSql = fs.readFileSync(path.join(__dirname, '../seed.sql'), 'utf8');

    console.log('Seeding initial data...');
    await db.none(seedSql);
    console.log('Seeding completed successfully!');
    
    process.exit(0);
  } catch (err) {
    console.error('Database setup failed:', err);
    process.exit(1);
  }
}

run();
