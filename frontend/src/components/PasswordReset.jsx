import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import cssLogo from '../assets/csslogo.jpeg'

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The password recovery service is unavailable. Try again later.')
  }

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.message || 'Password recovery failed.')
  }
  return result
}

function PasswordReset() {
  const location = useLocation()
  const returnTo = location.state?.returnTo || '/signin'
  const accountType = location.state?.accountType
  const [email, setEmail] = useState(location.state?.email || '')
  const [step, setStep] = useState('email')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const emailInput = useRef(null)
  const codeInput = useRef(null)
  const passwordInput = useRef(null)
  const confirmPasswordInput = useRef(null)

  const requestCode = async () => {
    setError('')
    setMessage('')
    if (!emailInput.current.reportValidity()) return

    setIsSubmitting(true)
    try {
      const result = await postJson('/api/password-reset/request', {
        email,
        ...(accountType === 'admin' ? { accountType } : {}),
      })
      setMessage(result.message)
      setStep('code')
    } catch (requestError) {
      setError(requestError.message || 'Unable to send a password reset code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const verifyCode = async () => {
    setError('')
    setMessage('')
    if (!codeInput.current.reportValidity()) return

    setIsSubmitting(true)
    try {
      const result = await postJson('/api/password-reset/verify', {
        email,
        code,
        ...(accountType ? { accountType } : {}),
      })
      setMessage(result.message)
      setStep('password')
    } catch (confirmError) {
      setError(confirmError.message || 'Unable to verify the reset code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const savePassword = async () => {
    setError('')
    setMessage('')
    if (!passwordInput.current.reportValidity() || !confirmPasswordInput.current.reportValidity()) return
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await postJson('/api/password-reset/confirm', {
        email,
        newPassword,
        ...(accountType ? { accountType } : {}),
      })
      setMessage(result.message)
      setStep('complete')
    } catch (resetError) {
      setError(resetError.message || 'Unable to save the new password.')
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
        <p className='text-sm font-bold uppercase tracking-[0.3em] text-blue-700'>
          CSS Ukpo Portal
        </p>
        <h1 className='mt-3 text-3xl font-black text-blue-950'>
          {step === 'email' && 'Forgot your password?'}
          {step === 'code' && 'Enter your code'}
          {step === 'password' && 'Create a new password'}
          {step === 'complete' && 'Password updated'}
        </h1>
        <p className='mt-2 text-slate-600'>
          {step === 'email' && 'Enter the email address linked to your account.'}
          {step === 'code' && `Enter the six-digit code sent to ${email}.`}
          {step === 'password' && 'Choose a new password for your account.'}
          {step === 'complete' && 'Your new password is saved. Please sign in with it.'}
        </p>

        {step === 'email' && (
          <div className='mt-6 space-y-4'>
            <div>
              <label htmlFor='reset-email' className='block text-sm font-semibold text-slate-700'>
                Email
              </label>
              <input
                ref={emailInput}
                id='reset-email'
                type='email'
                autoComplete='email'
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
            </div>
          </div>
        )}

        {step === 'code' && (
          <div className='mt-6 space-y-4'>
            <div>
              <label htmlFor='reset-code' className='block text-sm font-semibold text-slate-700'>
                Verification code
              </label>
              <input
                ref={codeInput}
                id='reset-code'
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
          </div>
        )}

        {step === 'password' && (
          <div className='mt-6 space-y-4'>
            <div>
              <label htmlFor='reset-new-password' className='block text-sm font-semibold text-slate-700'>
                New password
              </label>
              <input
                ref={passwordInput}
                id='reset-new-password'
                type='password'
                autoComplete='new-password'
                minLength={8}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
              <p className='mt-1 text-xs text-slate-500'>Use at least 8 characters.</p>
            </div>
            <div>
              <label htmlFor='reset-confirm-password' className='block text-sm font-semibold text-slate-700'>
                Confirm new password
              </label>
              <input
                ref={confirmPasswordInput}
                id='reset-confirm-password'
                type='password'
                autoComplete='new-password'
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
              />
            </div>
          </div>
        )}

        {message && (
          <p role='status' className='mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800'>
            {message}
          </p>
        )}
        {error && (
          <p role='alert' className='mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700'>
            {error}
          </p>
        )}

        {step === 'email' && (
          <button
            type='button'
            onClick={requestCode}
            disabled={isSubmitting}
            className='mt-6 w-full rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
          >
            {isSubmitting ? 'Sending code...' : 'Email me a reset code'}
          </button>
        )}
        {step === 'code' && (
          <div className='mt-6 space-y-2'>
            <button
              type='button'
              onClick={verifyCode}
              disabled={isSubmitting}
              className='w-full rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
            >
              {isSubmitting ? 'Checking code...' : 'Verify code'}
            </button>
            <button
              type='button'
              onClick={() => {
                setStep('email')
                setCode('')
                setMessage('')
                setError('')
              }}
              className='w-full px-4 py-2 text-sm font-semibold text-blue-800 hover:text-blue-950'
            >
              Use a different email or request another code
            </button>
          </div>
        )}
        {step === 'password' && (
          <button
            type='button'
            onClick={savePassword}
            disabled={isSubmitting}
            className='mt-6 w-full rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
          >
            {isSubmitting ? 'Saving password...' : 'Save new password'}
          </button>
        )}
        {step === 'complete' && (
          <Link
            to={returnTo}
            state={{ email }}
            className='mt-6 block w-full rounded-xl bg-blue-800 px-6 py-3 text-center font-bold text-white transition hover:bg-blue-700'
          >
            Back to sign in
          </Link>
        )}

        {step !== 'complete' && (
          <Link
            to={returnTo}
            state={{ email }}
            className='mt-5 block text-center text-sm font-semibold text-blue-700 hover:text-blue-900'
          >
            Back to sign in
          </Link>
        )}
      </section>
    </main>
  )
}

export default PasswordReset
