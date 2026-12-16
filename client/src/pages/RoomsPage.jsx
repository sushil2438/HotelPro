import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarSearch, CheckCircle2, Info, Users } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../utils/api.js';
import {
  addDaysISO,
  calcNights,
  formatCurrency,
  formatDisplayDate,
  todayISO,
} from '../utils/dateUtils.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ModalDialog from '../components/ModalDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();

  const initialCheckIn = searchParams.get('checkIn') || '';
  const initialCheckOut = searchParams.get('checkOut') || '';
  const initialCapacity = searchParams.get('capacity') || '';

  const [checkIn, setCheckIn] = useState(initialCheckIn || addDaysISO(todayISO(), 1));
  const [checkOut, setCheckOut] = useState(initialCheckOut || addDaysISO(todayISO(), 3));
  const [capacity, setCapacity] = useState(initialCapacity);
  const [roomTypeFilter, setRoomTypeFilter] = useState('ALL');

  const [rooms, setRooms] = useState([]);
  const [availabilityMode, setAvailabilityMode] = useState(
    Boolean(initialCheckIn && initialCheckOut)
  );
  const [searchedDates, setSearchedDates] = useState(
    initialCheckIn && initialCheckOut
      ? { checkIn: initialCheckIn, checkOut: initialCheckOut }
      : null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Booking Confirmation Dialog state (Step 7 & 8)
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const loadAllRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/rooms?status=Available');
      setRooms(data.rooms || []);
      setAvailabilityMode(false);
    } catch (err) {
      setError(err.message || 'Unable to load hotel rooms.');
    } finally {
      setLoading(false);
    }
  }, []);

  const searchAvailability = useCallback(
    async (inDate, outDate, minCap = '') => {
      if (!inDate || !outDate) {
        setError('Please select both arrival and departure dates.');
        return;
      }
      if (outDate <= inDate) {
        setError('Departure date must be strictly after arrival date.');
        return;
      }

      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          checkIn: inDate,
          checkOut: outDate,
        });
        if (minCap) params.set('capacity', minCap);

        const data = await apiRequest(`/api/rooms/available?${params.toString()}`);
        setRooms(data.rooms || []);
        setAvailabilityMode(true);
        setSearchedDates({ checkIn: data.checkIn, checkOut: data.checkOut });
      } catch (err) {
        setError(err.message || 'Failed to check room availability.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialCheckIn && initialCheckOut) {
      searchAvailability(initialCheckIn, initialCheckOut, initialCapacity);
    } else {
      loadAllRooms();
    }
  }, [initialCheckIn, initialCheckOut, initialCapacity, loadAllRooms, searchAvailability]);

  const roomTypes = useMemo(() => {
    const types = new Set(rooms.map((r) => r.roomType));
    return ['ALL', ...Array.from(types)];
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (roomTypeFilter !== 'ALL' && r.roomType !== roomTypeFilter) return false;
      if (capacity && r.capacity < Number(capacity)) return false;
      return true;
    });
  }, [rooms, roomTypeFilter, capacity]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setError('Departure date must be after arrival date.');
      return;
    }
    const nextParams = { checkIn, checkOut };
    if (capacity) nextParams.capacity = capacity;
    setSearchParams(nextParams);
    searchAvailability(checkIn, checkOut, capacity);
  };

  const handleSelectRoom = (room) => {
    if (!availabilityMode || !searchedDates) {
      if (checkIn && checkOut && checkOut > checkIn) {
        const nextParams = { checkIn, checkOut };
        if (capacity) nextParams.capacity = capacity;
        setSearchParams(nextParams);
        searchAvailability(checkIn, checkOut, capacity);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        document.getElementById('rooms-checkin')?.focus();
      }
      return;
    }
    if (!user) {
      notify('Please sign in as a customer to complete your booking.', 'error');
      navigate('/login', {
        state: {
          from: {
            pathname: `/rooms`,
            search: `?checkIn=${searchedDates.checkIn}&checkOut=${searchedDates.checkOut}`,
          },
        },
      });
      return;
    }
    if (user.role === 'ADMIN') {
      notify('Administrator accounts cannot book customer rooms. Use a customer account.', 'error');
      return;
    }
    setSelectedRoom(room);
  };

  const handleConfirmAndPay = async () => {
    if (!selectedRoom || !searchedDates) return;
    setBookingSubmitting(true);
    try {
      const data = await apiRequest('/api/bookings', {
        method: 'POST',
        body: {
          roomId: selectedRoom._id,
          checkIn: searchedDates.checkIn,
          checkOut: searchedDates.checkOut,
        },
      });
      setSelectedRoom(null);
      notify('Reservation held! Complete payment to confirm your booking.');
      navigate(`/payment/${data.booking._id}`);
    } catch (err) {
      notify(err.message || 'Could not create booking.', 'error');
      if (err.status === 409) {
        setSelectedRoom(null);
        searchAvailability(searchedDates.checkIn, searchedDates.checkOut, capacity);
      }
    } finally {
      setBookingSubmitting(false);
    }
  };

  const nights = searchedDates ? calcNights(searchedDates.checkIn, searchedDates.checkOut) : 0;

  return (
    <div className="container py-5">
      <div className="mb-4">
        <span className="text-uppercase small fw-bold text-warning-emphasis">
          Date-Verified Reservations
        </span>
        <h1 className="display-5 font-display fw-bold mb-1">Browse & Book Rooms</h1>
        <p className="text-muted mb-0">
          Step 1–3: Choose your arrival and departure dates, then search live room availability.
        </p>
      </div>

      {/* Date Selection Form */}
      <div className="hp-card p-4 mb-4">
        <search>
          <form onSubmit={handleSearchSubmit} noValidate>
            <div className="row g-3 align-items-end">
              <div className="col-sm-6 col-lg-3">
                <div className="hp-field mb-0">
                  <label htmlFor="rooms-checkin">Arrival Date</label>
                  <input
                    id="rooms-checkin"
                    name="checkIn"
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
                    }}
                    required
                  />
                </div>
              </div>

              <div className="col-sm-6 col-lg-3">
                <div className="hp-field mb-0">
                  <label htmlFor="rooms-checkout">Departure Date</label>
                  <input
                    id="rooms-checkout"
                    name="checkOut"
                    type="date"
                    className="hp-input"
                    min={addDaysISO(checkIn || todayISO(), 1)}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="col-sm-6 col-lg-2">
                <div className="hp-field mb-0">
                  <label htmlFor="rooms-capacity">Min Guests</label>
                  <select
                    id="rooms-capacity"
                    className="hp-select"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                  >
                    <option value="">Any</option>
                    <option value="1">1+ Guest</option>
                    <option value="2">2+ Guests</option>
                    <option value="3">3+ Guests</option>
                    <option value="4">4+ Guests</option>
                  </select>
                </div>
              </div>

              <div className="col-sm-6 col-lg-2">
                <div className="hp-field mb-0">
                  <label htmlFor="rooms-type">Room Type</label>
                  <select
                    id="rooms-type"
                    className="hp-select"
                    value={roomTypeFilter}
                    onChange={(e) => setRoomTypeFilter(e.target.value)}
                  >
                    {roomTypes.map((type) => (
                      <option key={type} value={type}>
                        {type === 'ALL' ? 'All Categories' : type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="col-lg-2">
                <button
                  type="submit"
                  className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
                  style={{ minHeight: 48 }}
                >
                  <CalendarSearch size={18} aria-hidden="true" />
                  <span>Search Available Rooms</span>
                </button>
              </div>
            </div>
          </form>
        </search>
      </div>

      {/* Availability Status Banner */}
      {availabilityMode && searchedDates ? (
        <div className="alert alert-success d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-2">
            <CheckCircle2 size={20} aria-hidden="true" />
            <span>
              Showing rooms available from{' '}
              <strong>{formatDisplayDate(searchedDates.checkIn)}</strong> to{' '}
              <strong>{formatDisplayDate(searchedDates.checkOut)}</strong> ({nights}{' '}
              {nights === 1 ? 'night' : 'nights'}).
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-success"
            onClick={() => {
              setSearchParams({});
              loadAllRooms();
            }}
          >
            Reset Dates
          </button>
        </div>
      ) : (
        <div className="alert alert-info d-flex align-items-center gap-2">
          <Info size={20} aria-hidden="true" />
          <span>
            Browsing room catalog. Click <strong>Search Available Rooms</strong> above to check
            date-based inventory and unlock booking.
          </span>
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {/* Rooms Grid */}
      {loading ? (
        <div className="p-5 text-center hp-card" role="status" aria-live="polite">
          <div className="spinner-border text-secondary" aria-hidden="true" />
          <p className="mt-2 mb-0 text-muted">Checking room availability...</p>
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="hp-card p-5 text-center">
          <h2 className="h4 font-display fw-bold mb-2">No Rooms Available for Selected Criteria</h2>
          <p className="text-muted mb-3">
            Try choosing different travel dates or broadening your guest/category filters.
          </p>
          <button
            type="button"
            className="btn btn-hp-outline"
            onClick={() => {
              setRoomTypeFilter('ALL');
              setCapacity('');
              loadAllRooms();
            }}
          >
            Show All Catalog Rooms
          </button>
        </div>
      ) : (
        <div className="row g-4">
          {filteredRooms.map((room) => (
            <div key={room._id} className="col-md-6 col-lg-4">
              <article className="hp-card h-100 d-flex flex-column">
                <img
                  src={resolveAssetUrl(room.images?.[0] || '/uploads/rooms/standard-queen.jpg')}
                  alt={`${room.roomType} — Room ${room.roomNumber}`}
                  className="hp-room-img"
                  loading="lazy"
                />
                <div className="p-4 d-flex flex-column flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <span className="small text-muted d-block">
                        Room {room.roomNumber}
                      </span>
                      <h2 className="h4 font-display fw-bold mb-0">{room.roomType}</h2>
                    </div>
                    <StatusBadge status={room.status} />
                  </div>

                  <div className="small text-muted d-inline-flex align-items-center gap-1 mb-2">
                    <Users size={15} aria-hidden="true" />
                    <span>Maximum capacity: {room.capacity} Guests</span>
                  </div>

                  <p className="small text-muted mb-3">{room.description}</p>

                  {room.amenities?.length > 0 && (
                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {room.amenities.slice(0, 5).map((item) => (
                        <span key={item} className="hp-amenity-chip">
                          {item}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center gap-2">
                    <div>
                      <div className="fs-5 fw-bold text-dark">
                        {formatCurrency(room.pricePerNight)}
                        <span className="small fw-normal text-muted"> / night</span>
                      </div>
                      {availabilityMode && nights > 0 && (
                        <div className="small fw-semibold text-success">
                          Total ({nights} {nights === 1 ? 'night' : 'nights'}):{' '}
                          {formatCurrency(room.estimatedTotal || room.pricePerNight * nights)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`btn ${
                        availabilityMode ? 'btn-hp-primary' : 'btn-hp-outline'
                      } btn-sm`}
                      onClick={() => handleSelectRoom(room)}
                    >
                      {availabilityMode ? 'Select & Book' : 'Check Dates'}
                    </button>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      )}

      {/* Step 7 & 8: Booking Confirmation Dialog */}
      <ModalDialog
        open={Boolean(selectedRoom)}
        onClose={() => setSelectedRoom(null)}
        title="Confirm Booking Summary"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setSelectedRoom(null)}
            >
              Change Room
            </button>
            <button
              type="button"
              className="btn btn-hp-primary"
              disabled={bookingSubmitting}
              onClick={handleConfirmAndPay}
            >
              {bookingSubmitting ? 'Creating Reservation...' : 'Proceed to Payment'}
            </button>
          </>
        }
      >
        {selectedRoom && searchedDates && (
          <div>
            <div className="d-flex gap-3 align-items-center mb-3 p-3 rounded-3 bg-light border">
              <img
                src={resolveAssetUrl(selectedRoom.images?.[0] || '/uploads/rooms/standard-queen.jpg')}
                alt={selectedRoom.roomType}
                style={{ width: 92, height: 68, objectFit: 'cover', borderRadius: 8 }}
              />
              <div>
                <div className="fw-bold fs-5 font-display">{selectedRoom.roomType}</div>
                <div className="small text-muted">
                  Room {selectedRoom.roomNumber} • Up to {selectedRoom.capacity} Guests
                </div>
              </div>
            </div>

            <dl className="row mb-3 small">
              <dt className="col-5 text-muted">Guest Name</dt>
              <dd className="col-7 fw-semibold">{user?.name}</dd>

              <dt className="col-5 text-muted">Guest Phone</dt>
              <dd className="col-7 fw-semibold">{user?.phone}</dd>

              <dt className="col-5 text-muted">Arrival Date</dt>
              <dd className="col-7 fw-semibold">
                {formatDisplayDate(searchedDates.checkIn)}
              </dd>

              <dt className="col-5 text-muted">Departure Date</dt>
              <dd className="col-7 fw-semibold">
                {formatDisplayDate(searchedDates.checkOut)}
              </dd>

              <dt className="col-5 text-muted">Duration</dt>
              <dd className="col-7 fw-semibold">
                {nights} {nights === 1 ? 'Night' : 'Nights'} ×{' '}
                {formatCurrency(selectedRoom.pricePerNight)}
              </dd>
            </dl>

            <div className="p-3 rounded-3 bg-warning-subtle border border-warning d-flex justify-content-between align-items-center mb-3">
              <span className="fw-bold">Total Booking Amount</span>
              <span className="fs-4 fw-bold">
                {formatCurrency(selectedRoom.pricePerNight * nights)}
              </span>
            </div>

            <p className="small text-muted mb-0">
              Your booking will be created in <strong>Pending Payment</strong> status and confirmed
              immediately after completing simulated online payment or selecting Cash on Arrival.
            </p>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
