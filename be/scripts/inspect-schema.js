// Read-only database inspection. Prints the connected user, its grants and
// the structure (tables, columns, keys) of DB_NAME. Reads no row data.
const pool = require('../config/database');

async function main() {
  const [[info]] = await pool.query(
    'SELECT 1 AS ok, CURRENT_USER() AS currentUser, DATABASE() AS dbName, VERSION() AS version'
  );
  console.log('== Connection ==');
  console.table([info]);

  const [tls] = await pool.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
  console.log('TLS cipher for this connection:', tls[0]?.Value || '(none – connection is NOT encrypted)');

  console.log('\n== Grants of current user ==');
  const [grants] = await pool.query('SHOW GRANTS FOR CURRENT_USER()');
  grants.forEach((row) => console.log(Object.values(row)[0]));

  console.log('\n== Databases visible to this user ==');
  const [dbs] = await pool.query('SHOW DATABASES');
  console.log(dbs.map((row) => row.Database).join(', '));

  const schema = process.env.DB_NAME;

  console.log(`\n== Tables in ${schema} ==`);
  const [tables] = await pool.execute(
    `SELECT TABLE_NAME, ENGINE, TABLE_ROWS AS approxRows
       FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME`,
    [schema]
  );
  console.table(tables);

  console.log(`\n== Columns in ${schema} ==`);
  const [columns] = await pool.execute(
    `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, EXTRA
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    [schema]
  );
  console.table(columns);

  console.log(`\n== Foreign keys in ${schema} ==`);
  const [fks] = await pool.execute(
    `SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME, CONSTRAINT_NAME
       FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL
      ORDER BY TABLE_NAME`,
    [schema]
  );
  console.table(fks);
}

main()
  .catch((err) => {
    console.error('Inspection failed:', err.code || '', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
