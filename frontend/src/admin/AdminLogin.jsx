import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './Admin.css'

const AdminLogin = () => {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleLogin = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        throw new Error('The admin sign-in service is unavailable. Please try again later.')
      }

      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.message || 'Unable to sign in.')
      }

      localStorage.setItem('isAdmin', 'true')
      navigate('/admin/dashboard', { replace: true })
    } catch (loginError) {
      setError(loginError.message || 'Unable to sign in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className='login-page'>
      <form className='login-box' onSubmit={handleLogin}>
        <h2>Admin Login</h2>
        <p>Sign in to access your dashboard</p>

        {error && <p role='alert' className='mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700'>{error}</p>}

        <label htmlFor='admin-login-email'>Email</label>
        <input
          id='admin-login-email'
          type='email'
          autoComplete='username'
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder='admin@gmail.com'
        />

        <label htmlFor='admin-login-password'>Password</label>
        <div style={{ position: 'relative' }}>
          <input
            id='admin-login-password'
            type={showPassword ? 'text' : 'password'}
            autoComplete='current-password'
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', paddingRight: '52px' }}
          />
          <button
            type='button'
            onClick={() => setShowPassword(!showPassword)}
            style={{
              position: 'absolute',
              right: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              border: 'none',
              background: 'transparent',
              color: '#2563eb',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <button type='submit' className='login-btn' disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Login'}
        </button>
        <p className='mt-4 text-right text-sm'>
          <Link
            to='/forgot-password'
            state={{ email, returnTo: '/admin/login', accountType: 'admin' }}
            className='font-semibold text-blue-700 hover:text-blue-900'
          >
            Forgot your password?
          </Link>
        </p>
      </form>
    </div>
  )
}

export default AdminLogin
