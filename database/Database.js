'use strict';

const mysql = require('mysql2/promise');

module.exports = function conectar(env) {
  if (!env.DB_USER || !env.DB_PASSWORD) {
    throw new Error('Configura DB_USER y DB_PASSWORD en .env o usa npm run demo.');
  }

  const pool = mysql.createPool({
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME || 'pelis',
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    charset: 'utf8mb4',
    connectionLimit: 5,
    queueLimit: 30
  });
  return {
    async query(sql, params = []) {
      const [resultado] = await pool.execute(sql, params);
      return resultado;
    },
    close: () => pool.end()
  };
};
