import QRCode from 'react-qr-code';
import { useRef } from 'react';
import { useStoreSettings } from '@/hooks/queries';
import { useFormatMoney } from '@/hooks/useFormatMoney';
import type { Transaction } from '@/types';
import { cn, formatDateTime, truncateMiddle } from '@/utils/helpers';

export default function InvoiceView({
  sale,
  className,
  showDownload = true,
}: {
  sale: Transaction;
  className?: string;
  /** Show the Download PDF button (default true; set false when already inside a print context). */
  showDownload?: boolean;
}) {
  const store = useStoreSettings().data;
  const money = useFormatMoney();
  const invoiceRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = () => {
    const el = invoiceRef.current;
    if (!el) return;

    // Open a minimal popup containing only the invoice HTML so the browser's
    // Print → Save as PDF produces a clean page without any surrounding UI.
    const html = el.outerHTML;
    const win = window.open('', '_blank', 'width=820,height=1060');
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${sale.reference ?? ''}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: sans-serif; }
    @media print {
      @page { margin: 1cm; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
    /* Carry Tailwind utility classes used in the invoice */
    .bg-white { background: #fff; }
    .text-gray-900 { color: #111827; }
    .text-gray-800 { color: #1f2937; }
    .text-gray-700 { color: #374151; }
    .text-gray-600 { color: #4b5563; }
    .text-gray-500 { color: #6b7280; }
    .text-gray-400 { color: #9ca3af; }
    .border-gray-300 { border-color: #d1d5db; }
    .border-gray-200 { border-color: #e5e7eb; }
    .border-gray-100 { border-color: #f3f4f6; }
    .bg-gray-50 { background: #f9fafb; }
    .font-bold { font-weight: 700; }
    .font-semibold { font-weight: 600; }
    .font-medium { font-weight: 500; }
    .font-mono { font-family: monospace; }
    .italic { font-style: italic; }
    .uppercase { text-transform: uppercase; }
    .tracking-wide { letter-spacing: 0.025em; }
    .tracking-widest { letter-spacing: 0.1em; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .break-all { word-break: break-all; }
    .whitespace-pre-line { white-space: pre-line; }
    .text-2xl { font-size: 1.5rem; }
    .text-xl { font-size: 1.25rem; }
    .text-sm { font-size: .875rem; }
    .text-xs { font-size: .75rem; }
    .text-\\[11px\\] { font-size: 11px; }
    .text-\\[10px\\] { font-size: 10px; }
    .mx-auto { margin-left: auto; margin-right: auto; }
    .ml-auto { margin-left: auto; }
    .p-10 { padding: 2.5rem; }
    .p-4 { padding: 1rem; }
    .p-1 { padding: .25rem; }
    .pt-1 { padding-top: .25rem; }
    .pb-2 { padding-bottom: .5rem; }
    .py-2 { padding-top: .5rem; padding-bottom: .5rem; }
    .pr-4 { padding-right: 1rem; }
    .mb-8 { margin-bottom: 2rem; }
    .mb-6 { margin-bottom: 1.5rem; }
    .mb-2 { margin-bottom: .5rem; }
    .mb-1 { margin-bottom: .25rem; }
    .mt-8 { margin-top: 2rem; }
    .mt-6 { margin-top: 1.5rem; }
    .mt-1 { margin-top: .25rem; }
    .gap-6 { gap: 1.5rem; }
    .gap-4 { gap: 1rem; }
    .w-full { width: 100%; }
    .w-56 { width: 14rem; }
    .max-w-\\[720px\\] { max-width: 720px; }
    .flex { display: flex; }
    .grid { display: grid; }
    .grid-cols-2 { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .items-start { align-items: flex-start; }
    .justify-between { justify-content: space-between; }
    .text-right { text-align: right; }
    .text-left { text-align: left; }
    .space-y-1 > * + * { margin-top: .25rem; }
    .border-collapse { border-collapse: collapse; }
    .border-b { border-bottom-width: 1px; border-style: solid; }
    .border { border-width: 1px; border-style: solid; }
    .rounded-md { border-radius: .375rem; }
  </style>
</head>
<body>${html}</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  };

  const stellarPayment = sale.payments?.find((p) => p.method === 'stellar');
  const stellarMemo = stellarPayment?.stellarTxHash
    ? truncateMiddle(stellarPayment.stellarTxHash, 16, 16)
    : null;

  // Build a Stellar payment URI for the QR code when a completed Stellar
  // payment exists; fall back to the tx hash so there is always something
  // scannable on paid invoices.
  const qrValue = stellarPayment?.stellarTxHash
    ? `https://stellar.expert/explorer/public/tx/${stellarPayment.stellarTxHash}`
    : null;

  return (
    <div className="relative">
      {showDownload && (
        <div className="mb-4 flex justify-end print:hidden">
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Download PDF
          </button>
        </div>
      )}
      <div
        ref={invoiceRef}
        className={cn(
          'invoice-printable mx-auto w-full max-w-[720px] bg-white p-10 font-sans text-sm text-gray-800',
          className,
        )}
      >
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <p className="text-2xl font-bold uppercase tracking-wide text-gray-900">
            {store?.name ?? 'StellarPOS'}
          </p>
          <p className="mt-1 text-xs text-gray-500">Powered by StellarPOS</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-semibold text-gray-700">Invoice</p>
          <p className="mt-1 font-mono text-xs text-gray-500">{sale.reference}</p>
          <p className="text-xs text-gray-500">{formatDateTime(sale.createdAt)}</p>
        </div>
      </div>

      {/* Bill to */}
      <div className="mb-8 grid grid-cols-2 gap-6">
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
            Bill To
          </p>
          {sale.customerName ? (
            <p className="font-medium text-gray-800">{sale.customerName}</p>
          ) : (
            <p className="italic text-gray-400">Walk-in customer</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
            Served By
          </p>
          <p className="text-gray-800">{sale.cashierName ?? '—'}</p>
        </div>
      </div>

      {/* Line items */}
      <table className="mb-6 w-full border-collapse">
        <thead>
          <tr className="border-b border-gray-300 text-left text-[11px] font-semibold uppercase tracking-widest text-gray-400">
            <th className="pb-2 pr-4">Item</th>
            <th className="pb-2 pr-4 text-right">Qty</th>
            <th className="pb-2 pr-4 text-right">Unit price</th>
            <th className="pb-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sale.items?.map((item) => (
            <tr key={item.id} className="border-b border-gray-100">
              <td className="py-2 pr-4 font-medium">{item.name}</td>
              <td className="py-2 pr-4 text-right tabular-nums text-gray-600">{item.quantity}</td>
              <td className="py-2 pr-4 text-right tabular-nums text-gray-600">
                {money(item.unitPriceCents)}
              </td>
              <td className="py-2 text-right tabular-nums">{money(item.lineTotalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="ml-auto w-56 space-y-1">
        <TotalRow label="Subtotal" value={money(sale.subtotalCents)} />
        {sale.discountCents > 0 && (
          <TotalRow label="Discount" value={`-${money(sale.discountCents)}`} />
        )}
        {sale.taxCents > 0 && <TotalRow label="Tax" value={money(sale.taxCents)} />}
        <TotalRow
          label={`Total (${store?.currency ?? 'USD'})`}
          value={money(sale.totalCents)}
          strong
        />
      </div>

      {/* Stellar memo reference */}
      {stellarMemo && (
        <div className="mt-8 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
            Stellar Transaction Reference
          </p>
          <p className="break-all font-mono text-xs text-gray-700">
            {stellarPayment?.stellarTxHash}
          </p>
        </div>
      )}

      {/* Payment QR code */}
      {qrValue && (
        <div className="mt-6 flex items-start gap-6">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
              Verify on Stellar Expert
            </p>
            <QRCode value={qrValue} size={96} level="M" aria-label="Stellar transaction QR code" />
          </div>
          <div className="pt-1 text-xs text-gray-500">
            <p>Scan to verify this transaction on the Stellar network.</p>
            <p className="mt-1 break-all font-mono text-[10px] text-gray-400">{qrValue}</p>
          </div>
        </div>
      )}

      {/* Footer note */}
      {sale.note && (
        <div className="mt-6 rounded-md border border-gray-200 p-4 text-xs text-gray-600">
          <p className="mb-1 font-semibold uppercase tracking-widest text-gray-400">Note</p>
          <p className="whitespace-pre-line">{sale.note}</p>
        </div>
      )}
      </div>
    </div>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={cn(
        'flex justify-between gap-4',
        strong && 'border-t border-gray-300 pt-1 font-bold text-gray-900',
      )}
    >
      <span className={strong ? undefined : 'text-gray-500'}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
