import React, { useState, useEffect } from 'react';
import api from '../api';

const BookingsPage = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const res = await api.get('/bookings');
      setBookings(res.data.data.bookings);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  return (
    <div className="glass-card">
      <div style={{ marginBottom: '24px' }}>
        <h2>Booking Management</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Track all rental transactions on the platform.</p>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Product</th>
              <th>Renter</th>
              <th>Owner</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map(b => (
              <tr key={b.id}>
                <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{b.id.slice(-6).toUpperCase()}</td>
                <td>{b.product_title}</td>
                <td>{b.renter_id?.name || 'User'}</td>
                <td>{b.owner_id?.name || 'Owner'}</td>
                <td>₹{b.total_amount}</td>
                <td>
                  <span className={`badge ${
                    b.status === 'completed' ? 'badge-success' : 
                    b.status === 'pending' ? 'badge-warning' : 
                    b.status === 'cancelled' ? 'badge-error' : 'badge-warning'
                  }`}>
                    {b.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BookingsPage;
