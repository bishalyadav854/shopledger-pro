import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';
import Product from './models/Product.js';

const startServer = async () => {
  await connectDB();
  // Rebuilds the product indexes once so existing databases get the corrected SKU rule.
  await Product.syncIndexes().catch((error) => console.error(`Product index sync failed: ${error.message}`));

  const server = app.listen(env.port, () => {
    console.log(`ShopLedger Pro API running in ${env.nodeEnv} mode on port ${env.port}`);
  });

  process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection: ${err.message}`);
    server.close(() => process.exit(1));
  });
};

startServer();
