import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  FiArrowRight, FiBarChart2, FiCheck, FiFileText, FiGrid, FiPackage, FiPrinter,
  FiShoppingCart, FiSmartphone, FiUsers,
} from 'react-icons/fi';
import BrandFooter from '../components/BrandFooter';
import BillPaper from '../components/BillPaper';

// Keep these in step with FREE_BILL_LIMIT and PRICE_PER_MONTH_NPR on the server.
const FREE_BILLS = 10;
const PRICE_PER_MONTH = 100;

const sampleShop = {
  shopName: 'Himal General Store',
  address: 'New Road, Pokhara',
  phone: '061-555123',
  panNumber: '123456789',
  currency: 'NPR',
};

const sampleInvoice = {
  invoiceNumber: 'INV-0042',
  invoiceDate: '2026-12-20T10:30:00',
  status: 'paid',
  items: [
    { name: 'Basmati Rice 5kg', quantity: 2, price: 1450, discount: 0 },
    { name: 'Sunflower Oil 1L', quantity: 3, price: 320, discount: 0 },
    { name: 'Tea 500g', quantity: 1, price: 410, discount: 10 },
  ],
  subtotal: 4270,
  discountTotal: 10,
  taxPercent: 0,
  taxAmount: 0,
  grandTotal: 4260,
  paidAmount: 4260,
  pendingAmount: 0,
  customer: { name: 'Sita Sharma', mobile: '9812345678' },
};

const features = [
  { icon: FiShoppingCart, title: 'Quick POS', text: 'Scan a barcode or type a name. Saved products add their price automatically.' },
  { icon: FiFileText, title: 'Proper invoices', text: 'PAN / VAT numbers, discounts, tax and amount in words on every bill.' },
  { icon: FiUsers, title: 'Customer dues', text: 'Know who owes what. Send a WhatsApp reminder in one tap.' },
  { icon: FiPackage, title: 'Stock control', text: 'Stock drops with every sale. Low-stock items are flagged for you.' },
  { icon: FiPrinter, title: 'Print or share', text: 'Show the bill on screen, print on A4 or a thermal roll, or share a PDF.' },
  { icon: FiBarChart2, title: 'Daily reports', text: 'Sales, collections and best-selling products at a glance.' },
];

const steps = [
  ['Add your products', 'Enter name, price and stock once. Add a barcode if you have one.'],
  ['Make a bill', 'Scan or search items, take payment, save. It takes seconds.'],
  ['Show, print or share', 'Let the customer see the bill, print it, or send it on WhatsApp.'],
];

const faqs = [
  ['What happens after 10 free bills?', `You can still see all your data. To make more bills, pay Rs ${PRICE_PER_MONTH} per month. Pay for several months at once if you like.`],
  ['How do I pay?', 'eSewa, Khalti, or a bank / QR transfer. Bank and QR payments are activated after we check the transaction.'],
  ['Does it work on my phone?', 'Yes. Open the site in your phone browser and choose "Add to Home screen" to use it like an app.'],
  ['Can I print on a thermal printer?', 'Yes. Choose the 80mm option in Settings, then Print on any bill.'],
];

