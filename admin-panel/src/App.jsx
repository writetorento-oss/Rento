import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, ShieldCheck, ShoppingBag, 
  CreditCard, AlertTriangle, LogOut, Menu, X 
} from 'lucide-react';

import Dashboard from './pages/Dashboard';
import UsersPage from './pages/Users';
import KYCPage from './pages/KYC';
import BookingsPage from './pages/Bookings';
import PaymentsPage from './pages/Payments';
import DisputesPage from './pages/Disputes';
import api from './api';
const Login = ({ setAuth }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async () => {
    try {
      // Using existing login but we'll check role on backend in admin routes
      const res = await axios.post('http://localhost:3000/api/auth/login', { email, password });
      const { token, user } = res.data.data;
      
      if (user.role !== 'admin') {
        setError('Access denied. Admin only.');
        return;
      }

      localStorage.setItem('adminToken', token);
      localStorage.setItem('adminUser', JSON.stringify(user));
      setAuth(true);
    } catch (err) {
      setError('Invalid credentials');
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
      <div className="glass-card" style={{ width: '400px' }}>
        <h2 style={{ marginBottom: '24px', textAlign: 'center' }}>Rento Admin</h2>
        {error && <div className="badge badge-error" style={{ width: '100%', marginBottom: '16px', textAlign: 'center' }}>{error}</div>}
        <input 
          type="email" 
          placeholder="Email" 
          className="glass-card" 
          style={{ width: '100%', marginBottom: '16px', padding: '12px' }} 
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input 
          type="password" 
          placeholder="Password" 
          className="glass-card" 
          style={{ width: '100%', marginBottom: '24px', padding: '12px' }} 
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="btn-primary" style={{ width: '100%' }} onClick={handleLogin}>Login Control Panel</button>
      </div>
    </div>
  );
};

const Sidebar = ({ isOpen, toggle }) => {
  const location = useLocation();
  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Users', path: '/users', icon: Users },
    { name: 'KYC', path: '/kyc', icon: ShieldCheck },
    { name: 'Bookings', path: '/bookings', icon: ShoppingBag },
    { name: 'Payments', path: '/payments', icon: CreditCard },
    { name: 'Disputes', path: '/disputes', icon: AlertTriangle },
  ];

  return (
    <div className={`sidebar ${isOpen ? 'open' : ''}`} style={{ 
      width: '260px', 
      height: '100vh', 
      position: 'fixed', 
      left: 0, 
      top: 0, 
      background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-color)',
      padding: '24px 16px',
      zIndex: 1000,
      transition: 'transform 0.3s ease'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '40px', paddingLeft: '8px' }}>
        <div style={{ width: '32px', height: '32px', background: 'var(--accent-primary)', borderRadius: '8px' }}></div>
        <span style={{ fontSize: '1.25rem', fontWeight: '700', letterSpacing: '-0.025em' }}>RENTO ADMIN</span>
      </div>
      
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {menuItems.map((item) => (
          <Link 
            key={item.name} 
            to={item.path} 
            className={`sidebar-item ${location.pathname === item.path ? 'active' : ''}`}
          >
            <item.icon size={20} />
            {item.name}
          </Link>
        ))}
      </nav>

      <div style={{ position: 'absolute', bottom: '24px', left: '16px', right: '16px' }}>
        <button className="sidebar-item" style={{ width: '100%', background: 'transparent', border: 'none', cursor: 'pointer' }}>
          <LogOut size={20} />
          Logout
        </button>
      </div>
    </div>
  );
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  if (!isAuthenticated) return <Login setAuth={setIsAuthenticated} />;

  return (
    <Router>
      <div style={{ display: 'flex' }}>
        <Sidebar isOpen={sidebarOpen} toggle={() => setSidebarOpen(!sidebarOpen)} />
        <main style={{ 
          flex: 1, 
          marginLeft: sidebarOpen ? '260px' : 0, 
          padding: '40px',
          minHeight: '100vh',
          transition: 'margin-left 0.3s ease'
        }}>
          <header style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Platform Overview</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.875rem', fontWeight: '600' }}>Admin User</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Super Admin</div>
              </div>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}></div>
            </div>
          </header>

          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/kyc" element={<KYCPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/disputes" element={<DisputesPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
