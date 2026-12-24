
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiShoppingCart,
  FiTrash2,
  FiPlusCircle,
  FiFileText,
  FiImage,
  FiEye,
  FiPrinter,
  FiDownload,
  FiShare2,
  FiRefreshCw,
} from 'react-icons/fi';

import { productService } from '../services/productService';
import { invoiceService } from '../services/invoiceService';
import { settingsService } from '../services/settingsService';
import BarcodeScanner from '../components/BarcodeScanner';
import BillViewer from '../components/BillViewer';
import useBilling from '../hooks/useBilling';
import { refreshBilling } from '../services/billingService';
import { Link } from 'react-router-dom';
import FitAmount from '../components/FitAmount';

import {
  shareInvoice,
  downloadInvoicePdf,
  downloadInvoicePng,
  getWhatsAppShareUrl,
} from '../utils/shareInvoice';

import toast from 'react-hot-toast';

const money = (value, currency = 'NPR') => {
  const amount = Number(value || 0);

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `Rs. ${amount.toFixed(2)}`;
  }
};

const MAX_PRICE = 99999999;

const roundMoney = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const getInvoiceDate = (invoice) =>
  invoice?.invoiceDate || invoice?.createdAt || new Date().toISOString();

export default function POSPage() {
  const [lastInvoice, setLastInvoice] = useState(null);

  const { status: plan } = useBilling();
  const [items, setItems] = useState([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const [billMode, setBillMode] = useState(null); // 'view' | 'print'
  const [suggestions, setSuggestions] = useState([]);
  const [manualProduct, setManualProduct] = useState(null);
  const manualPriceRef = useRef(null);

  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [manualQty, setManualQty] = useState('1');

  const [taxPercent, setTaxPercent] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');

  const [customerDetails, setCustomerDetails] = useState({
    name: '',
    mobile: '',
  });

  const [pendingMode, setPendingMode] = useState(false);

  const [settings, setSettings] = useState({
    shopName: 'ShopLedger Store',
    address: '',
    phone: '',
    logoUrl: '',
    gstNumber: '',
    panNumber: '',
    businessRegistrationNumber: '',
    businessType: '',
    province: '',
    district: '',
    municipality: '',
    wardNumber: '',
    vatRegistered: false,
    currency: 'NPR',
    taxPercentDefault: 0,
  });

  const [busy, setBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState('');
  const [message, setMessage] = useState('');

  const currency = settings.currency || 'NPR';

  // Calculate item subtotal, including discounts.
  const subtotal = useMemo(() => {
    return roundMoney(
      items.reduce((sum, item) => {
        const amount =
          Number(item.price || 0) * Number(item.quantity || 0);

        return sum + amount - Number(item.discount || 0);
      }, 0)
    );
  }, [items]);

  const tax = useMemo(() => {
    // Same rounding as the server, so a full payment always matches the total.
    return Math.round(subtotal * Math.max(0, Number(taxPercent) || 0)) / 100;
  }, [subtotal, taxPercent]);

  const total = roundMoney(subtotal + tax);

  const paid =
    paidAmount === '' ? total : Number(paidAmount);

  const due = roundMoney(Math.max(0, total - (Number(paid) || 0)));

  // Load saved shop settings.
  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await settingsService.get();
        const data = response.data?.data || {};

        if (!active) return;

        setSettings((previous) => ({
          ...previous,
          ...data,
        }));

        setTaxPercent(String(data.taxPercentDefault ?? 0));
      } catch (error) {
        console.error('Settings loading failed:', error);
        if (active) {
          toast.error('Could not load shop settings.');
        }
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  // Suggest saved products while the name is typed.
  useEffect(() => {
    const search = manualName.trim();

    if (!search || manualProduct) {
      setSuggestions([]);
      return undefined;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await productService.getAll({ search, limit: 6 });
        if (active) setSuggestions(response.data?.products || []);
      } catch (error) {
        console.error('Product search failed:', error);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [manualName, manualProduct]);

  const selectProduct = (product) => {
    setManualProduct(product);
    setManualName(product.name);
    setManualPrice(String(product.sellingPrice));
    setSuggestions([]);
  };

  // Add a saved product. Returns false when stock is not enough.
  const addSavedProduct = (product, quantity, price) => {
    const current = itemsRef.current;
    const existing = current.find((item) => item.product === product._id);
    const wanted = Number(existing?.quantity || 0) + quantity;
    const stock = Number(product.quantity);

    if (wanted > stock) {
      toast.error(`Only ${stock} ${product.unit || 'pcs'} of ${product.name} in stock.`);
      return false;
    }

    const next = existing
      ? current.map((item) =>
          item === existing ? { ...item, price, quantity: wanted } : item
        )
      : [
          ...current,
          {
            product: product._id,
            name: product.name,
            price,
            quantity,
            discount: 0,
            stock,
            barcode: product.barcode,
          },
        ];

    itemsRef.current = next;
    setItems(next);
    return true;
  };

  // Add a product using its barcode.
  const addProductByBarcode = async (rawCode) => {
    const code = String(rawCode || '').trim();

    if (!code) return;

    setMessage('');

    try {
      const response = await productService.getByBarcode(code);
      const product = response.data?.data;
      const price = Number(product?.sellingPrice);

      if (!product?._id || !Number.isFinite(price) || price < 0) {
        throw new Error('This product has no valid selling price.');
      }

      if (addSavedProduct(product, 1, price)) {
        setMessage(`${product.name} added at ${money(price, currency)}.`);
      }
    } catch (error) {
      console.error('Barcode lookup:', error);

      if (error.response?.status !== 404) {
        setMessage(
          error.response?.data?.message ||
            error.message ||
            'Could not check the barcode. Try again.'
        );
        return;
      }

      setManualProduct(null);
      setManualName('');
      setManualPrice('');
      setMessage(
        `Barcode ${code} is not saved in Products. Add it there with a price, or enter it manually below.`
      );

      // Public catalogs give a name only, never your selling price.
      try {
        const response = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`
        );

        if (!response.ok) return;

        const external = await response.json();
        const name =
          external.product?.product_name || external.product?.product_name_en;

        if (external.status === 1 && name) {
          setManualName(name);
          setMessage(
            `Barcode ${code} is not saved in Products. Name found online: enter your price, or save it in Products for next time.`
          );
          manualPriceRef.current?.focus();
        }
      } catch (externalError) {
        console.error('External lookup failed:', externalError);
      }
    }
  };

  // Add manually entered product.
  const addManual = () => {
    const name = manualName.trim();
    const saved =
      manualProduct ||
      suggestions.find((p) => p.name.toLowerCase() === name.toLowerCase());
    const priceText =
      manualPrice === '' && saved ? saved.sellingPrice : manualPrice;
    const price = Number(priceText);
    const quantity = Number(manualQty);

    if (!name) {
      toast.error('Enter a product name.');
      return;
    }

    if (priceText === '' || !Number.isFinite(price) || price < 0 || price > MAX_PRICE) {
      toast.error('Enter a valid product price.');
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error('Enter a valid quantity.');
      return;
    }

    if (saved) {
      if (!addSavedProduct(saved, quantity, price)) return;
    } else {
      setItems((previous) => [
        ...previous,
        { name, price, quantity, discount: 0 },
      ]);
    }

    setManualName('');
    setManualPrice('');
    setManualQty('1');
    setManualProduct(null);
    setSuggestions([]);

    toast.success('Product added.');
  };

  // Change item quantity.
  const updateQty = (index, value) => {
    if (value === '') {
      setItems((previous) =>
        previous.map((item, i) =>
          i === index ? { ...item, quantity: '' } : item
        )
      );
      return;
    }

    const quantity = Number(value);

    setItems((previous) =>
      previous.map((item, i) =>
        i === index
          ? {
              ...item,
              quantity:
                Number.isFinite(quantity) && quantity > 0
                  ? quantity
                  : item.quantity,
            }
          : item
      )
    );
  };

  const removeItem = (index) => {
    setItems((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  // Save sale. Do NOT open browser print automatically.
  const finishSale = async () => {
    if (!items.length) {
      setMessage('Add at least one product.');
      return;
    }

    if (
      items.some(
        (item) =>
          !Number.isFinite(Number(item.quantity)) ||
          Number(item.quantity) <= 0
      )
    ) {
      toast.error('Check product quantities.');
      return;
    }

    if (
      !Number.isFinite(Number(taxPercent)) ||
      Number(taxPercent) < 0 ||
      Number(taxPercent) > 100
    ) {
      toast.error('Tax percentage must be between 0 and 100.');
      return;
    }

    const received = paidAmount === '' ? total : Number(paidAmount);

    if (
      !Number.isFinite(received) ||
      received < 0 ||
      received > total
    ) {
      toast.error('Received amount must be between zero and total.');
      return;
    }

    const pending = roundMoney(total - received);

    if (
      pending > 0 &&
      (!customerDetails.name.trim() ||
        !customerDetails.mobile.trim())
    ) {
      setPendingMode(true);
      setMessage(
        'Enter customer name and mobile number for pending payments.'
      );
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const payload = {
        items: items.map(
          ({ product, name, price, quantity, discount }) => ({
            ...(product ? { product } : {}),
            name,
            price: Number(price),
            quantity: Number(quantity),
            discount: Number(discount || 0),
          })
        ),

        taxPercent: Number(taxPercent) || 0,
        paidAmount: received,

        ...(pending > 0
          ? {
              customerDetails: {
                name: customerDetails.name.trim(),
                mobile: customerDetails.mobile.trim(),
              },
            }
          : {}),
      };

      const response = await invoiceService.create(payload);

      const invoice =
        response.data?.data?.invoice ||
        response.data?.data;

      if (!invoice) {
        throw new Error('Invoice was not returned by the server.');
      }

      setLastInvoice(invoice);

      setMessage(
        `Sale saved successfully: ${invoice.invoiceNumber || 'Invoice'}. ${
          pending > 0
            ? 'Customer balance recorded.'
            : 'Payment completed.'
        }`
      );

      toast.success('Sale saved successfully!');
      refreshBilling();

      // Clear the draft only after the server confirms success.
      setItems([]);
      setPaidAmount('');
      setCustomerDetails({ name: '', mobile: '' });
      setPendingMode(false);
    } catch (error) {
      console.error('Sale saving failed:', error);

      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Could not save sale. Check your connection and inventory.';

      setMessage(errorMessage);
      toast.error(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  // Share or download invoice.
  const handleInvoiceAction = async (format, action) => {
    if (!lastInvoice) return;

    setShareBusy(`${format}-${action}`);

    try {
      if (action === 'share') {
        const result = await shareInvoice(
          lastInvoice,
          settings,
          format
        );

        if (result === 'downloaded') {
          toast.success('Sharing unavailable. File downloaded instead.');
        } else if (result !== 'cancelled') {
          toast.success('Invoice shared successfully.');
        }
      } else if (format === 'pdf') {
        await downloadInvoicePdf(lastInvoice, settings);
        toast.success('PDF downloaded.');
      } else {
        await downloadInvoicePng(lastInvoice, settings);
        toast.success('Invoice image downloaded.');
      }
    } catch (error) {
      console.error('Invoice export failed:', error);
      toast.error(
        error.message || 'Could not generate invoice. Please try again.'
      );
    } finally {
      setShareBusy('');
    }
  };

  const clearDraft = () => {
    setItems([]);
    setPaidAmount('');
    setCustomerDetails({ name: '', mobile: '' });
    setPendingMode(false);
    setMessage('');
    toast.success('Draft cleared.');
  };

  const whatsappUrl = lastInvoice
    ? getWhatsAppShareUrl(lastInvoice, settings)
    : '#';

  return (
    <div className="min-w-0 space-y-6 text-slate-100">

      {/* Header */}
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div className="min-w-0">
          <p className="text-sm text-slate-400">
            Counter · Walk-in sales
          </p>

          <h1 className="text-2xl font-bold sm:text-3xl">
            Quick POS
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Scan products, manage payments and create invoices.
          </p>
        </div>

        <div className="w-full min-w-0 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 sm:w-auto sm:max-w-xs">
          <span className="text-xs text-slate-400">
            Current total
          </span>

          <FitAmount className="text-xl font-bold tabular-nums sm:text-2xl">
            {money(total, currency)}
          </FitAmount>
        </div>
      </div>

      {plan && !plan.subscriptionActive && (plan.freeRemaining <= 3) && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
            plan.canCreateBill
              ? 'border-orange-500/30 bg-orange-500/10 text-orange-300'
              : 'border-red-500/40 bg-red-500/10 text-red-300'
          }`}
        >
          <span>
            {plan.canCreateBill
              ? `Only ${plan.freeRemaining} free bill${plan.freeRemaining === 1 ? '' : 's'} left.`
              : 'Your free bills are finished. Subscribe to create more.'}
          </span>
          <Link to="/billing" className="btn-secondary !py-1.5 !text-xs">
            {plan.canCreateBill ? 'See plans' : 'Subscribe now'}
          </Link>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="break-words rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-sm"
        >
          {message}
        </div>
      )}

      {/* POS layout */}
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,.8fr)]">

        {/* Products */}
        <section className="min-w-0 space-y-5 rounded-2xl border border-slate-700 bg-slate-800/60 p-3 sm:p-5">

          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <FiShoppingCart />
            Add items
          </h2>

          <BarcodeScanner
            label="Scan product into Quick POS"
            placeholder="Enter barcode or scan with camera"
            onScan={addProductByBarcode}
          />

          <p className="text-xs text-slate-400">
            USB barcode scanners and supported mobile cameras can be used.
          </p>

          {/* Manual item */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_110px_90px_auto]">

            <div className="relative min-w-0">
              <input
                value={manualName}
                onChange={(e) => {
                  setManualName(e.target.value);
                  if (manualProduct) {
                    setManualProduct(null);
                    setManualPrice('');
                  }
                }}
                onKeyDown={(e) => e.key === 'Enter' && addManual()}
                placeholder="Item name (type to search)"
                autoComplete="off"
                className="w-full min-w-0 rounded-xl border border-slate-600 bg-slate-900 px-3 py-3"
              />

              {suggestions.length > 0 && (
                <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-600 bg-slate-900">
                  {suggestions.map((product) => (
                    <li key={product._id}>
                      <button
                        type="button"
                        onClick={() => selectProduct(product)}
                        className="flex w-full justify-between gap-3 px-3 py-3 text-left text-sm"
                      >
                        <span className="min-w-0 break-words">{product.name}</span>
                        <span className="shrink-0">{money(product.sellingPrice, currency)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <input
              ref={manualPriceRef}
              type="number"
              min="0"
              max={MAX_PRICE}
              step="0.01"
              value={manualPrice}
              onChange={(e) => setManualPrice(e.target.value)}
              placeholder="Price"
              className="min-w-0 rounded-xl border border-slate-600 bg-slate-900 px-3 py-3"
            />

            <input
              type="number"
              min="0.01"
              step="0.01"
              value={manualQty}
              onChange={(e) => setManualQty(e.target.value)}
              placeholder="Qty"
              className="min-w-0 rounded-xl border border-slate-600 bg-slate-900 px-3 py-3"
            />

            <button
              type="button"
              onClick={addManual}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-4 py-3 hover:bg-slate-700"
            >
              <FiPlusCircle />
              Add
            </button>
          </div>

          {/* Product table */}
          <div className="max-w-full overflow-x-auto rounded-xl border border-slate-700">
            <table className="responsive-table w-full min-w-[540px] text-sm">

              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="p-3 text-left">Product</th>
                  <th className="p-3 text-right">Price</th>
                  <th className="p-3 text-center">Qty</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3"></th>
                </tr>
              </thead>

              <tbody>
                {items.map((item, index) => {
                  const amount = roundMoney(
                    Number(item.price) *
                      Number(item.quantity) -
                      Number(item.discount || 0)
                  );

                  return (
                    <tr
                      key={`${item.product || item.name}-${index}`}
                      className="border-t border-slate-700"
                    >
                      <td data-label="Product" className="max-w-[180px] break-words p-3">
                        <div>
                          {item.name}

                          {item.stock !== undefined && (
                            <div className="text-xs text-slate-500">
                              Stock: {item.stock}
                            </div>
                          )}
                        </div>
                      </td>

                      <td data-label="Price" className="p-3 text-right">
                        {money(item.price, currency)}
                      </td>

                      <td data-label="Qty" className="p-3 text-center">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) =>
                            updateQty(index, e.target.value)
                          }
                          className="w-20 rounded-lg bg-slate-900 p-2 text-center"
                        />
                      </td>

                      <td data-label="Amount" className="p-3 text-right tabular-nums">
                        {money(amount, currency)}
                      </td>

                      <td className="p-3">
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeItem(index)}
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <FiTrash2 />
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {!items.length && (
                  <tr>
                    <td
                      colSpan="5"
                      className="p-10 text-center text-slate-500"
                    >
                      No items yet. Scan a barcode or add an item manually.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </section>

        {/* Payment */}
        <section className="min-w-0 space-y-5 rounded-2xl border border-slate-700 bg-slate-800/60 p-3 sm:p-5">

          <h2 className="text-lg font-semibold">
            Payment & invoice
          </h2>

          <label className="block text-sm text-slate-400">
            Tax / VAT (%)

            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-3 text-white"
            />
          </label>

          {/* Totals */}
          <div className="min-w-0 space-y-3 rounded-xl bg-slate-900/70 p-4">

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Subtotal</span>
              <FitAmount className="flex-1 text-right tabular-nums">
                {money(subtotal, currency)}
              </FitAmount>
            </div>

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Tax ({taxPercent || 0}%)</span>
              <FitAmount className="flex-1 text-right tabular-nums">
                {money(tax, currency)}
              </FitAmount>
            </div>

            <div className="flex items-center gap-3 border-t border-slate-700 pt-3">
              <span className="text-lg font-bold">Total</span>

              <FitAmount className="flex-1 text-right text-xl font-bold tabular-nums">
                {money(total, currency)}
              </FitAmount>
            </div>
          </div>

          <label className="block text-sm text-slate-400">
            Amount received (leave blank for full payment)

            <input
              type="number"
              min="0"
              max={total}
              step="0.01"
              value={paidAmount}
              onChange={(e) => {
                setPaidAmount(e.target.value);
                setPendingMode(
                  e.target.value !== '' &&
                  Number(e.target.value) < total
                );
              }}
              placeholder={money(total, currency)}
              className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-3 text-white"
            />
          </label>

          {pendingMode && (
            <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">

              <h3 className="font-semibold text-amber-200">
                Pending payment — customer details required
              </h3>

              <input
                value={customerDetails.name}
                onChange={(e) =>
                  setCustomerDetails((previous) => ({
                    ...previous,
                    name: e.target.value,
                  }))
                }
                placeholder="Customer name *"
                className="w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2"
              />

              <input
                value={customerDetails.mobile}
                onChange={(e) =>
                  setCustomerDetails((previous) => ({
                    ...previous,
                    mobile: e.target.value,
                  }))
                }
                placeholder="Mobile number *"
                className="w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2"
              />

              <p className="text-xs text-slate-400">
                Customer details are required when a balance remains.
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-700 p-3">
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-slate-400">Received</span>
              <FitAmount className="flex-1 text-right">
                {money(Number.isFinite(paid) ? paid : 0, currency)}
              </FitAmount>
            </div>

            <div className="mt-2 flex justify-between gap-3 text-sm">
              <span className="text-slate-400">Balance due</span>
              <FitAmount className="flex-1 text-right font-semibold text-amber-300">
                {money(due, currency)}
              </FitAmount>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !items.length || (plan && !plan.canCreateBill)}
            onClick={finishSale}
            className="btn-primary w-full !justify-center !py-3.5"
          >
            {busy ? 'Saving sale...' : 'Save sale & create invoice'}
          </button>

          <button
            type="button"
            onClick={clearDraft}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-600 px-4 py-3 text-slate-300 hover:bg-slate-700"
          >
            <FiRefreshCw />
            Clear draft
          </button>

          <p className="text-xs text-slate-500">
            Stock changes only after the backend successfully saves the
            invoice. Manual items are not inventory-tracked.
          </p>
        </section>
      </div>

      {/* Saved invoice actions */}
      {lastInvoice && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-emerald-500/30 bg-slate-900 p-4 sm:p-5">

          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-400">
              <FiFileText />
              Invoice saved successfully
            </h2>

            <p className="mt-1 break-words text-sm text-slate-400">
              Invoice: {lastInvoice.invoiceNumber || 'Saved invoice'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            <button
              type="button"
              onClick={() => setBillMode('view')}
              className="btn-primary"
            >
              <FiEye />
              View bill (no print)
            </button>

            <button
              type="button"
              onClick={() => setBillMode('print')}
              className="btn-secondary"
            >
              <FiPrinter />
              Print bill
            </button>

            <button
              type="button"
              disabled={!!shareBusy}
              onClick={() => handleInvoiceAction('pdf', 'share')}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-semibold hover:bg-indigo-500 disabled:opacity-50"
            >
              <FiShare2 />
              {shareBusy === 'pdf-share' ? 'Preparing...' : 'Share PDF'}
            </button>

            <button
              type="button"
              disabled={!!shareBusy}
              onClick={() => handleInvoiceAction('image', 'share')}
              className="flex items-center justify-center gap-2 rounded-xl bg-slate-700 px-4 py-3 font-semibold hover:bg-slate-600 disabled:opacity-50"
            >
              <FiImage />
              {shareBusy === 'image-share' ? 'Preparing...' : 'Share PNG image'}
            </button>

            <button
              type="button"
              disabled={!!shareBusy}
              onClick={() => handleInvoiceAction('pdf', 'download')}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-4 py-3 hover:bg-slate-800 disabled:opacity-50"
            >
              <FiDownload />
              Download PDF
            </button>

            <button
              type="button"
              disabled={!!shareBusy}
              onClick={() => handleInvoiceAction('image', 'download')}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-4 py-3 hover:bg-slate-800 disabled:opacity-50"
            >
              <FiDownload />
              Download PNG
            </button>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl border border-green-500/40 px-4 py-3 text-center font-semibold text-green-400 hover:bg-green-500/10"
          >
            Share invoice details on WhatsApp
          </a>

          <p className="text-xs text-slate-500">
            On supported Android devices, Share PDF and Share PNG open the
            system sharing interface. Otherwise, the file is downloaded.
          </p>
        </section>
      )}

      {billMode && lastInvoice && (
        <BillViewer
          invoice={lastInvoice}
          settings={settings}
          autoPrint={billMode === 'print'}
          onClose={() => setBillMode(null)}
        />
      )}
    </div>
  );
}
