import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Eye, EyeOff } from 'lucide-react';
import UserContext from './userContext.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { setUser } = useContext(UserContext);
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    try {
      const { data } = await axios.post(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/auth/login`, { email, password });
      setUser(data.user);
      localStorage.setItem('currentUser', JSON.stringify(data.user));
      navigate('/home');
    } catch (error) {
      setErrorMessage(
          error.response?.data?.error || 'Login failed. Please check your credentials.'
      );
    }
  };

  return (
      <div className="auth-page"><main className="auth-card">
        <h1>Sign in</h1>
        <form onSubmit={submit} className="auth-form">
          <input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className="password-field">
            <input type={showPassword ? 'text' : 'password'} placeholder="Password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <Eye size={18} /> : <EyeOff size={18} />}</button>
          </div>
          {errorMessage && <p className="auth-error">{errorMessage}</p>}
          <button type="submit" className="auth-submit">Sign in</button>
        </form>
        <p className="auth-prompt">Don't have an account? <Link to="/register">SIGN UP</Link></p>
      </main></div>
  );
}