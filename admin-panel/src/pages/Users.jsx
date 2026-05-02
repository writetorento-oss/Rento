import React, { useState, useEffect } from 'react';
import api from '../api';
import { Shield, ShieldOff, Search, MoreVertical } from 'lucide-react';

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchUsers();
  }, [search]);

  const fetchUsers = async () => {
    try {
      const res = await api.get(`/users?search=${search}`);
      setUsers(res.data.data.users);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const handleBan = async (id, currentStatus) => {
    try {
      await api.put(`/users/${id}/ban`, { ban: !currentStatus });
      fetchUsers();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="glass-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>User Management</h2>
        <div style={{ position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '10px', color: 'var(--text-secondary)' }} />
          <input 
            type="text" 
            placeholder="Search name or email..." 
            className="glass-card" 
            style={{ padding: '8px 16px 8px 40px', fontSize: '0.875rem' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Status</th>
              <th>KYC</th>
              <th>Trust Score</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: '500' }}>{user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{user.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`badge ${user.is_banned ? 'badge-error' : 'badge-success'}`}>
                    {user.is_banned ? 'Banned' : 'Active'}
                  </span>
                </td>
                <td>
                  <span className={`badge ${user.is_kyc_verified ? 'badge-success' : 'badge-warning'}`}>
                    {user.is_kyc_verified ? 'Verified' : 'Pending'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '60px', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px' }}>
                      <div style={{ width: `${user.trust_score}%`, height: '100%', background: 'var(--accent-primary)', borderRadius: '3px' }}></div>
                    </div>
                    <span style={{ fontSize: '0.75rem' }}>{user.trust_score}%</span>
                  </div>
                </td>
                <td>
                  <button 
                    onClick={() => handleBan(user.id, user.is_banned)}
                    style={{ background: 'transparent', border: 'none', color: user.is_banned ? '#4ade80' : '#f87171', cursor: 'pointer' }}
                  >
                    {user.is_banned ? <Shield size={18} /> : <ShieldOff size={18} />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default UsersPage;
