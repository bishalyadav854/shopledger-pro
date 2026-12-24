# Plans and payments

**Plan rules** (change them in the server environment):
- First `FREE_BILL_LIMIT` bills (10) are free for every account, counted once, never reset.
- After that, billing needs an active plan: `PRICE_PER_MONTH_NPR` (Rs 100) per month. Shopkeepers can pay for 1, 3, 6 or 12 months at once. Paying early adds time to the running plan.
- Without a plan, existing data stays visible. Only creating new bills is blocked.
- A failed sale (for example not enough stock) does not use up a free bill.

## How each payment method works
| Method | Who confirms | Result |
|---|---|---|
| eSewa | eSewa, then our server asks eSewa again to double-check | plan starts instantly |
| Khalti | Khalti lookup by the server | plan starts instantly |
| Bank / Fonepay QR / IME Pay / other | **You**, in the app: `Plan & Billing -> Review bank-transfer payments` | plan starts when you approve |

The browser's "success" page alone never activates a plan. The amount, the account and the transaction are checked on the server, and one receipt can only be used once.

## eSewa
1. Test: leave `ESEWA_ENV=test`. This works only when `NODE_ENV` is not `production`. Use eSewa's test accounts from their developer docs.
2. Live: ask eSewa for a merchant account. They give you a **product code** and a **secret key**. Set `ESEWA_ENV=live`, `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY`.
3. Nothing to configure in their portal for return links: the app sends `CLIENT_URL/billing/esewa/success` and `/failure` with every payment.

## Khalti
1. Create a merchant account at khalti.com. Test: use the sandbox secret key and `KHALTI_ENV=sandbox` (outside production only).
2. Live: set `KHALTI_ENV=live` and `KHALTI_SECRET_KEY=<live secret key>`.
3. Customers return to `CLIENT_URL/billing/khalti/return`.

## Bank transfer, QR and other wallets
Fill `BANK_*`, `PAYMENT_QR_URL` and/or `WALLET_NUMBER`. Put your login email in `PLATFORM_ADMIN_EMAILS`. When a shopkeeper submits a transaction ID you will see it under **Review bank-transfer payments**. Compare it with your bank / wallet statement, then Approve or Reject.

## Safety switches
- eSewa / Khalti **test** modes are refused in production, so nobody can buy a plan with fake money.
- A payment method with no credentials is hidden automatically.
- ConnectIPS, Fonepay and IME Pay online checkout need a separate merchant agreement with each company. Until you have one, customers can still pay those ways using the bank / QR option above.
