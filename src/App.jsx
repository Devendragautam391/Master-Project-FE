import {useState} from 'react';
import {Navigate, Route, Routes, useNavigate} from 'react-router-dom';
import Dashboard from './Dashboard.jsx';
import UserContext from './components/userContext.jsx';
import Login from './components/Login.jsx';
import Signup from './components/Signup.jsx';
export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('currentUser') || 'null');
    } catch {
      return null;}
  });
  const navigate = useNavigate();
  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('currentUser');
    navigate('/login');
  };
  return (
    <UserContext.Provider value={{ user, setUser }}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Signup />} />
        <Route path="/home" element={user ? <Dashboard user={user} onLogout={handleLogout} /> : <Navigate to="/login" replace />} />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </UserContext.Provider>
  );
}
