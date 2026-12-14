import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX2, CreditCard, Info } from 'lucide-react';
import { apiRequest } from '../utils/api.js';
import {
  formatCurrency,
  formatDisplayDate,
  todayISO,
} from '../utils/dateUtils.js';
import { useToast } from '../context/ToastContext.jsx';
import ModalDialog from '../components/ModalDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function MyBookingsPage() {
  const { notify } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/bookings/my-bookings');
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message || 'Unable to load your booking history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const isEligibleForCancellation = (booking) => {
    if (booking.bookingStatus === 'Cancelled' || booking.bookingStatus === 'Completed') {
      return false;
    }
    const checkOutISO = String(booking.checkOut).slice(0, 10);
    return checkOutISO > todayISO();
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const data = await apiRequest(`/api/bookings/${cancelTarget._id}/cancel`, {
        method: 'PATCH',
        body: { reason: cancelReason.trim() || 'Cancelled by guest' },
      });
      notify(data.message || 'Booking cancelled successfully.');
      setCancelTarget(null);
      setCancelReason('');
      await loadBookings();
    } catch (err) {
      notify(err.message || 'Unable to cancel booking.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <span className="text-uppercase small fw-bold text-warning-emphasis">
            Reservation History
          </span>
          <h1 className="display-5 font-display fw-bold mb-1">My Bookings</h1>
          <p className="text-muted mb-0">
            Track your room reservations, payment receipts, and manage cancellations.
          </p>
        </div>
        <Link to="/rooms" className="btn btn-hp-primary">
          Book Another Room
        </Link>
      </div>

      {/* Clear Cancellation Policy */}
      <div className="alert alert-light border d-flex align-items-start gap-2 mb-4">
        <Info size={20} className="text-primary flex-shrink-0 mt-1" aria-hidden="true" />
        <div className="small">
          <strong>Cancellation Policy:</strong> Bookings in <em>Pending Payment</em> or{' '}
          <em>Confirmed</em> status may be cancelled free of charge anytime prior to your
          departure date. Cancelled paid reservations are automatically marked as{' '}
          <strong>Refunded</strong>. Already cancelled or completed stays cannot be cancelled.
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="hp-card p-5 text-center" role="status" aria-live="polite">
          <div className="spinner-border text-secondary" aria-hidden="true" />
          <p className="mt-2 mb-0 text-muted">Loading booking history...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="hp-card p-5 text-center">
          <h2 className="h4 font-display fw-bold mb-2">No Bookings Yet</h2>
          <p className="text-muted mb-3">
            Select travel dates to find an available room and create your first booking.
          </p>
          <Link to="/rooms" className="btn btn-hp-primary">
            Search Available Rooms
          </Link>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="my-bookings-caption"
          className="hp-table-wrapper"
        >
          <table className="hp-table">
            <caption id="my-bookings-caption" className="visually-hidden">
              Your HotelPro booking history
            </caption>
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Room Type</th>
                <th>Arrival</th>
                <th>Departure</th>
                <th>Total</th>
                <th>Phone</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const canCancel = isEligibleForCancellation(b);
                return (
                  <tr key={b._id}>
                    <th scope="row" className="font-monospace">
                      {b.bookingId}
                    </th>
                    <td data-label="Room Type">
                      <div className="fw-semibold">{b.roomId?.roomType || 'Room'}</div>
                      <small className="text-muted">Room {b.roomId?.roomNumber || '—'}</small>
                    </td>
                    <td data-label="Arrival">{formatDisplayDate(b.checkIn)}</td>
                    <td data-label="Departure">{formatDisplayDate(b.checkOut)}</td>
                    <td data-label="Total" className="fw-bold">
                      {formatCurrency(b.totalAmount)}
                    </td>
                    <td data-label="Phone">{b.customerId?.phone || '—'}</td>
                    <td data-label="Payment">
                      <StatusBadge status={b.paymentStatus} />
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={b.bookingStatus} />
                    </td>
                    <td data-label="Actions">
                      <div className="d-flex flex-wrap gap-2">
                        {b.bookingStatus === 'Pending Payment' && (
                          <Link
                            to={`/payment/${b._id}`}
                            className="btn btn-sm btn-hp-gold d-inline-flex align-items-center gap-1"
                          >
                            <CreditCard size={14} aria-hidden="true" />
                            <span>Pay</span>
                          </Link>
                        )}
                        {canCancel ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                            onClick={() => {
                              setCancelTarget(b);
                              setCancelReason('');
                            }}
                          >
                            <CalendarX2 size={14} aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        ) : (
                          <span className="small text-muted">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirmation Dialog before Cancellation (Safe action autofocused) */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Confirm Booking Cancellation"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              autoFocus
              onClick={() => setCancelTarget(null)}
            >
              Keep Booking
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={cancelling}
              onClick={handleConfirmCancel}
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </>
        }
      >
        {cancelTarget && (
          <div>
            <p className="mb-3">
              Are you sure you want to cancel reservation{' '}
              <strong className="font-monospace">{cancelTarget.bookingId}</strong> for{' '}
              <strong>{cancelTarget.roomId?.roomType}</strong> (
              {formatDisplayDate(cancelTarget.checkIn)} –{' '}
              {formatDisplayDate(cancelTarget.checkOut)})?
            </p>
            <div className="hp-field mb-0">
              <label htmlFor="cancel-reason">Cancellation Reason (optional)</label>
              <input
                id="cancel-reason"
                type="text"
                className="hp-input"
                maxLength={250}
                placeholder="e.g., Change in travel plans"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
