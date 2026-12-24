import dotenv from 'dotenv';
dotenv.config();

const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URLS && !process.env.CLIENT_URL) {
  missing.push('CLIENT_URLS (or CLIENT_URL)');
}
if (process.env.NODE_ENV === 'production' && missing.length) {
  throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
}
if (process.env.NODE_ENV === 'production') {
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    if ((process.env[key] || '').length < 32) {
      throw new Error(`${key} must contain at least 32 characters in production`);
    }
  }
} else {
  missing.forEach((key) => console.warn(`Warning: missing env var ${key}. Set it in server/.env`));
}

const isProd = process.env.NODE_ENV === 'production';
const esewaMode = (process.env.ESEWA_ENV || 'test').toLowerCase(); // test | live
const khaltiMode = (process.env.KHALTI_ENV || 'sandbox').toLowerCase(); // sandbox | live
const emailList = (value) =>
  String(value || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  clientUrls: (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',').map((url) => url.trim().replace(/\/$/, '')).filter(Boolean),
  mongoUri: process.env.MONGO_URI,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 200,
  },
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  platformAdminEmails: emailList(process.env.PLATFORM_ADMIN_EMAILS),
  billing: {
    freeBills: Number(process.env.FREE_BILL_LIMIT ?? 10),
    pricePerMonth: Number(process.env.PRICE_PER_MONTH_NPR ?? 100),
    months: [1, 3, 6, 12],
    esewa: {
      mode: esewaMode,
      // Test mode only exists outside production: test wallets would otherwise buy real plans for free.
      enabled: esewaMode === 'live'
        ? Boolean(process.env.ESEWA_SECRET_KEY && process.env.ESEWA_PRODUCT_CODE)
        : !isProd,
      productCode: esewaMode === 'live' ? process.env.ESEWA_PRODUCT_CODE : 'EPAYTEST',
      secretKey: esewaMode === 'live' ? process.env.ESEWA_SECRET_KEY : '8gBm/:&EnLxrP9',
      formUrl: esewaMode === 'live'
        ? 'https://epay.esewa.com.np/api/epay/main/v2/form'
        : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
      statusUrl: esewaMode === 'live'
        ? 'https://epay.esewa.com.np/api/epay/transaction/status/'
        : 'https://rc.esewa.com.np/api/epay/transaction/status/',
    },
    khalti: {
      mode: khaltiMode,
      enabled: Boolean(process.env.KHALTI_SECRET_KEY) && (khaltiMode === 'live' || !isProd),
      secretKey: process.env.KHALTI_SECRET_KEY,
      baseUrl: khaltiMode === 'live' ? 'https://khalti.com/api/v2' : 'https://dev.khalti.com/api/v2',
    },
    manual: {
      bankName: process.env.BANK_NAME || '',
      accountName: process.env.BANK_ACCOUNT_NAME || '',
      accountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
      branch: process.env.BANK_BRANCH || '',
      qrUrl: process.env.PAYMENT_QR_URL || '',
      walletNumber: process.env.WALLET_NUMBER || '',
      supportPhone: process.env.SUPPORT_PHONE || '',
    },
  },
};

env.billing.manual.enabled = Boolean(
  env.billing.manual.accountNumber || env.billing.manual.qrUrl || env.billing.manual.walletNumber
);
