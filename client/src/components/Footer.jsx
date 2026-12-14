import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="hp-footer py-5 mt-auto">
      <div className="container">
        <div className="row g-4">
          <div className="col-md-5">
            <h2 className="h4 font-display text-white mb-2">HotelPro Hospitality</h2>
            <p className="small text-white-50 mb-3">
              Full-stack Hotel Reservation & Operations Management platform built on the MERN stack
              with date-accurate availability verification, role-based security, and real-time booking controls.
            </p>
            <p className="small text-white-50 mb-0">
              FutureSkills (NASSCOM) Academic Project • Simulated Payment Environment
            </p>
          </div>
          <div className="col-6 col-md-3">
            <h3 className="h6 text-uppercase text-warning mb-3">Explore</h3>
            <ul className="list-unstyled d-flex flex-column gap-2 small">
              <li>
                <Link className="link-light text-decoration-none" to="/">
                  Home
                </Link>
              </li>
              <li>
                <Link className="link-light text-decoration-none" to="/rooms">
                  Browse & Search Rooms
                </Link>
              </li>
              <li>
                <Link className="link-light text-decoration-none" to="/login">
                  Customer Sign In
                </Link>
              </li>
              <li>
                <Link className="link-light text-decoration-none" to="/admin/login">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
          <div className="col-6 col-md-4">
            <h3 className="h6 text-uppercase text-warning mb-3">Guest Policies</h3>
            <ul className="list-unstyled d-flex flex-column gap-2 small text-white-50">
              <li>Check-in: 2:00 PM • Check-out: 11:00 AM</li>
              <li>Free cancellation prior to departure date</li>
              <li>24/7 Concierge Desk • +91 80 4123 9000</li>
              <li>concierge@hotelpro.example</li>
            </ul>
          </div>
        </div>
        <hr className="border-secondary my-4" />
        <div className="d-flex flex-wrap justify-content-between align-items-center small text-white-50 gap-2">
          <span>© {new Date().getFullYear()} HotelPro. All rights reserved.</span>
          <span>No real card credentials are collected or stored.</span>
        </div>
      </div>
    </footer>
  );
}
