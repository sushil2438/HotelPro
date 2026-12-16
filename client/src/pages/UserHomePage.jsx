import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck,
  CalendarSearch,
  LogOut,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest, resolveAssetUrl } from '../utils/api.js';
import {
  addDaysISO,
  formatCurrency,
  formatDisplayDate,
  todayISO,
} from '../utils/dateUtils.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function UserHomePage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkIn, setCheckIn] = useState(() => addDaysISO(todayISO(), 1));
  const [checkOut, setCheckOut] = useState(() => addDaysISO(todayISO(), 3));
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/api/bookings/my-bookings'),
      apiRequest('/api/rooms?status=Available'),
    ])
      .then(([bookingRes, roomRes]) => {
        if (!active) return;
        setBookings(bookingRes.bookings || []);
        setRooms((roomRes.rooms || []).slice(0, 3));
      })
      .catch(() => {
        if (active) {
          setBookings([]);
          setRooms([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setDateError('Please pick a valid arrival date and a later departure date.');
      return;
    }
    setDateError('');
    navigate(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}`);
  };

  const handleLogout = async () => {
    await logout();
    notify('Logged out successfully.');
    navigate('/');
  };

  const confirmedCount = bookings.filter((b) => b.bookingStatus === 'Confirmed').length;
  const pendingCount = bookings.filter((b) => b.bookingStatus === 'Pending Payment').length;

  return (
    <div className="container py-5">
      {/* Personalized Greeting Banner */}
      <div
        className="rounded-4 p-4 p-md-5 text-white mb-4"
        style={{
          background: 'linear-gradient(125deg, #142130 0%, #243b53 60%, #2f4d6d 100%)',
        }}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="text-uppercase small fw-bold text-warning">
              Customer Dashboard
            </span>
            <h1 className="display-5 font-display fw-bold mb-1">
              Hi, {user?.name}
            </h1>
            <p className="text-white-50 mb-0">
              Manage your reservations, search date-verified rooms, or update your guest profile.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link
              to="/my-bookings"
              className="btn btn-hp-gold d-inline-flex align-items-center gap-2"
            >
              <CalendarCheck size={18} aria-hidden="true" />
              <span>My Bookings</span>
            </Link>
            <Link
              to="/profile"
              className="btn btn-outline-light d-inline-flex align-items-center gap-2"
              style={{ minHeight: 44 }}
            >
              <UserCircle size={18} aria-hidden="true" />
              <span>Profile</span>
            </Link>
            <button
              type="button"
              className="btn btn-outline-light d-inline-flex align-items-center gap-2"
              style={{ minHeight: 44 }}
              onClick={handleLogout}
            >
              <LogOut size={18} aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="row g-3 mb-4">
        <div className="col-sm-4">
          <div className="hp-card p-3">
            <div className="small text-muted">Total Reservations</div>
            <div className="fs-2 fw-bold text-dark">{bookings.length}</div>
          </div>
        </div>
        <div className="col-sm-4">
          <div className="hp-card p-3">
            <div className="small text-muted">Confirmed Stays</div>
            <div className="fs-2 fw-bold text-success">{confirmedCount}</div>
          </div>
        </div>
        <div className="col-sm-4">
          <div className="hp-card p-3">
            <div className="small text-muted">Pending Payment</div>
            <div className="fs-2 fw-bold text-warning-emphasis">{pendingCount}</div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Quick Room Search */}
        <div className="col-lg-5">
          <div className="hp-card p-4 h-100">
            <h2 className="h4 font-display fw-bold mb-2">Plan Your Next Stay</h2>
            <p className="small text-muted mb-3">
              Select arrival and departure dates to view rooms open for your exact schedule.
            </p>
            <search>
              <form onSubmit={handleSearch} noValidate>
                <div className="hp-field">
                  <label htmlFor="uh-checkin">Arrival Date</label>
                  <input
                    id="uh-checkin"
                    type="date"
                    className="hp-input"
                    min={todayISO()}
                    value={checkIn}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckIn(val);
                      if (checkOut && val >= checkOut) {
                        setCheckOut(addDaysISO(val, 1));
                      }
                      setDateError('');
                    }}
                    required
                  />
                </div>
                <div className="hp-field">
                  <label htmlFor="uh-checkout">Departure Date</label>
                  <input
                    id="uh-checkout"
                    type="date"
                    className="hp-input"
                    min={addDaysISO(checkIn || todayISO(), 1)}
                    value={checkOut}
                    onChange={(e) => {
                      setCheckOut(e.target.value);
                      setDateError('');
                    }}
                    required
                  />
                </div>
                {dateError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {dateError}
                  </div>
                )}
                <button
                  type="submit"
                  className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <CalendarSearch size={18} aria-hidden="true" />
                  <span>Search Available Rooms</span>
                </button>
              </form>
            </search>
          </div>
        </div>

        {/* Recent Bookings Snapshot */}
        <div className="col-lg-7">
          <div className="hp-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h4 font-display fw-bold mb-0">Recent Bookings</h2>
              <Link to="/my-bookings" className="btn btn-sm btn-hp-outline">
                View All
              </Link>
            </div>

            {loading ? (
              <p className="text-muted mb-0">Loading your reservations...</p>
            ) : bookings.length === 0 ? (
              <div className="text-center py-4">
                <BedDouble size={36} className="text-muted mb-2" aria-hidden="true" />
                <p className="text-muted mb-3">You have not made any reservations yet.</p>
                <Link to="/rooms" className="btn btn-hp-primary btn-sm">
                  Browse Rooms
                </Link>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {bookings.slice(0, 3).map((b) => (
                  <div
                    key={b._id}
                    className="p-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2"
                  >
                    <div>
                      <div className="fw-bold">
                        {b.roomId?.roomType || 'Room'} •{' '}
                        <span className="text-muted small">{b.bookingId}</span>
                      </div>
                      <div className="small text-muted">
                        {formatDisplayDate(b.checkIn)} → {formatDisplayDate(b.checkOut)} (
                        {b.numberOfNights} {b.numberOfNights === 1 ? 'night' : 'nights'})
                      </div>
                    </div>
                    <div className="text-end d-flex align-items-center gap-2">
                      <strong>{formatCurrency(b.totalAmount)}</strong>
                      <StatusBadge status={b.bookingStatus} />
                      {b.bookingStatus === 'Pending Payment' && (
                        <Link
                          to={`/payment/${b._id}`}
                          className="btn btn-sm btn-hp-gold"
                        >
                          Pay Now
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Featured Rooms Browse Section */}
      <section className="mt-5">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h3 font-display fw-bold mb-0">Room Browsing</h2>
          <Link to="/rooms" className="btn btn-sm btn-hp-primary">
            Check Date Availability
          </Link>
        </div>
        <div className="row g-4">
          {rooms.map((room) => (
            <div key={room._id} className="col-md-4">
              <article className="hp-card h-100 d-flex flex-column">
                <img
                  src={resolveAssetUrl(room.images?.[0] || '/uploads/rooms/standard-queen.jpg')}
                  alt={`${room.roomType} Room ${room.roomNumber}`}
                  className="hp-room-img"
                  loading="lazy"
                />
                <div className="p-3 d-flex flex-column flex-grow-1">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <h3 className="h5 font-display fw-bold mb-0">{room.roomType}</h3>
                    <span className="small text-muted">Room {room.roomNumber}</span>
                  </div>
                  <p className="small text-muted flex-grow-1 mb-3">
                    {room.description.slice(0, 110)}...
                  </p>
                  <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                    <strong>
                      {formatCurrency(room.pricePerNight)}
                      <span className="small fw-normal text-muted"> / night</span>
                    </strong>
                    <Link
                      to={`/rooms?checkIn=${checkIn}&checkOut=${checkOut}`}
                      className="btn btn-sm btn-hp-outline"
                    >
                      Check Dates
                    </Link>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
