import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../utils/api.js';
import { formatCurrency, formatDisplayDate } from '../utils/dateUtils.js';
import { useToast } from '../context/ToastContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function PaymentPage() {
  const { bookingId } = useParams();
  const { notify } = useToast();

  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('SIMULATED_ONLINE');
  const [simulatedLabel, setSimulatedLabel] = useState('Simulated UPI / Demo Card');
  const [simulateOutcome, setSimulateOutcome] = useState('SUCCESS');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/bookings/${bookingId}`)
      .then((data) => {
        if (!active) return;
        setBooking(data.booking);
        setPayment(data.payment);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load booking details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/payments', {
        method: 'POST',
        body: {
          bookingId: booking._id,
          paymentMethod,
          simulateOutcome: paymentMethod === 'SIMULATED_ONLINE' ? simulateOutcome : 'SUCCESS',
        },
      });
      setPayment(data.payment);
      setBooking(data.booking);
      notify(data.message);
    } catch (err) {
      setError(err.message || 'Payment could not be processed.');
      if (err.data?.payment) setPayment(err.data.payment);
      if (err.data?.booking) setBooking((prev) => ({ ...prev, ...err.data.booking }));
      notify(err.message || 'Payment declined.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center" role="status" aria-live="polite">
        <div className="spinner-border text-secondary" aria-hidden="true" />
        <p className="mt-2 text-muted">Loading payment checkout...</p>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger">{error || 'Booking not found.'}</div>
        <Link to="/my-bookings" className="btn btn-hp-primary">
          Return to My Bookings
        </Link>
      </div>
    );
  }

  const isConfirmed =
    booking.bookingStatus === 'Confirmed' || booking.bookingStatus === 'Completed';

  return (
    <div className="container py-5">
      <div className="row g-4 justify-content-center">
        <div className="col-lg-7">
          <div className="hp-card p-4 p-md-5">
            <div className="alert alert-warning d-flex align-items-start gap-2 mb-4">
              <AlertTriangle size={20} className="flex-shrink-0 mt-1" aria-hidden="true" />
              <div className="small">
                <strong>Academic Simulated Payment Gateway:</strong> For evaluation purposes only.
                Do <strong>not</strong> enter real credit/debit card numbers or CVV codes. No
                financial credentials are stored.
              </div>
            </div>

            {isConfirmed && payment ? (
              <div>
                <div className="d-flex align-items-center gap-2 text-success mb-3">
                  <CheckCircle2 size={28} aria-hidden="true" />
                  <h1 className="h2 font-display fw-bold mb-0">
                    Booking Confirmed
                  </h1>
                </div>
                <p className="text-muted">
                  Your simulated transaction has been recorded and your room reservation is confirmed.
                </p>

                <div className="p-4 rounded-3 bg-light border mb-4">
                  <dl className="row mb-0 small">
                    <dt className="col-sm-5 text-muted">Booking ID</dt>
                    <dd className="col-sm-7 fw-bold">{booking.bookingId}</dd>

                    <dt className="col-sm-5 text-muted">Total Amount</dt>
                    <dd className="col-sm-7 fw-bold">{formatCurrency(payment.amount)}</dd>

                    <dt className="col-sm-5 text-muted">Payment Method</dt>
                    <dd className="col-sm-7 fw-semibold">
                      {payment.paymentMethod === 'CASH'
                        ? 'Cash Payment (Pay at Hotel Desk)'
                        : 'Simulated Online Payment'}
                    </dd>

                    <dt className="col-sm-5 text-muted">Transaction Reference</dt>
                    <dd className="col-sm-7 font-monospace fw-semibold">
                      {payment.transactionReference}
                    </dd>

                    <dt className="col-sm-5 text-muted">Payment Status</dt>
                    <dd className="col-sm-7">
                      <StatusBadge status={booking.paymentStatus} />
                    </dd>

                    <dt className="col-sm-5 text-muted">Booking Status</dt>
                    <dd className="col-sm-7">
                      <StatusBadge status={booking.bookingStatus} />
                    </dd>
                  </dl>
                  <hr />
                  <p className="small text-muted mb-0">{payment.simulationNote}</p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <Link to="/my-bookings" className="btn btn-hp-primary">
                    View My Bookings
                  </Link>
                  <Link to="/dashboard" className="btn btn-hp-outline">
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePaymentSubmit}>
                <h1 className="h2 font-display fw-bold mb-1">Complete Payment</h1>
                <p className="small text-muted mb-4">
                  Choose Cash on Arrival or Simulated Online Checkout to confirm Booking{' '}
                  <strong>{booking.bookingId}</strong>.
                </p>

                {error && (
                  <div className="alert alert-danger" role="alert">
                    {error}
                  </div>
                )}

                <fieldset className="mb-4">
                  <legend className="h6 fw-bold mb-3">Select Payment Method</legend>
                  <div className="d-flex flex-column gap-3">
                    <label
                      htmlFor="pm-online"
                      className={`p-3 rounded-3 border d-flex align-items-start gap-3 ${
                        paymentMethod === 'SIMULATED_ONLINE' ? 'border-dark bg-light' : ''
                      }`}
                      style={{ cursor: 'pointer' }}
                    >
                      <input
                        id="pm-online"
                        type="radio"
                        name="paymentMethod"
                        value="SIMULATED_ONLINE"
                        checked={paymentMethod === 'SIMULATED_ONLINE'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="mt-1"
                      />
                      <div>
                        <div className="fw-bold d-inline-flex align-items-center gap-2">
                          <CreditCard size={18} aria-hidden="true" />
                          <span>Simulated Online Payment</span>
                        </div>
                        <div className="small text-muted">
                          Instant academic gateway simulation (no real card details collected).
                        </div>
                      </div>
                    </label>

                    <label
                      htmlFor="pm-cash"
                      className={`p-3 rounded-3 border d-flex align-items-start gap-3 ${
                        paymentMethod === 'CASH' ? 'border-dark bg-light' : ''
                      }`}
                      style={{ cursor: 'pointer' }}
                    >
                      <input
                        id="pm-cash"
                        type="radio"
                        name="paymentMethod"
                        value="CASH"
                        checked={paymentMethod === 'CASH'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="mt-1"
                      />
                      <div>
                        <div className="fw-bold d-inline-flex align-items-center gap-2">
                          <Banknote size={18} aria-hidden="true" />
                          <span>Cash Payment (Pay at Check-in)</span>
                        </div>
                        <div className="small text-muted">
                          Confirm your reservation now and settle the bill in cash upon arrival.
                        </div>
                      </div>
                    </label>
                  </div>
                </fieldset>

                {paymentMethod === 'SIMULATED_ONLINE' && (
                  <div className="p-3 rounded-3 bg-light border mb-4">
                    <div className="hp-field">
                      <label htmlFor="sim-channel">Simulated Payment Channel</label>
                      <select
                        id="sim-channel"
                        className="hp-select"
                        value={simulatedLabel}
                        onChange={(e) => setSimulatedLabel(e.target.value)}
                      >
                        <option value="Simulated UPI / Demo Card">
                          Simulated UPI / Demo Instrument
                        </option>
                        <option value="Simulated NetBanking">
                          Simulated NetBanking Sandbox
                        </option>
                      </select>
                    </div>
                    <div className="hp-field mb-0">
                      <label htmlFor="sim-outcome">Gateway Simulation Outcome</label>
                      <select
                        id="sim-outcome"
                        className="hp-select"
                        value={simulateOutcome}
                        onChange={(e) => setSimulateOutcome(e.target.value)}
                      >
                        <option value="SUCCESS">Approve Transaction (Success)</option>
                        <option value="FAIL">Simulate Declined Transaction (Test Retry)</option>
                      </select>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || booking.bookingStatus === 'Cancelled'}
                  className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Processing...'
                      : paymentMethod === 'CASH'
                      ? `Confirm Cash Reservation (${formatCurrency(booking.totalAmount)})`
                      : `Pay ${formatCurrency(booking.totalAmount)} (Simulated)`}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Reservation Summary Sidebar */}
        <div className="col-lg-4">
          <div className="hp-card p-4">
            <h2 className="h4 font-display fw-bold mb-3">Reservation Summary</h2>
            <dl className="row small mb-0">
              <dt className="col-5 text-muted">Booking ID</dt>
              <dd className="col-7 fw-bold">{booking.bookingId}</dd>

              <dt className="col-5 text-muted">Room</dt>
              <dd className="col-7">
                {booking.roomId?.roomType} (#{booking.roomId?.roomNumber})
              </dd>

              <dt className="col-5 text-muted">Arrival</dt>
              <dd className="col-7">{formatDisplayDate(booking.checkIn)}</dd>

              <dt className="col-5 text-muted">Departure</dt>
              <dd className="col-7">{formatDisplayDate(booking.checkOut)}</dd>

              <dt className="col-5 text-muted">Nights</dt>
              <dd className="col-7">{booking.numberOfNights}</dd>

              <dt className="col-5 text-muted">Status</dt>
              <dd className="col-7">
                <StatusBadge status={booking.bookingStatus} />
              </dd>
            </dl>
            <hr />
            <div className="d-flex justify-content-between align-items-center">
              <span className="fw-bold">Total Amount</span>
              <span className="fs-4 fw-bold">{formatCurrency(booking.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
