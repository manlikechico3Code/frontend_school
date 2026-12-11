import { useState } from 'react'
import { Link } from 'react-router-dom'
import cssLogo from '../assets/csslogo.jpeg'

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The staff setup service is unavailable. Please try again later.')
  }

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.message || 'Staff account setup failed.')
  }
  return result
}

function StaffSetup() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [setupToken, setSetupToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [step, setStep] = useState('verify')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const verifyCode = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSubmitting(true)

    try {
      const result = await postJson('/api/staff/setup/verify', { email, code })
      setSetupToken(result.setupToken)
      setMessage(result.message)
      setStep('password')
    } catch (verifyError) {
      setError(verifyError.message || 'Unable to verify the setup code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const createPassword = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await postJson('/api/staff/setup/complete', {
        email,
        setupToken,
        password,
      })
      setMessage(result.message)
      setStep('complete')
    } catch (setupError) {
      setError(setupError.message || 'Unable to create the staff account password.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className='relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-blue-950 px-6 py-12'>
      <div aria-hidden='true' className='absolute inset-0'>
        <img src={cssLogo} alt='' className='h-full w-full object-cover opacity-25' />
        <div className='absolute inset-0 bg-gradient-to-br from-blue-950/90 via-blue-900/75 to-slate-950/90' />
      </div>

      <section className='relative w-full max-w-md rounded-3xl border border-white/60 bg-white/95 p-8 shadow-2xl backdrop-blur-md'>
        <p className='text-sm font-bold uppercase tracking-[0.3em] text-blue-700'>CSS Ukpo Portal</p>
        <h1 className='mt-3 text-3xl font-black text-blue-950'>
          {step === 'verify' && 'Set up staff account'}
          {step === 'password' && 'Create your password'}
          {step === 'complete' && 'Account ready'}
        </h1>
        <p className='mt-2 text-slate-600'>
          {step === 'verify' && 'Enter the email address the administrator invited and the six-digit code from your email.'}
          {step === 'password' && 'Choose a password to finish activating your staff account.'}
          {step === 'complete' && 'Your staff account is ready. Sign in with your email and new password.'}
        </p>

        {error && (
          <p role='alert' className='mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700'>{error}</p>
        )}
        {message && (
          <p role='status' className='mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800'>{message}</p>
        )}

        {step === 'verify' && (
          <form onSubmit={verifyCode} className='mt-6 space-y-4'>
            <div>
              <label htmlFor='staff-setup-email' className='block text-sm font-semibold text-slate-700'>
                Staff email
              </label>
              <input
                id='staff-setup-email'
                type='email'
                autoComplete='email'
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
            </div>
            <div>
              <label htmlFor='staff-setup-code' className='block text-sm font-semibold text-slate-700'>
                Email verification code
              </label>
              <input
                id='staff-setup-code'
                type='text'
                inputMode='numeric'
                autoComplete='one-time-code'
                pattern='[0-9]{6}'
                maxLength={6}
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
            </div>
            <button
              type='submit'
              disabled={isSubmitting}
              className='w-full rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
            >
              {isSubmitting ? 'Verifying code...' : 'Verify code'}
            </button>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={createPassword} className='mt-6 space-y-4'>
            <div>
              <label htmlFor='staff-new-password' className='block text-sm font-semibold text-slate-700'>
                New password
              </label>
              <input
                id='staff-new-password'
                type='password'
                autoComplete='new-password'
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
              <p className='mt-1 text-xs text-slate-500'>Use at least 8 characters.</p>
            </div>
            <div>
              <label htmlFor='staff-confirm-password' className='block text-sm font-semibold text-slate-700'>
                Confirm password
              </label>
              <input
                id='staff-confirm-password'
                type='password'
                autoComplete='new-password'
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
            </div>
            <button
              type='submit'
              disabled={isSubmitting}
              className='w-full rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
            >
              {isSubmitting ? 'Creating account...' : 'Create staff account'}
            </button>
          </form>
        )}

        {step === 'complete' ? (
          <Link
            to='/signin'
            state={{ email }}
            className='mt-6 block w-full rounded-xl bg-blue-800 px-6 py-3 text-center font-bold text-white transition hover:bg-blue-700'
          >
            Go to sign in
          </Link>
        ) : (
          <Link to='/signin' className='mt-6 block text-center text-sm font-semibold text-blue-700 hover:text-blue-900'>
            Back to sign in
          </Link>
        )}
      </section>
    </main>
  )
}

export default StaffSetup
