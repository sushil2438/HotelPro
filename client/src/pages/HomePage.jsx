import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Coffee,
  ConciergeBell,
  ShieldCheck,
  Sparkles,
  Users,
  Waves,
  Wifi,
} from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../utils/api.js';
import { addDaysISO, formatCurrency, todayISO } from '../utils/dateUtils.js';
import RoomCarousel from '../components/RoomCarousel.jsx';

const FACILITIES = [
  {
    icon: Wifi,
    title: 'Fiber Gigabit Wi-Fi',
    desc: 'Dedicated high-bandwidth connectivity across every suite, lounge, and business alcove.',
  },
  {
    icon: Coffee,
    title: 'Artisanal Dining & Lounge',
    desc: 'Complimentary morning espresso bar, curated regional breakfast, and 24-hour room dining.',
  },
  {
    icon: Waves,
    title: 'Wellness & Rooftop Pool',
    desc: 'Temperature-controlled infinity pool, sauna, and sunrise fitness studio open daily.',
  },
  {
    icon: ConciergeBell,
    title: '24/7 Concierge Desk',
    desc: 'Airport transfers, bespoke local itineraries, and seamless contactless check-in.',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [checkIn, setCheckIn] = useState(() => addDaysISO(todayISO(), 1));
  const [checkOut, setCheckOut] = useState(() => addDaysISO(todayISO(), 3));
  const [guests, setGuests] = useState('2');
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/rooms')
      .then((data) => {
        if (active) setRooms(data.rooms || []);
      })
      .catch(() => {
        if (active) setRooms([]);
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      if (!map.has(room.roomType)) {
        map.set(room.roomType, {
          roomType: room.roomType,
          minPrice: room.pricePerNight,
          maxCapacity: room.capacity,
          image: resolveAssetUrl(room.images?.[0] || '/uploads/rooms/standard-queen.jpg'),
          description: room.description,
          count: 1,
        });
      } else {
        const entry = map.get(room.roomType);
        entry.minPrice = Math.min(entry.minPrice, room.pricePerNight);
        entry.maxCapacity = Math.max(entry.maxCapacity, room.capacity);
        entry.count += 1;
      }
    }
    return Array.from(map.values());
  }, [rooms]);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (!checkIn || !checkOut) {
      setDateError('Please select both arrival and departure dates.');
      return;
    }
    if (checkOut <= checkIn) {
      setDateError('Departure date must be after arrival date.');
      return;
    }
    setDateError('');
    navigate(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}&capacity=${guests}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section
        className="hp-hero"
        style={{
          backgroundImage:
            "linear-gradient(125deg, rgba(13, 22, 33, 0.9) 0%, rgba(20, 33, 48, 0.78) 55%, rgba(20, 33, 48, 0.62) 100%), url('/uploads/rooms/executive-suite.jpg')",
        }}
      >
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-7">
              <div className="hp-hero-eyebrow">
                <Sparkles size={15} aria-hidden="true" />
                <span>Curated Boutique Hospitality</span>
              </div>
              <h1 className="display-3 font-display fw-bold text-white mb-3">
                Restful Stays, Effortless Reservations.
              </h1>
              <p className="lead text-white-50 mb-4" style={{ maxWidth: '54ch' }}>
                Discover tailored rooms and executive suites with real-time date-based
                availability, transparent nightly rates, and instant booking confirmation.
              </p>
              <div className="d-flex flex-wrap gap-3">
                <Link
                  to="/rooms"
                  className="btn btn-hp-gold d-inline-flex align-items-center gap-2"
                >
                  <span>Explore Available Rooms</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link
                  to="/register"
                  className="btn btn-outline-light d-inline-flex align-items-center"
                  style={{ minHeight: 44 }}
                >
                  Create Guest Account
                </Link>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="hp-search-panel">
                <h2 className="h4 font-display fw-bold mb-1">Check Room Availability</h2>
                <p className="small text-muted mb-3">
                  Select your stay dates to verify live room inventory.
                </p>
                <search>
                  <form onSubmit={handleQuickSearch} noValidate>
                    <div className="hp-field">
                      <label htmlFor="hero-checkin">Arrival Date</label>
                      <input
                        id="hero-checkin"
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
                      <label htmlFor="hero-checkout">Departure Date</label>
                      <input
                        id="hero-checkout"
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
                    <div className="hp-field">
                      <label htmlFor="hero-guests">Guests</label>
                      <select
                        id="hero-guests"
                        className="hp-select"
                        value={guests}
                        onChange={(e) => setGuests(e.target.value)}
                      >
                        <option value="1">1 Guest</option>
                        <option value="2">2 Guests</option>
                        <option value="3">3 Guests</option>
                        <option value="4">4 Guests</option>
                      </select>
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
                      <Calendar size={18} aria-hidden="true" />
                      <span>Search Available Rooms</span>
                    </button>
                  </form>
                </search>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Room Carousel */}
      <section className="py-5">
        <div className="container">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <span className="text-uppercase small fw-bold text-warning-emphasis">
                Signature Collection
              </span>
              <h2 className="display-6 font-display fw-bold mb-0">
                Inside HotelPro Suites
              </h2>
            </div>
            <Link to="/rooms" className="btn btn-hp-outline btn-sm">
              View All Rooms
            </Link>
          </div>

          {loadingRooms ? (
            <div className="p-5 text-center hp-card">
              <div className="spinner-border text-secondary" aria-hidden="true" />
              <p className="mt-2 mb-0 text-muted">Loading suite gallery...</p>
            </div>
          ) : (
            <RoomCarousel rooms={rooms} />
          )}
        </div>
      </section>

      {/* Room Categories */}
      <section className="py-5 bg-white border-top border-bottom">
        <div className="container">
          <div className="text-center mb-5">
            <span className="text-uppercase small fw-bold text-warning-emphasis">
              Accommodations
            </span>
            <h2 className="display-6 font-display fw-bold">Room Categories</h2>
            <p className="text-muted mx-auto" style={{ maxWidth: '58ch' }}>
              Every category is maintained with live availability tracking to prevent double-booking
              and ensure seamless check-in.
            </p>
          </div>

          <div className="row g-4">
            {categories.map((cat) => (
              <div key={cat.roomType} className="col-md-6 col-lg-3">
                <article className="hp-card h-100 d-flex flex-column">
                  <img
                    src={cat.image}
                    alt={cat.roomType}
                    className="hp-room-img"
                    loading="lazy"
                  />
                  <div className="p-3 d-flex flex-column flex-grow-1">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <h3 className="h5 font-display fw-bold mb-0">{cat.roomType}</h3>
                      <span className="badge text-bg-light border">
                        {cat.count} {cat.count === 1 ? 'Suite' : 'Rooms'}
                      </span>
                    </div>
                    <p className="small text-muted flex-grow-1 mb-3">
                      {cat.description.slice(0, 105)}...
                    </p>
                    <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                      <div>
                        <span className="small text-muted d-block">Starting from</span>
                        <strong>{formatCurrency(cat.minPrice)}</strong>
                        <span className="small text-muted"> / night</span>
                      </div>
                      <span className="small text-muted d-inline-flex align-items-center gap-1">
                        <Users size={14} aria-hidden="true" />
                        Up to {cat.maxCapacity}
                      </span>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About & Facilities */}
      <section className="py-5">
        <div className="container">
          <div className="row g-5 align-items-center">
            <div className="col-lg-5">
              <span className="text-uppercase small fw-bold text-warning-emphasis">
                About HotelPro
              </span>
              <h2 className="display-6 font-display fw-bold mb-3">
                Modern Hospitality Backed by Precision Operations
              </h2>
              <p className="text-muted">
                HotelPro unites attentive boutique service with transparent reservation engineering.
                Guests browse verified room inventory by exact travel dates, review upfront stay
                totals, complete simulated checkout, and manage upcoming trips from one personal
                dashboard.
              </p>
              <div className="d-flex align-items-center gap-2 p-3 rounded-3 bg-white border">
                <ShieldCheck size={24} className="text-success flex-shrink-0" aria-hidden="true" />
                <span className="small">
                  Date-overlap protection guarantees no room is double-booked across confirmed stays.
                </span>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="row g-3">
                {FACILITIES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="col-sm-6">
                      <div className="hp-card p-4 h-100">
                        <div
                          className="d-inline-grid place-items-center rounded-3 mb-3 p-2"
                          style={{ backgroundColor: 'var(--hp-gold-soft)', color: 'var(--hp-navy)' }}
                        >
                          <Icon size={22} aria-hidden="true" />
                        </div>
                        <h3 className="h5 fw-bold mb-2">{item.title}</h3>
                        <p className="small text-muted mb-0">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
