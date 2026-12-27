export function tuitionSummary(data) {
  const invoices = data.studentInvoices ?? [];
  const payments = data.studentPayments ?? [];
  const hasLedger = data.capabilities?.invoices;
  return {
    payable: hasLedger ? invoices.reduce((sum, invoice) => sum + invoice.amount, 0) : null,
    paid: payments.filter(payment => payment.status === 'Verified').reduce((sum, payment) => sum + payment.amount, 0),
    outstanding: hasLedger ? invoices.filter(invoice => invoice.status === 'Pending')
      .reduce((sum, invoice) => sum + invoice.amount, 0) : null,
  };
}

const currency = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', currencyDisplay: 'code' });
export const formatTuition = amount => amount == null ? 'Unavailable' : currency.format(amount);
