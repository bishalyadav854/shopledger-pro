# Deploying the updated ShopLedger Pro (MongoDB version)

## 1. Security first
`server/.env` was inside a zip you shared. Treat those secrets as exposed:
1. MongoDB Atlas -> Database Access -> edit your user -> set a new password.
2. Create two new JWT secrets: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` (run twice).
3. Put the new values in Render -> your service -> Environment. Never zip or commit `.env`.

## 2. Run it on your computer (optional)
```bash
cd server && npm install && npm run dev     # API on :5000
cd client && npm install && npm run dev     # app on :5173
```
Run the server tests (needs a MongoDB you don't mind being wiped):
```bash
TEST_MONGO_URI=mongodb://127.0.0.1:27017/shopledger_test npm test
```

## 3. New environment variables (Render)
Add these to your Render service. Full list with comments: `server/.env.example`.

| Variable | Value |
|---|---|
| `PLATFORM_ADMIN_EMAILS` | your own login email (you approve bank payments) |
| `FREE_BILL_LIMIT` | `10` |
| `PRICE_PER_MONTH_NPR` | `100` |
| `BANK_NAME`, `BANK_ACCOUNT_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_BRANCH` | your bank details |
| `PAYMENT_QR_URL` | link to your Fonepay / bank QR image (optional) |
| `ESEWA_ENV`, `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY` | see `docs/PAYMENTS_SETUP.md` |
| `KHALTI_ENV`, `KHALTI_SECRET_KEY` | see `docs/PAYMENTS_SETUP.md` |

`CLIENT_URL` / `CLIENT_URLS` must be your exact Vercel address (no trailing slash). eSewa and Khalti send customers back to it.

## 4. Push to GitHub
```bash
git add .
git commit -m "Plans and payments, mobile UI, new bill design"
git push
```
Render and Vercel deploy by themselves.

## 5. What happens on the first start
- The server rebuilds the product indexes once. This fixes a bug where a shop could save only one product without a SKU.
- Every existing shop starts with 10 free bills counted from now.

## 6. Frontend (Vercel)
Root Directory `client`, Build Command `npm run build`, Output `dist`. `client/vercel.json` forwards `/api/*` to your Render API.

## 7. Check it worked
1. Open `/api/health` on your Render URL: it should say healthy.
2. Log in on your phone, make a bill, open **Plan & Billing**: it should show "9 of 10" style usage.
3. Make 10 bills on a test account. The 11th should send you to Plan & Billing.
4. Use eSewa / Khalti **test** mode first (see PAYMENTS_SETUP.md), then switch to live.

## 8. Phone and printer
Open the site in Chrome / Safari -> menu -> "Add to Home screen". For a thermal printer choose the 80mm option in Settings, then use Print on a bill.
