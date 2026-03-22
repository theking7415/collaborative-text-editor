import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { register, clearError } from '../store/slices/authSlice';

function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearError());

    const result = await dispatch(register({ email, password, name }));
    if (register.fulfilled.match(result)) {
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
        <h1 id="register-heading" style={{ marginTop: '10px' }}>Register</h1>
      </div>
      <form onSubmit={handleSubmit} aria-labelledby="register-heading">
        <div style={{ marginBottom: '15px' }}>
          <label
            htmlFor="name-input"
            style={{ display: 'block', marginBottom: '5px' }}
          >
            Name
          </label>
          <input
            id="name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            aria-required="true"
            aria-label="Your full name"
            style={{ width: '100%', padding: '8px', fontSize: '14px' }}
          />
        </div>
        <div style={{ marginBottom: '15px' }}>
          <label
            htmlFor="register-email-input"
            style={{ display: 'block', marginBottom: '5px' }}
          >
            Email
          </label>
          <input
            id="register-email-input"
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
            htmlFor="register-password-input"
            style={{ display: 'block', marginBottom: '5px' }}
          >
            Password
          </label>
          <input
            id="register-password-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength="6"
            aria-required="true"
            aria-label="Password (minimum 6 characters)"
            aria-describedby="password-requirements"
            style={{ width: '100%', padding: '8px', fontSize: '14px' }}
          />
          <small id="password-requirements" style={{ fontSize: '12px', color: '#666' }}>
            Minimum 6 characters
          </small>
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
          aria-label={loading ? 'Registering account, please wait' : 'Register new account'}
          aria-busy={loading}
          style={{
            width: '100%',
            padding: '10px',
            fontSize: '16px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1
          }}
        >
          {loading ? 'Registering...' : 'Register'}
        </button>
      </form>
      <p style={{ marginTop: '20px', textAlign: 'center' }}>
        Already have an account? <Link to="/login" aria-label="Go to login page">Login</Link>
      </p>
    </main>
  );
}

export default Register;