export default function HomePage() {
  const { isAuthenticated } = useSelector((state) => state.auth);
  const cta = isAuthenticated ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen overflow-x-hidden bg-black text-white">
      {/* Navigation */}
      <nav className="safe-top sticky top-0 z-50 border-b border-slate-800/60 bg-black/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <img src="/favicon.png" alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" />
            <span className="truncate text-base font-bold sm:text-lg">ShopLedger<span className="hidden font-normal text-slate-500 min-[420px]:inline"> Pro</span></span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn-primary !px-4 !py-2 text-sm">
                <FiGrid className="h-4 w-4" /> Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost !px-3 !py-2 text-sm">Sign in</Link>
                <Link to="/register" className="btn-primary !px-4 !py-2 text-sm">Start free</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <header className="relative">
        <div className="hero-gradient absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 lg:grid-cols-2 lg:gap-12 lg:pb-24 lg:pt-20">
          <div className="text-center lg:text-left">
            <p className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 lg:mx-0">
              <FiSmartphone className="h-3.5 w-3.5" /> Made for shops in Nepal
            </p>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
              Billing that keeps up with your <span className="gradient-text">counter</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-slate-400 sm:text-lg lg:mx-0">
              Make bills in seconds, track customer dues and know your stock. Works on your phone, tablet or computer.
            </p>

            <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link to={cta} className="btn-primary !justify-center !px-8 !py-4 text-base">
                {isAuthenticated ? 'Go to Dashboard' : `Start free: ${FREE_BILLS} bills on us`}
                <FiArrowRight className="h-5 w-5" />
              </Link>
              {!isAuthenticated && (
                <a href="#pricing" className="btn-secondary !justify-center !px-8 !py-4 text-base">See pricing</a>
              )}
            </div>

            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-slate-400 lg:justify-start">
              {['No card needed', `Then Rs ${PRICE_PER_MONTH}/month`, 'eSewa · Khalti · Bank'].map((item) => (
                <li key={item} className="flex items-center gap-1.5"><FiCheck className="h-4 w-4 text-green-500" />{item}</li>
              ))}
            </ul>
          </div>

          <div className="mx-auto w-full max-w-[420px]">
            <p className="mb-2 text-center text-xs uppercase tracking-widest text-slate-500">Sample bill</p>
            <BillPaper invoice={sampleInvoice} settings={sampleShop} />
          </div>
        </div>
      </header>

      {/* Features */}
      <section id="features" className="border-t border-slate-800/60 px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Everything for the daily counter</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-400">Simple tools, no training needed.</p>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="glass rounded-2xl p-5">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-slate-800/60 bg-slate-900/40 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Start in three steps</h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-3">
            {steps.map(([title, text], index) => (
              <li key={title} className="rounded-2xl border border-slate-800 p-5">
                <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-black">{index + 1}</span>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-slate-800/60 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Simple pricing</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-slate-400">Try it with real customers first. Pay only when it works for you.</p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-700 p-6">
              <p className="text-sm text-slate-400">Free</p>
              <p className="mt-1 text-4xl font-extrabold">Rs 0</p>
              <p className="mt-1 text-sm text-slate-500">for your first {FREE_BILLS} bills</p>
              <ul className="mt-5 space-y-2 text-sm text-slate-300">
                {['All features included', 'No card needed', 'Your data stays yours'].map((i) => (
                  <li key={i} className="flex items-center gap-2"><FiCheck className="h-4 w-4 text-green-500" />{i}</li>
                ))}
              </ul>
              <Link to={cta} className="btn-secondary mt-6 w-full !justify-center">Start free</Link>
            </div>

            <div className="rounded-2xl border-2 border-white p-6">
              <p className="text-sm text-slate-400">Pro</p>
              <p className="mt-1 text-4xl font-extrabold">Rs {PRICE_PER_MONTH}<span className="text-base font-normal text-slate-400"> / month</span></p>
              <p className="mt-1 text-sm text-slate-500">Unlimited bills. Pay for 1, 3, 6 or 12 months.</p>
              <ul className="mt-5 space-y-2 text-sm text-slate-300">
                {['Unlimited bills', 'Pay with eSewa or Khalti', 'Bank transfer & QR accepted', 'Plan time adds up if you pay early'].map((i) => (
                  <li key={i} className="flex items-center gap-2"><FiCheck className="h-4 w-4 text-green-500" />{i}</li>
                ))}
              </ul>
              <Link to={cta} className="btn-primary mt-6 w-full !justify-center">Get started</Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-800/60 bg-slate-900/40 px-4 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Questions</h2>
          <div className="mt-8 divide-y divide-slate-800 rounded-2xl border border-slate-800">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group p-5">
                <summary className="cursor-pointer list-none font-semibold marker:content-none">
                  <span className="flex items-center justify-between gap-4">
                    {question}
                    <span className="text-slate-500 transition group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call */}
      <section className="px-4 py-16 text-center">
        <h2 className="text-3xl font-bold sm:text-4xl">Make your first bill today</h2>
        <p className="mx-auto mt-3 max-w-md text-slate-400">{FREE_BILLS} bills free. It takes two minutes to set up.</p>
        <Link to={cta} className="btn-primary mt-7 inline-flex !px-8 !py-4 text-base">
          {isAuthenticated ? 'Go to Dashboard' : 'Create free account'} <FiArrowRight className="h-5 w-5" />
        </Link>
      </section>

      <BrandFooter />
    </div>
  );
}
