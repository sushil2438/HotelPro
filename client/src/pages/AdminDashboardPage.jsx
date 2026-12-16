import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BedDouble,
  CalendarCheck,
  Edit3,
  Eye,
  PlusCircle,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../utils/api.js';
import { formatCurrency, formatDisplayDate } from '../utils/dateUtils.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ModalDialog from '../components/ModalDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const TABS = [
  { id: 'bookings', label: 'All Bookings', icon: CalendarCheck },
  { id: 'rooms', label: 'All Rooms', icon: BedDouble },
  { id: 'add-room', label: 'Add Room', icon: PlusCircle },
  { id: 'users', label: 'All Users', icon: Users },
];

const COMMON_AMENITIES = [
  'High-Speed Wi-Fi',
  'Smart 4K TV',
  'Rainfall Shower',
  'Climate Control',
  'Espresso Maker',
  'In-Room Safe',
  'Private Balcony',
  'Work Desk',
  'Complimentary Breakfast',
  '24/7 Room Service',
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState('bookings');
  const tabRefs = useRef([]);

  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');

  // Modals
  const [bookingDetail, setBookingDetail] = useState(null);
  const [roomDetail, setRoomDetail] = useState(null);
  const [editRoomTarget, setEditRoomTarget] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editFiles, setEditFiles] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteRoomTarget, setDeleteRoomTarget] = useState(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const [userDetail, setUserDetail] = useState(null);

  // Add Room Form
  const [newRoom, setNewRoom] = useState({
    roomNumber: '',
    roomType: 'Deluxe King',
    description: '',
    pricePerNight: '',
    capacity: '2',
    amenities: ['High-Speed Wi-Fi', 'Smart 4K TV', 'Climate Control'],
    customAmenities: '',
    status: 'Available',
  });
  const [newRoomFiles, setNewRoomFiles] = useState([]);
  const [addingRoom, setAddingRoom] = useState(false);
  const [addRoomSubmitted, setAddRoomSubmitted] = useState(false);
  const [addRoomError, setAddRoomError] = useState('');
  const fileInputRef = useRef(null);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, bookingsRes, roomsRes, usersRes] = await Promise.all([
        apiRequest('/api/dashboard/stats'),
        apiRequest('/api/bookings'),
        apiRequest('/api/rooms'),
        apiRequest('/api/users?role=CUSTOMER'),
      ]);
      setStats(statsRes.stats);
      setBookings(bookingsRes.bookings || []);
      setRooms(roomsRes.rooms || []);
      setUsers(usersRes.users || []);
    } catch (err) {
      notify(err.message || 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  // Filtered bookings
  const visibleBookings = bookings.filter((b) => {
    if (bookingStatusFilter !== 'ALL' && b.bookingStatus !== bookingStatusFilter) {
      return false;
    }
    if (bookingSearch.trim()) {
      const term = bookingSearch.trim().toLowerCase();
      const hay = [
        b.bookingId,
        b.customerId?.name,
        b.customerId?.phone,
        b.customerId?.email,
        b.roomId?.roomType,
        b.roomId?.roomNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(term);
    }
    return true;
  });

  // Filtered users
  const visibleUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const term = userSearch.trim().toLowerCase();
    return (
      u.name?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.phone?.toLowerCase().includes(term)
    );
  });

  const handleBookingStatusChange = async (bookingId, bookingStatus) => {
    try {
      const data = await apiRequest(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: { bookingStatus },
      });
      notify(data.message);
      setBookingDetail(data.booking);
      await fetchAllData();
    } catch (err) {
      notify(err.message || 'Could not update booking status.', 'error');
    }
  };

  const openEditRoom = (room) => {
    setEditRoomTarget(room);
    setEditForm({
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      description: room.description,
      pricePerNight: String(room.pricePerNight),
      capacity: String(room.capacity),
      amenities: (room.amenities || []).join(', '),
      status: room.status,
      existingImages: room.images || [],
    });
    setEditFiles([]);
  };

  const handleSaveRoomEdit = async (e) => {
    e.preventDefault();
    if (!editRoomTarget || !editForm) return;
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append('roomNumber', editForm.roomNumber.trim());
      fd.append('roomType', editForm.roomType.trim());
      fd.append('description', editForm.description.trim());
      fd.append('pricePerNight', editForm.pricePerNight);
      fd.append('capacity', editForm.capacity);
      fd.append('amenities', editForm.amenities);
      fd.append('status', editForm.status);
      fd.append('existingImages', JSON.stringify(editForm.existingImages));
      for (const file of editFiles) {
        fd.append('images', file);
      }

      const data = await apiRequest(`/api/rooms/${editRoomTarget._id}`, {
        method: 'PUT',
        body: fd,
      });
      notify(data.message || 'Room updated.');
      setEditRoomTarget(null);
      await fetchAllData();
    } catch (err) {
      notify(err.message || 'Failed to update room.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteRoomTarget) return;
    setDeletingRoom(true);
    try {
      const data = await apiRequest(`/api/rooms/${deleteRoomTarget._id}`, {
        method: 'DELETE',
      });
      notify(data.message);
      setDeleteRoomTarget(null);
      await fetchAllData();
    } catch (err) {
      notify(err.message || 'Unable to delete room.', 'error');
    } finally {
      setDeletingRoom(false);
    }
  };

  const toggleAmenity = (amenity) => {
    setNewRoom((prev) => {
      const exists = prev.amenities.includes(amenity);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== amenity)
          : [...prev.amenities, amenity],
      };
    });
  };

  const handleAddRoomSubmit = async (e) => {
    e.preventDefault();
    setAddRoomError('');
    setAddRoomSubmitted(true);
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      form.reportValidity();
      return;
    }

    if (newRoomFiles.length === 0) {
      setAddRoomError('Please select at least one room photograph (JPG, PNG, or WebP).');
      return;
    }

    const extraAmenities = newRoom.customAmenities
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allAmenities = [...new Set([...newRoom.amenities, ...extraAmenities])];

    setAddingRoom(true);
    try {
      const fd = new FormData();
      fd.append('roomNumber', newRoom.roomNumber.trim());
      fd.append('roomType', newRoom.roomType.trim());
      fd.append('description', newRoom.description.trim());
      fd.append('pricePerNight', newRoom.pricePerNight);
      fd.append('capacity', newRoom.capacity);
      fd.append('amenities', JSON.stringify(allAmenities));
      fd.append('status', newRoom.status);
      for (const file of newRoomFiles) {
        fd.append('images', file);
      }

      const data = await apiRequest('/api/rooms', {
        method: 'POST',
        body: fd,
      });

      notify(data.message || 'Room registered successfully.');
      setNewRoom({
        roomNumber: '',
        roomType: 'Deluxe King',
        description: '',
        pricePerNight: '',
        capacity: '2',
        amenities: ['High-Speed Wi-Fi', 'Smart 4K TV', 'Climate Control'],
        customAmenities: '',
        status: 'Available',
      });
      setNewRoomFiles([]);
      setAddRoomSubmitted(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchAllData();
      setActiveTab('rooms');
    } catch (err) {
      setAddRoomError(err.message || 'Failed to add room.');
      notify(err.message || 'Failed to add room.', 'error');
    } finally {
      setAddingRoom(false);
    }
  };

  const handleOpenUserDetail = async (custId) => {
    try {
      const data = await apiRequest(`/api/users/${custId}`);
      setUserDetail(data);
    } catch (err) {
      notify(err.message || 'Unable to load customer profile.', 'error');
    }
  };

  const handleToggleUserStatus = async (targetUser) => {
    const nextStatus = targetUser.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const data = await apiRequest(`/api/users/${targetUser._id}/status`, {
        method: 'PATCH',
        body: { accountStatus: nextStatus },
      });
      notify(data.message);
      await fetchAllData();
    } catch (err) {
      notify(err.message || 'Could not update user status.', 'error');
    }
  };

  return (
    <div className="container py-5">
      {/* Gradient Admin Header */}
      <div
        className="rounded-4 p-4 text-white mb-4 shadow-sm"
        style={{
          background: 'linear-gradient(125deg, #0d1621 0%, #1b344f 58%, #284b6e 100%)',
        }}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="text-uppercase small fw-bold text-warning">
              Hotel Operations Console
            </span>
            <h1 className="display-5 font-display fw-bold mb-1">
              Welcome, {user?.name}
            </h1>
            <p className="text-white-50 mb-0">
              Monitor live bookings, manage room inventory, and oversee registered customers.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline-light btn-sm"
            onClick={fetchAllData}
          >
            Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Dashboard Cards */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="hp-card p-3 h-100">
            <div className="small text-muted">Total Bookings</div>
            <div className="fs-2 fw-bold">{stats?.totalBookings ?? '—'}</div>
            <div className="small text-success">
              {stats?.confirmedBookings ?? 0} Confirmed
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="hp-card p-3 h-100">
            <div className="small text-muted">Room Inventory</div>
            <div className="fs-2 fw-bold">{stats?.totalRooms ?? '—'}</div>
            <div className="small text-primary">
              {stats?.availableRooms ?? 0} Available Status
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="hp-card p-3 h-100">
            <div className="small text-muted">Registered Customers</div>
            <div className="fs-2 fw-bold">{stats?.totalCustomers ?? '—'}</div>
            <div className="small text-muted">Active Guest Profiles</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="hp-card p-3 h-100">
            <div className="small text-muted">Simulated Revenue</div>
            <div className="fs-2 fw-bold">
              {stats ? formatCurrency(stats.simulatedRevenueCollected) : '—'}
            </div>
            <div className="small text-warning-emphasis">
              {stats?.pendingPayments ?? 0} Pending Payment
            </div>
          </div>
        </div>
      </div>

      {/* Accessible Single-Row Tablist */}
      <div className="hp-card p-3 p-md-4">
        <div
          className="hp-tablist mb-4"
          role="tablist"
          aria-label="Admin Dashboard Sections"
        >
          {TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className="hp-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: ALL BOOKINGS */}
        <div
          role="tabpanel"
          aria-labelledby="tab-bookings"
          hidden={activeTab !== 'bookings'}
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h2 className="h4 font-display fw-bold mb-0">All Customer Bookings</h2>
            <search className="d-flex flex-wrap gap-2">
              <div className="input-group" style={{ minWidth: 250 }}>
                <span className="input-group-text bg-white">
                  <Search size={16} aria-hidden="true" />
                </span>
                <input
                  type="search"
                  className="form-control"
                  aria-label="Search bookings by ID, customer name, phone, or room"
                  placeholder="Search ID, guest, phone..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                />
              </div>
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: 170 }}
                aria-label="Filter bookings by status"
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Pending Payment">Pending Payment</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </search>
          </div>

          {loading ? (
            <p className="text-muted">Loading bookings...</p>
          ) : visibleBookings.length === 0 ? (
            <div className="p-4 text-center text-muted border rounded-3">
              No bookings match your current filter.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="admin-bookings-caption"
              className="hp-table-wrapper"
            >
              <table className="hp-table">
                <caption id="admin-bookings-caption" className="visually-hidden">
                  All bookings in HotelPro
                </caption>
                <thead>
                  <tr>
                    <th>Booking ID</th>
                    <th>Customer</th>
                    <th>Phone</th>
                    <th>Room Type</th>
                    <th>Arrival</th>
                    <th>Departure</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleBookings.map((b) => (
                    <tr key={b._id}>
                      <th scope="row" className="font-monospace">
                        {b.bookingId}
                      </th>
                      <td data-label="Customer">
                        <div className="fw-semibold">{b.customerId?.name || 'Guest'}</div>
                        <small className="text-muted">{b.customerId?.email}</small>
                      </td>
                      <td data-label="Phone">{b.customerId?.phone || '—'}</td>
                      <td data-label="Room Type">
                        {b.roomId?.roomType || '—'}{' '}
                        <small className="text-muted">(#{b.roomId?.roomNumber})</small>
                      </td>
                      <td data-label="Arrival">{formatDisplayDate(b.checkIn)}</td>
                      <td data-label="Departure">{formatDisplayDate(b.checkOut)}</td>
                      <td data-label="Total" className="fw-bold">
                        {formatCurrency(b.totalAmount)}
                      </td>
                      <td data-label="Payment">
                        <StatusBadge status={b.paymentStatus} />
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={b.bookingStatus} />
                      </td>
                      <td data-label="Details">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                          onClick={() => setBookingDetail(b)}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>Monitor</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* TAB 2: ALL ROOMS */}
        <div
          role="tabpanel"
          aria-labelledby="tab-rooms"
          hidden={activeTab !== 'rooms'}
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2 className="h4 font-display fw-bold mb-0">
              All Hotel Rooms ({rooms.length})
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-hp-primary d-inline-flex align-items-center gap-1"
              onClick={() => setActiveTab('add-room')}
            >
              <PlusCircle size={15} aria-hidden="true" />
              <span>Add New Room</span>
            </button>
          </div>

          {rooms.length === 0 ? (
            <div className="p-4 text-center text-muted border rounded-3">
              No rooms registered yet.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="admin-rooms-caption"
              className="hp-table-wrapper"
            >
              <table className="hp-table">
                <caption id="admin-rooms-caption" className="visually-hidden">
                  All hotel rooms
                </caption>
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Image</th>
                    <th>Type & Description</th>
                    <th>Price / Night</th>
                    <th>Capacity</th>
                    <th>Amenities</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => (
                    <tr key={room._id}>
                      <th scope="row">#{room.roomNumber}</th>
                      <td data-label="Image">
                        <img
                          src={resolveAssetUrl(room.images?.[0] || '/uploads/rooms/standard-queen.jpg')}
                          alt={room.roomType}
                          style={{
                            width: 74,
                            height: 50,
                            objectFit: 'cover',
                            borderRadius: 6,
                          }}
                        />
                      </td>
                      <td data-label="Type & Description" style={{ minWidth: 210 }}>
                        <div className="fw-bold">{room.roomType}</div>
                        <small className="text-muted">
                          {room.description.slice(0, 70)}...
                        </small>
                      </td>
                      <td data-label="Price" className="fw-bold">
                        {formatCurrency(room.pricePerNight)}
                      </td>
                      <td data-label="Capacity">{room.capacity} Guests</td>
                      <td data-label="Amenities" style={{ minWidth: 160 }}>
                        <div className="d-flex flex-wrap gap-1">
                          {(room.amenities || []).slice(0, 3).map((a) => (
                            <span key={a} className="hp-amenity-chip">
                              {a}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={room.status} />
                      </td>
                      <td data-label="Actions">
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            aria-label={`View Room ${room.roomNumber}`}
                            onClick={() => setRoomDetail(room)}
                          >
                            <Eye size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            aria-label={`Edit Room ${room.roomNumber}`}
                            onClick={() => openEditRoom(room)}
                          >
                            <Edit3 size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            aria-label={`Delete Room ${room.roomNumber}`}
                            onClick={() => setDeleteRoomTarget(room)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* TAB 3: ADD ROOM */}
        <div
          role="tabpanel"
          aria-labelledby="tab-add-room"
          hidden={activeTab !== 'add-room'}
        >
          <h2 className="h4 font-display fw-bold mb-1">Register New Room</h2>
          <p className="small text-muted mb-4">
            Upload room imagery, configure nightly pricing, occupancy, and amenities.
          </p>

          {addRoomError && (
            <div className="alert alert-danger" role="alert">
              {addRoomError}
            </div>
          )}

          <form onSubmit={handleAddRoomSubmit} className={addRoomSubmitted ? 'hp-form-submitted' : ''} noValidate>
            <div className="row g-3">
              <div className="col-md-4">
                <div className="hp-field">
                  <label htmlFor="add-room-number">
                    Room Number <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="add-room-number"
                    type="text"
                    className="hp-input"
                    placeholder="e.g. 501"
                    value={newRoom.roomNumber}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, roomNumber: e.target.value }))
                    }
                    required
                  />
                  <div className="hp-error-msg">Room number is required.</div>
                </div>
              </div>

              <div className="col-md-4">
                <div className="hp-field">
                  <label htmlFor="add-room-type">
                    Room Type <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="add-room-type"
                    type="text"
                    className="hp-input"
                    placeholder="e.g. Presidential Suite"
                    value={newRoom.roomType}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, roomType: e.target.value }))
                    }
                    required
                  />
                  <div className="hp-error-msg">Room type is required.</div>
                </div>
              </div>

              <div className="col-md-4">
                <div className="hp-field">
                  <label htmlFor="add-room-status">Room Status</label>
                  <select
                    id="add-room-status"
                    className="hp-select"
                    value={newRoom.status}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, status: e.target.value }))
                    }
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Occupied">Occupied</option>
                  </select>
                </div>
              </div>

              <div className="col-md-6">
                <div className="hp-field">
                  <label htmlFor="add-room-price">
                    Price Per Night (INR) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="add-room-price"
                    type="number"
                    min={1}
                    className="hp-input"
                    value={newRoom.pricePerNight}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, pricePerNight: e.target.value }))
                    }
                    required
                  />
                  <div className="hp-error-msg">Enter a valid nightly price (minimum 1).</div>
                </div>
              </div>

              <div className="col-md-6">
                <div className="hp-field">
                  <label htmlFor="add-room-cap">
                    Maximum Occupancy <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="add-room-cap"
                    type="number"
                    min={1}
                    max={12}
                    className="hp-input"
                    value={newRoom.capacity}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, capacity: e.target.value }))
                    }
                    required
                  />
                  <div className="hp-error-msg">Capacity must be between 1 and 12.</div>
                </div>
              </div>

              <div className="col-12">
                <div className="hp-field">
                  <label htmlFor="add-room-desc">
                    Room Description <span aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="add-room-desc"
                    className="hp-textarea"
                    minLength={10}
                    placeholder="Describe the suite layout, views, bedding, and signature highlights..."
                    value={newRoom.description}
                    onChange={(e) =>
                      setNewRoom((prev) => ({ ...prev, description: e.target.value }))
                    }
                    required
                  />
                  <div className="hp-error-msg">
                    Description must be at least 10 characters.
                  </div>
                </div>
              </div>

              <div className="col-12">
                <div className="hp-field">
                  <label htmlFor="add-room-images">
                    Room Images (JPG, PNG, WebP) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="add-room-images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="form-control"
                    onChange={(e) => setNewRoomFiles(Array.from(e.target.files || []))}
                  />
                  {newRoomFiles.length > 0 && (
                    <span className="hp-hint">
                      Selected {newRoomFiles.length} image(s):{' '}
                      {newRoomFiles.map((f) => f.name).join(', ')}
                    </span>
                  )}
                </div>
              </div>

              <div className="col-12">
                <fieldset className="mb-3">
                  <legend className="h6 fw-bold mb-2">Amenities</legend>
                  <div className="d-flex flex-wrap gap-2">
                    {COMMON_AMENITIES.map((amenity) => {
                      const checked = newRoom.amenities.includes(amenity);
                      return (
                        <label
                          key={amenity}
                          className={`btn btn-sm hp-amenity-toggle ${
                            checked ? 'btn-hp-primary' : 'btn-outline-secondary'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="visually-hidden"
                            checked={checked}
                            onChange={() => toggleAmenity(amenity)}
                          />
                          {amenity}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="hp-field">
                  <label htmlFor="add-room-custom-amenities">
                    Additional Amenities (comma-separated)
                  </label>
                  <input
                    id="add-room-custom-amenities"
                    type="text"
                    className="hp-input"
                    placeholder="e.g. Private Butler, Jacuzzi"
                    value={newRoom.customAmenities}
                    onChange={(e) =>
                      setNewRoom((prev) => ({
                        ...prev,
                        customAmenities: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={addingRoom}
              className="btn btn-hp-primary d-inline-flex align-items-center gap-2"
            >
              <PlusCircle size={18} aria-hidden="true" />
              <span>{addingRoom ? 'Saving Room...' : 'Save & Publish Room'}</span>
            </button>
          </form>
        </div>

        {/* TAB 4: ALL USERS */}
        <div
          role="tabpanel"
          aria-labelledby="tab-users"
          hidden={activeTab !== 'users'}
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h2 className="h4 font-display fw-bold mb-0">
              Registered Customers ({visibleUsers.length})
            </h2>
            <search>
              <div className="input-group" style={{ minWidth: 260 }}>
                <span className="input-group-text bg-white">
                  <Search size={16} aria-hidden="true" />
                </span>
                <input
                  type="search"
                  className="form-control"
                  aria-label="Search customers by name, email, or phone"
                  placeholder="Search name, email, phone..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
            </search>
          </div>

          {visibleUsers.length === 0 ? (
            <div className="p-4 text-center text-muted border rounded-3">
              No registered customers found.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="admin-users-caption"
              className="hp-table-wrapper"
            >
              <table className="hp-table">
                <caption id="admin-users-caption" className="visually-hidden">
                  All registered HotelPro customers
                </caption>
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Email</th>
                    <th>Phone Number</th>
                    <th>Registration Date</th>
                    <th>Bookings</th>
                    <th>Account Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((cust) => (
                    <tr key={cust._id}>
                      <th scope="row">{cust.name}</th>
                      <td data-label="Email">{cust.email}</td>
                      <td data-label="Phone Number">{cust.phone}</td>
                      <td data-label="Registered">{formatDisplayDate(cust.createdAt)}</td>
                      <td data-label="Bookings">{cust.bookingCount ?? 0}</td>
                      <td data-label="Status">
                        <StatusBadge status={cust.accountStatus} />
                      </td>
                      <td data-label="Actions">
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleOpenUserDetail(cust._id)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleToggleUserStatus(cust)}
                          >
                            {cust.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Booking Details / Monitor Modal */}
      <ModalDialog
        open={Boolean(bookingDetail)}
        onClose={() => setBookingDetail(null)}
        title={`Booking ${bookingDetail?.bookingId || ''}`}
        footer={
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => setBookingDetail(null)}
          >
            Close
          </button>
        }
      >
        {bookingDetail && (
          <div>
            <dl className="row small mb-3">
              <dt className="col-5 text-muted">Customer</dt>
              <dd className="col-7 fw-semibold">
                {bookingDetail.customerId?.name} ({bookingDetail.customerId?.email})
              </dd>

              <dt className="col-5 text-muted">Phone</dt>
              <dd className="col-7">{bookingDetail.customerId?.phone}</dd>

              <dt className="col-5 text-muted">Room</dt>
              <dd className="col-7">
                {bookingDetail.roomId?.roomType} (#{bookingDetail.roomId?.roomNumber})
              </dd>

              <dt className="col-5 text-muted">Dates</dt>
              <dd className="col-7">
                {formatDisplayDate(bookingDetail.checkIn)} →{' '}
                {formatDisplayDate(bookingDetail.checkOut)} ({bookingDetail.numberOfNights} nights)
              </dd>

              <dt className="col-5 text-muted">Total Amount</dt>
              <dd className="col-7 fw-bold">{formatCurrency(bookingDetail.totalAmount)}</dd>

              <dt className="col-5 text-muted">Payment Status</dt>
              <dd className="col-7">
                <StatusBadge status={bookingDetail.paymentStatus} />
              </dd>

              <dt className="col-5 text-muted">Booking Status</dt>
              <dd className="col-7">
                <StatusBadge status={bookingDetail.bookingStatus} />
              </dd>
            </dl>

            <div className="p-3 rounded-3 bg-light border">
              <div className="small fw-bold mb-2">Update Operational Status</div>
              <div className="d-flex flex-wrap gap-2">
                {['Confirmed', 'Completed', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${
                      bookingDetail.bookingStatus === st
                        ? 'btn-hp-primary'
                        : 'btn-outline-secondary'
                    }`}
                    onClick={() => handleBookingStatusChange(bookingDetail._id, st)}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Room Details Modal */}
      <ModalDialog
        open={Boolean(roomDetail)}
        onClose={() => setRoomDetail(null)}
        title={
          roomDetail
            ? `Room ${roomDetail.roomNumber} — ${roomDetail.roomType}`
            : 'Room Details'
        }
        footer={
          <button
            type="button"
            className="btn btn-hp-primary"
            onClick={() => setRoomDetail(null)}
          >
            Close
          </button>
        }
      >
        {roomDetail && (
          <div>
            <img
              src={resolveAssetUrl(roomDetail.images?.[0] || '/uploads/rooms/standard-queen.jpg')}
              alt={roomDetail.roomType}
              className="hp-room-img rounded-3 mb-3"
            />
            <p className="mb-3">{roomDetail.description}</p>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <strong>{formatCurrency(roomDetail.pricePerNight)} / night</strong>
              <span>Capacity: {roomDetail.capacity} Guests</span>
              <StatusBadge status={roomDetail.status} />
            </div>
            <div className="d-flex flex-wrap gap-1">
              {(roomDetail.amenities || []).map((a) => (
                <span key={a} className="hp-amenity-chip">
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Edit Room Modal */}
      <ModalDialog
        open={Boolean(editRoomTarget)}
        onClose={() => setEditRoomTarget(null)}
        title={`Edit Room ${editRoomTarget?.roomNumber || ''}`}
      >
        {editForm && (
          <form onSubmit={handleSaveRoomEdit}>
            <div className="row g-2">
              <div className="col-6">
                <div className="hp-field">
                  <label htmlFor="edit-room-number">Room Number</label>
                  <input
                    id="edit-room-number"
                    className="hp-input"
                    value={editForm.roomNumber}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, roomNumber: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="col-6">
                <div className="hp-field">
                  <label htmlFor="edit-room-type">Room Type</label>
                  <input
                    id="edit-room-type"
                    className="hp-input"
                    value={editForm.roomType}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, roomType: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="col-4">
                <div className="hp-field">
                  <label htmlFor="edit-room-price">Price / Night</label>
                  <input
                    id="edit-room-price"
                    type="number"
                    min={1}
                    className="hp-input"
                    value={editForm.pricePerNight}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, pricePerNight: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="col-4">
                <div className="hp-field">
                  <label htmlFor="edit-room-cap">Capacity</label>
                  <input
                    id="edit-room-cap"
                    type="number"
                    min={1}
                    max={12}
                    className="hp-input"
                    value={editForm.capacity}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, capacity: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="col-4">
                <div className="hp-field">
                  <label htmlFor="edit-room-status">Status</label>
                  <select
                    id="edit-room-status"
                    className="hp-select"
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, status: e.target.value }))
                    }
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Occupied">Occupied</option>
                  </select>
                </div>
              </div>
              <div className="col-12">
                <div className="hp-field">
                  <label htmlFor="edit-room-desc">Description</label>
                  <textarea
                    id="edit-room-desc"
                    className="hp-textarea"
                    minLength={10}
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="col-12">
                <div className="hp-field">
                  <label htmlFor="edit-room-amenities">Amenities (comma-separated)</label>
                  <input
                    id="edit-room-amenities"
                    className="hp-input"
                    value={editForm.amenities}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, amenities: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="col-12">
                <div className="hp-field">
                  <label htmlFor="edit-room-images">Add New Photos (optional)</label>
                  <input
                    id="edit-room-images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="form-control"
                    onChange={(e) => setEditFiles(Array.from(e.target.files || []))}
                  />
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-3">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setEditRoomTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className="btn btn-hp-primary">
                {savingEdit ? 'Saving...' : 'Save Room Changes'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Delete Room Confirmation Dialog */}
      <ModalDialog
        open={Boolean(deleteRoomTarget)}
        onClose={() => setDeleteRoomTarget(null)}
        title="Delete Room Confirmation"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              autoFocus
              onClick={() => setDeleteRoomTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={deletingRoom}
              onClick={handleDeleteRoom}
            >
              {deletingRoom ? 'Deleting...' : 'Delete Room'}
            </button>
          </>
        }
      >
        <p className="mb-0">
          Are you sure you want to delete{' '}
          <strong>
            Room {deleteRoomTarget?.roomNumber} ({deleteRoomTarget?.roomType})
          </strong>
          ? Rooms with active or pending reservations cannot be deleted.
        </p>
      </ModalDialog>

      {/* Customer Detail Modal */}
      <ModalDialog
        open={Boolean(userDetail)}
        onClose={() => setUserDetail(null)}
        title={userDetail?.user?.name || 'Customer Profile'}
        footer={
          <button
            type="button"
            className="btn btn-hp-primary"
            onClick={() => setUserDetail(null)}
          >
            Close
          </button>
        }
      >
        {userDetail && (
          <div>
            <dl className="row small mb-3">
              <dt className="col-4 text-muted">Email</dt>
              <dd className="col-8">{userDetail.user.email}</dd>
              <dt className="col-4 text-muted">Phone</dt>
              <dd className="col-8">{userDetail.user.phone}</dd>
              <dt className="col-4 text-muted">Joined</dt>
              <dd className="col-8">{formatDisplayDate(userDetail.user.createdAt)}</dd>
              <dt className="col-4 text-muted">Status</dt>
              <dd className="col-8">
                <StatusBadge status={userDetail.user.accountStatus} />
              </dd>
            </dl>
            <h2 className="h6 fw-bold mb-2">
              Booking History ({userDetail.bookings?.length || 0})
            </h2>
            {userDetail.bookings?.length ? (
              <ul className="list-group list-group-flush small">
                {userDetail.bookings.map((b) => (
                  <li
                    key={b._id}
                    className="list-group-item px-0 d-flex justify-content-between align-items-center"
                  >
                    <span>
                      <strong className="font-monospace">{b.bookingId}</strong> —{' '}
                      {b.roomId?.roomType} ({formatDisplayDate(b.checkIn)})
                    </span>
                    <StatusBadge status={b.bookingStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small text-muted mb-0">No bookings recorded yet.</p>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
