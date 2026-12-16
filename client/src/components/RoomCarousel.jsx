import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../utils/dateUtils.js';
import { resolveAssetUrl } from '../utils/api.js';

/**
 * Accessible horizontal scroll-snap carousel following Modern Web Guidance.
 * Uses native scroll-snap, previous/next buttons before the track, marker controls,
 * and a polite status region updated after scrolling settles.
 */
export default function RoomCarousel({ rooms = [] }) {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const pendingTargetRef = useRef(null);
  const lastSettledRef = useRef(0);
  const debounceRef = useRef(null);

  const slides = rooms.slice(0, 6);

  const getNearestIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || !track.children.length) return 0;
    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let bestIndex = 0;
    let bestDist = Infinity;
    Array.from(track.children).forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const dist = Math.abs(childCenter - trackCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = idx;
      }
    });
    return bestIndex;
  }, []);

  const scrollToSlide = useCallback(
    (index) => {
      const track = trackRef.current;
      if (!track || !slides.length) return;
      const bounded = ((index % slides.length) + slides.length) % slides.length;
      pendingTargetRef.current = bounded;
      setActiveIndex(bounded);
      const targetEl = track.children[bounded];
      if (!targetEl) return;
      const offset =
        targetEl.offsetLeft - (track.clientWidth - targetEl.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, offset) });
    },
    [slides.length]
  );

  const handleSettle = useCallback(() => {
    const settledIdx =
      pendingTargetRef.current !== null ? pendingTargetRef.current : getNearestIndex();
    pendingTargetRef.current = null;
    setActiveIndex(settledIdx);
    if (settledIdx !== lastSettledRef.current && slides[settledIdx]) {
      lastSettledRef.current = settledIdx;
      setStatusMessage(
        `Slide ${settledIdx + 1} of ${slides.length}: ${slides[settledIdx].roomType}`
      );
    }
  }, [getNearestIndex, slides]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let rafId = null;
    const onScroll = () => {
      if (pendingTargetRef.current === null && rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          setActiveIndex(getNearestIndex());
        });
      }
      if (!('onscrollend' in window)) {
        clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(handleSettle, 140);
      }
    };

    const onScrollEnd = () => handleSettle();

    track.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', onScrollEnd);
    }

    return () => {
      track.removeEventListener('scroll', onScroll);
      if ('onscrollend' in window) {
        track.removeEventListener('scrollend', onScrollEnd);
      }
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(debounceRef.current);
    };
  }, [getNearestIndex, handleSettle]);

  if (!slides.length) return null;

  return (
    <section
      className="hp-carousel"
      aria-roledescription="carousel"
      aria-label="Featured Hotel Suites and Rooms"
    >
      <div className="hp-carousel-controls">
        <button
          type="button"
          className="hp-carousel-btn"
          aria-label="Previous slide"
          onClick={() => scrollToSlide(activeIndex - 1)}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="hp-carousel-btn"
          aria-label="Next slide"
          onClick={() => scrollToSlide(activeIndex + 1)}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>

      <div
        ref={trackRef}
        className="hp-carousel-track"
        tabIndex={0}
        role="group"
        aria-label="Room showcase slides"
      >
        {slides.map((room, idx) => (
          <div
            key={room._id || idx}
            className="hp-carousel-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${idx + 1} of ${slides.length}`}
          >
            <img
              src={resolveAssetUrl(room.images?.[0] || '/uploads/rooms/deluxe-king.jpg')}
              alt={`${room.roomType} — Room ${room.roomNumber}`}
              loading={idx === 0 ? 'eager' : 'lazy'}
            />
            <div className="hp-carousel-caption">
              <div className="d-flex flex-wrap justify-content-between align-items-end gap-2">
                <div>
                  <span className="badge text-bg-warning text-dark mb-2">
                    Room {room.roomNumber} • Up to {room.capacity} Guests
                  </span>
                  <h3 className="h2 font-display text-white mb-1">{room.roomType}</h3>
                  <p className="mb-0 small text-white-50" style={{ maxWidth: '58ch' }}>
                    {room.description}
                  </p>
                </div>
                <div className="text-md-end">
                  <div className="fs-4 fw-bold text-warning">
                    {formatCurrency(room.pricePerNight)}
                  </div>
                  <div className="small text-white-50">per night</div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {statusMessage}
      </p>

      <nav className="hp-carousel-markers" aria-label="Choose a room slide">
        {slides.map((room, idx) => (
          <button
            key={room._id || idx}
            type="button"
            className="hp-carousel-marker"
            aria-label={`Go to slide ${idx + 1}: ${room.roomType}`}
            aria-current={activeIndex === idx ? 'true' : undefined}
            onClick={() => scrollToSlide(idx)}
          />
        ))}
      </nav>
    </section>
  );
}
