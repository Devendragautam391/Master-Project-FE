import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Eye, EyeOff } from 'lucide-react';

export default function Signup() {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 6 || form.password !== form.confirmPassword) {
      setError(form.password.length < 6 ? 'Password must be at least 6 characters.' : 'Passwords do not match.');
      return;
    }try {
      await axios.post(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/auth/register`, {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
      });
      navigate('/login');
    } catch (error) {
      setError(error.response?.data?.error || 'Registration failed.');
    }
  };

  return (
      <div className="auth-page"><main className="auth-card">
        <h1>Create New Account</h1>
        <form onSubmit={submit} className="auth-form">
          {['firstName', 'lastName', 'email'].map((field) => <input key={field} name={field} type={field === 'email' ? 'email' : 'text'} placeholder={`${field[0].toUpperCase()}${field.slice(1).replace(/([A-Z])/g, ' $1')}`} required={field !== 'lastName'} value={form[field]} onChange={change} />)}
          <div className="password-field"><input name="password" type={showPassword ? 'text' : 'password'} placeholder="Create a password" required value={form.password} onChange={change} /><button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <Eye size={18} /> : <EyeOff size={18} />}</button></div>
          <input name="confirmPassword" type={showPassword ? 'text' : 'password'} placeholder="Confirm your password" required value={form.confirmPassword} onChange={change} />
          {error && <p className="auth-error">{error}</p>}
          <button type="submit" className="auth-submit">Create Account</button>
        </form>
        <p className="auth-prompt">Already registered? <Link to="/login">SIGN IN</Link></p>
      </main></div>
  );
}