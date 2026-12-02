import React, { useState } from 'react';
import '../styles/Payment.css';

export default function PaymentModal({
  booking,
  onConfirmPayment,
  onClose,
  initialMethod = 'ONLINE',
}) {
  const [method, setMethod] = useState(initialMethod);
  const [onlineTab, setOnlineTab] = useState('qr'); // 'qr' | 'upi' | 'card'
  const [card, setCard] = useState({
    number: '',
    name: '',
    expiry: '',
    cvv: '',
  });
  const [upiId, setUpiId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const amount = booking?.amount || booking?.hourly_rate || 299.00;

  const handleCardChange = (e) => {
    const { name, value } = e.target;
    if (name === 'number') {
      const clean = value.replace(/\D/g, '').slice(0, 16);
      const formatted = clean.replace(/(\d{4})/g, '$1 ').trim();
      setCard((prev) => ({ ...prev, number: formatted }));
      return;
    }
    if (name === 'expiry') {
      const clean = value.replace(/\D/g, '').slice(0, 4);
      const formatted = clean.length > 2 ? `${clean.slice(0, 2)}/${clean.slice(2)}` : clean;
      setCard((prev) => ({ ...prev, expiry: formatted }));
      return;
    }
    if (name === 'cvv') {
      setCard((prev) => ({ ...prev, cvv: value.replace(/\D/g, '').slice(0, 3) }));
      return;
    }
    setCard((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    setError('');

    if (method === 'ONLINE') {
      if (onlineTab === 'card') {
        const rawNum = card.number.replace(/\s/g, '');
        if (rawNum.length < 16) {
          setError('Please enter a valid 16-digit card number.');
          return;
        }
        if (!card.expiry || card.expiry.length < 5) {
          setError('Please enter a valid card expiry date (MM/YY).');
          return;
        }
        if (card.cvv.length < 3) {
          setError('Please enter a 3-digit CVV.');
          return;
        }
      } else if (onlineTab === 'upi') {
        if (!upiId || !upiId.includes('@')) {
          setError('Please enter a valid UPI ID (e.g., yourname@okhdfcbank or yourname@paytm).');
          return;
        }
      }
      // 'qr' needs no input validation - instant QR scan verification
    }

    setProcessing(true);
    // Simulate secure payment gateway handshake
    setTimeout(async () => {
      try {
        const txnId = method === 'ONLINE' ? `TXN_${Date.now()}` : '';
        await onConfirmPayment({
          payment_method: method,
          payment_status: method === 'ONLINE' ? 'PAID' : 'PENDING',
          transaction_id: txnId,
          amount,
        });

        const paymentChannelName =
          method === 'ONLINE'
            ? onlineTab === 'qr'
              ? 'UPI QR Code (Instant Scan)'
              : onlineTab === 'upi'
              ? `UPI ID (${upiId})`
              : 'Credit/Debit Card'
            : 'Cash on Delivery (COD)';

        setReceipt({
          success: true,
          txnId: txnId || 'COD_REGISTERED',
          amount,
          method: paymentChannelName,
          time: new Date().toLocaleString(),
        });
      } catch (err) {
        setError(err?.message || 'Payment processing failed. Please check details and try again.');
      } finally {
        setProcessing(false);
      }
    }, 1200);
  };

  return (
    <div className="wm-modal-overlay" onClick={onClose}>
      <div className="wm-payment-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="wm-payment-header">
          <div className="d-flex align-items-center gap-2">
            <div className="payment-icon-badge">
              <i className="bi bi-shield-lock-fill"></i>
            </div>
            <div>
              <h4 className="mb-0">Secure Checkout</h4>
              <small className="text-muted">
                Booking #{booking?.id || 'New'} • {booking?.service_category || 'Service'}
              </small>
            </div>
          </div>
          <button type="button" className="wm-close-btn" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        {receipt ? (
          <div className="p-4 text-center">
            <div className="mb-3 text-success" style={{ fontSize: '54px' }}>
              <i className="bi bi-patch-check-fill"></i>
            </div>
            <h3 className="fw-bold mb-1 text-dark">Payment Confirmed!</h3>
            <p className="text-muted small mb-4">
              Your payment has been successfully verified through the gateway.
            </p>

            <div className="p-3 bg-light rounded-3 border text-start mb-4" style={{ fontSize: '13.5px' }}>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">Transaction Reference:</span>
                <span className="fw-bold font-monospace text-primary">{receipt.txnId}</span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">Amount Paid:</span>
                <span className="fw-bold text-success fs-6">₹{receipt.amount}</span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">Payment Channel:</span>
                <span className="fw-semibold">{receipt.method}</span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted">Status:</span>
                <span className="badge bg-success-subtle text-success border border-success-subtle">
                  <i className="bi bi-check-circle-fill me-1"></i>Verified & Confirmed
                </span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Timestamp:</span>
                <span className="text-dark">{receipt.time}</span>
              </div>
            </div>

            <div className="p-3 bg-info-subtle border border-info-subtle rounded-3 text-start mb-4 small text-dark">
              <i className="bi bi-info-circle-fill text-info me-2"></i>
              <strong>Worker Notified:</strong> Your assigned professional has received confirmation of this payment. You can track them live from your bookings dashboard.
            </div>

            <button type="button" className="btn btn-primary w-100 py-2 fw-semibold" onClick={onClose}>
              <i className="bi bi-check2 me-1"></i> Done & View Bookings
            </button>
          </div>
        ) : (
          <>
            {/* Payment Summary Banner */}
            <div className="wm-payment-summary">
              <div>
                <small className="text-muted d-block">Total Payable Amount</small>
                <div className="payment-amount-display">
                  <span className="currency">₹</span>
                  <span className="value">{amount}</span>
                </div>
              </div>
              <div className="summary-protection">
                <i className="bi bi-check-circle-fill"></i>
                <span>WorkMate 100% Protection</span>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger py-2 mx-3 mb-2">
                <i className="bi bi-exclamation-circle-fill me-2"></i>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="wm-payment-form">
              {/* Payment Method Selector */}
              <div className="payment-method-toggle">
                <label className={`method-card ${method === 'ONLINE' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="payment_method"
                    value="ONLINE"
                    checked={method === 'ONLINE'}
                    onChange={() => setMethod('ONLINE')}
                  />
                  <div className="method-content">
                    <i className="bi bi-credit-card-2-front text-primary"></i>
                    <div>
                      <strong>Pay Online Now</strong>
                      <small className="d-block text-muted">UPI QR, UPI ID, Cards</small>
                    </div>
                  </div>
                  <span className="badge-fast">Instant</span>
                </label>

                <label className={`method-card ${method === 'CASH' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="payment_method"
                    value="CASH"
                    checked={method === 'CASH'}
                    onChange={() => setMethod('CASH')}
                  />
                  <div className="method-content">
                    <i className="bi bi-cash-stack text-success"></i>
                    <div>
                      <strong>Cash on Delivery (COD)</strong>
                      <small className="d-block text-muted">Pay after service completion</small>
                    </div>
                  </div>
                </label>
              </div>

              {/* Online Payment Tabs & Forms */}
              {method === 'ONLINE' ? (
                <div className="online-gateway-container">
                  <div className="gateway-nav-tabs">
                    <button
                      type="button"
                      className={`tab-btn ${onlineTab === 'qr' ? 'active' : ''}`}
                      onClick={() => setOnlineTab('qr')}
                    >
                      <i className="bi bi-qr-code-scan me-1"></i> Scan QR Code
                    </button>
                    <button
                      type="button"
                      className={`tab-btn ${onlineTab === 'upi' ? 'active' : ''}`}
                      onClick={() => setOnlineTab('upi')}
                    >
                      <i className="bi bi-phone me-1"></i> UPI ID (VPA)
                    </button>
                    <button
                      type="button"
                      className={`tab-btn ${onlineTab === 'card' ? 'active' : ''}`}
                      onClick={() => setOnlineTab('card')}
                    >
                      <i className="bi bi-credit-card me-1"></i> Debit / Credit Card
                    </button>
                  </div>

                  {/* QR Code Section */}
                  {onlineTab === 'qr' && (
                    <div className="qr-fields-wrap mt-3 text-center">
                      <div className="p-3 bg-light rounded-3 border d-inline-block shadow-sm mb-3">
                        <svg width="180" height="180" viewBox="0 0 180 180" className="mx-auto d-block">
                          <rect width="180" height="180" fill="#ffffff" rx="8" />
                          {/* Finder Pattern Top-Left */}
                          <rect x="15" y="15" width="45" height="45" fill="#0f172a" rx="4" />
                          <rect x="22" y="22" width="31" height="31" fill="#ffffff" rx="2" />
                          <rect x="28" y="28" width="19" height="19" fill="#4f46e5" rx="2" />
                          {/* Finder Pattern Top-Right */}
                          <rect x="120" y="15" width="45" height="45" fill="#0f172a" rx="4" />
                          <rect x="127" y="22" width="31" height="31" fill="#ffffff" rx="2" />
                          <rect x="133" y="28" width="19" height="19" fill="#4f46e5" rx="2" />
                          {/* Finder Pattern Bottom-Left */}
                          <rect x="15" y="120" width="45" height="45" fill="#0f172a" rx="4" />
                          <rect x="22" y="127" width="31" height="31" fill="#ffffff" rx="2" />
                          <rect x="28" y="133" width="19" height="19" fill="#4f46e5" rx="2" />
                          {/* Data Modules & Grid Patterns */}
                          <rect x="70" y="18" width="10" height="10" fill="#0f172a" />
                          <rect x="85" y="18" width="8" height="18" fill="#4f46e5" />
                          <rect x="100" y="25" width="10" height="8" fill="#0f172a" />
                          <rect x="18" y="70" width="12" height="10" fill="#0f172a" />
                          <rect x="20" y="90" width="8" height="15" fill="#4f46e5" />
                          <rect x="35" y="75" width="18" height="8" fill="#0f172a" />
                          <rect x="70" y="50" width="40" height="8" fill="#4f46e5" />
                          <rect x="125" y="70" width="12" height="12" fill="#0f172a" />
                          <rect x="145" y="75" width="18" height="10" fill="#4f46e5" />
                          <rect x="125" y="95" width="10" height="15" fill="#0f172a" />
                          <rect x="145" y="100" width="12" height="8" fill="#4f46e5" />
                          <rect x="70" y="125" width="15" height="12" fill="#0f172a" />
                          <rect x="90" y="130" width="18" height="10" fill="#4f46e5" />
                          <rect x="75" y="145" width="12" height="18" fill="#0f172a" />
                          <rect x="125" y="125" width="10" height="12" fill="#0f172a" />
                          <rect x="140" y="130" width="15" height="15" fill="#4f46e5" />
                          <rect x="125" y="145" width="20" height="8" fill="#0f172a" />
                          <rect x="150" y="150" width="10" height="12" fill="#4f46e5" />
                          {/* Center UPI Badge */}
                          <circle cx="90" cy="90" r="18" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
                          <text x="90" y="94" fontSize="11" fontWeight="bold" textAnchor="middle" fill="#4f46e5">UPI</text>
                        </svg>
                      </div>

                      <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
                        <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-1">
                          <i className="bi bi-qr-code me-1"></i> Scan with any UPI app
                        </span>
                        <span className="badge bg-light text-dark border px-2 py-1">
                          Amount: <strong>₹{amount}</strong>
                        </span>
                      </div>

                      <p className="small text-muted mb-2">
                        Open <strong>Google Pay</strong>, <strong>PhonePe</strong>, <strong>Paytm</strong>, or <strong>BHIM</strong> on your mobile device and scan this QR code.
                      </p>

                      <div className="popular-upi-apps justify-content-center mb-3">
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-google me-1 text-danger"></i>Google Pay
                        </span>
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-wallet-fill me-1 text-primary"></i>PhonePe
                        </span>
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-lightning-fill me-1 text-info"></i>Paytm
                        </span>
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-bank me-1 text-success"></i>BHIM
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-2 mb-2"
                        onClick={() => handleSubmit({ preventDefault: () => {} })}
                        disabled={processing}
                      >
                        <i className="bi bi-phone"></i> Simulate Instant App Scan & Pay
                      </button>
                    </div>
                  )}

                  {/* UPI ID Section */}
                  {onlineTab === 'upi' && (
                    <div className="upi-fields-wrap mt-3">
                      <div className="field-group">
                        <label>Virtual Payment Address (UPI ID)</label>
                        <div className="input-icon-wrap">
                          <i className="bi bi-phone"></i>
                          <input
                            type="text"
                            placeholder="username@okhdfcbank"
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="popular-upi-apps">
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-google me-1 text-danger"></i>Google Pay
                        </span>
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-wallet-fill me-1 text-primary"></i>PhonePe
                        </span>
                        <span className="badge bg-light text-dark border p-2">
                          <i className="bi bi-lightning-fill me-1 text-info"></i>Paytm
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Card Section */}
                  {onlineTab === 'card' && (
                    <div className="card-fields-grid mt-3">
                      <div className="field-group full">
                        <label>Card Number</label>
                        <div className="input-icon-wrap">
                          <i className="bi bi-credit-card"></i>
                          <input
                            type="text"
                            name="number"
                            placeholder="4532 •••• •••• 8921"
                            value={card.number}
                            onChange={handleCardChange}
                            maxLength="19"
                            required
                          />
                        </div>
                      </div>

                      <div className="field-group full">
                        <label>Cardholder Name</label>
                        <input
                          type="text"
                          name="name"
                          placeholder="e.g. Rahul Sharma"
                          value={card.name}
                          onChange={handleCardChange}
                          required
                        />
                      </div>

                      <div className="field-group">
                        <label>Expiry Date</label>
                        <input
                          type="text"
                          name="expiry"
                          placeholder="MM/YY"
                          value={card.expiry}
                          onChange={handleCardChange}
                          maxLength="5"
                          required
                        />
                      </div>

                      <div className="field-group">
                        <label>CVV / CVC</label>
                        <input
                          type="password"
                          name="cvv"
                          placeholder="•••"
                          value={card.cvv}
                          onChange={handleCardChange}
                          maxLength="3"
                          required
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="cod-info-box mt-3">
                  <i className="bi bi-info-circle-fill text-success fs-4"></i>
                  <div>
                    <strong>Pay with Cash or UPI after Service</strong>
                    <p className="mb-0 text-muted small">
                      You can inspect the work first. Hand over cash or scan the worker's QR code once the job is completed to your satisfaction.
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="wm-payment-actions mt-4">
                <button type="button" className="btn btn-light" onClick={onClose} disabled={processing}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary d-flex align-items-center gap-2" disabled={processing}>
                  {processing ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      Processing Payment…
                    </>
                  ) : method === 'ONLINE' ? (
                    onlineTab === 'qr' ? (
                      <>
                        <i className="bi bi-check2-circle"></i> I Have Scanned & Paid ₹{amount}
                      </>
                    ) : (
                      <>
                        <i className="bi bi-lock-fill"></i> Pay ₹{amount} Securely
                      </>
                    )
                  ) : (
                    <>
                      <i className="bi bi-check2-circle"></i> Confirm with Cash on Delivery
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
