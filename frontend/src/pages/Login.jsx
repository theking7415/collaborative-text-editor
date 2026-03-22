import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { login, clearError } from '../store/slices/authSlice';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearError());

    const result = await dispatch(login({ email, password }));
    if (login.fulfilled.match(result)) {
      navigate('/documents');
    }
  };

  return (
    <main role="main" style={{ maxWidth: '400px', margin: '50px auto', padding: '20px' }}>
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <img
          src="/horse-logo.png"
          alt="MR Stallions Logo"
          style={{ width: '80px', height: '80px', marginBottom: '10px' }}
        />
        <h1 id="login-heading" style={{ marginTop: '10px' }}>Login</h1>
      </div>
      <form onSubmit={handleSubmit} aria-labelledby="login-heading">
        <div style={{ marginBottom: '15px' }}>
          <label
            htmlFor="email-input"
            style={{ display: 'block', marginBottom: '5px' }}
          >
            Email
          </label>
          <input
            id="email-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            aria-required="true"
            aria-label="Email address"
            style={{ width: '100%', padding: '8px', fontSize: '14px' }}
          />
        </div>
        <div style={{ marginBottom: '15px' }}>
          <label
            htmlFor="password-input"
            style={{ display: 'block', marginBottom: '5px' }}
          >
            Password
          </label>
          <input
            id="password-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aria-required="true"
            aria-label="Password"
            style={{ width: '100%', padding: '8px', fontSize: '14px' }}
          />
        </div>
        {error && (
          <div
            role="alert"
            aria-live="assertive"
            style={{ color: '#d32f2f', marginBottom: '15px', fontWeight: 'bold' }}
          >
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading}
          aria-label={loading ? 'Logging in, please wait' : 'Login to your account'}
          aria-busy={loading}
          style={{
            width: '100%',
            padding: '10px',
            fontSize: '16px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1
          }}
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>
      <p style={{ marginTop: '20px', textAlign: 'center' }}>
        Don't have an account? <Link to="/register" aria-label="Go to registration page">Register</Link>
      </p>
    </main>
  );
}

export default Login;
