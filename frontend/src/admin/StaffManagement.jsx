import { useCallback, useEffect, useRef, useState } from 'react'

const schoolClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']

async function readJson(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The staff account service is unavailable. Please try again later.')
  }
  return response.json()
}

function StaffManagement() {
  const [staffAccounts, setStaffAccounts] = useState([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [subjects, setSubjects] = useState('')
  const [classes, setClasses] = useState([])
  const [passportPhoto, setPassportPhoto] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [busyStaffId, setBusyStaffId] = useState('')
  const photoInput = useRef(null)

  const loadStaff = useCallback(async () => {
    const response = await fetch('/api/admin/staff')
    const result = await readJson(response)
    if (!response.ok) {
      throw new Error(result.message || 'Unable to load staff accounts.')
    }
    setStaffAccounts(result.staff)
  }, [])

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        await loadStaff()
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Unable to load staff accounts.')
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    load()
    return () => {
      active = false
    }
  }, [loadStaff])

  const createStaff = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (classes.length === 0) {
      setError('Select at least one class for this staff member.')
      return
    }
    setIsSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('name', name)
      formData.append('email', email)
      formData.append('phone', phone)
      formData.append('subjects', JSON.stringify(subjects.split(',').map((subject) => subject.trim()).filter(Boolean)))
      formData.append('classes', JSON.stringify(classes))
      if (passportPhoto) {
        formData.append('passportPhoto', passportPhoto)
      }

      const response = await fetch('/api/admin/staff', {
        method: 'POST',
        body: formData,
      })
      const result = await readJson(response)
      if (result.staff) {
        await loadStaff()
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to create the staff account.')
      }

      setName('')
      setEmail('')
      setPhone('')
      setSubjects('')
      setClasses([])
      setPassportPhoto(null)
      if (photoInput.current) {
        photoInput.current.value = ''
      }
      setNotice(result.message)
      await loadStaff()
    } catch (createError) {
      setError(createError.message || 'Unable to create the staff account.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const toggleClass = (schoolClass) => {
    setClasses((currentClasses) => (
      currentClasses.includes(schoolClass)
        ? currentClasses.filter((item) => item !== schoolClass)
        : [...currentClasses, schoolClass]
    ))
  }

  const updateStaff = async (staff, action) => {
    setError('')
    setNotice('')
    setBusyStaffId(staff._id || staff.id)
    const staffId = staff._id || staff.id

    try {
      const response = action === 'resend'
        ? await fetch(`/api/admin/staff/${staffId}/resend-invitation`, { method: 'POST' })
        : await fetch(`/api/admin/staff/${staffId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: staff.status === 'active' ? 'disabled' : 'active' }),
        })
      const result = await readJson(response)
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update the staff account.')
      }

      setNotice(result.message)
      await loadStaff()
    } catch (updateError) {
      setError(updateError.message || 'Unable to update the staff account.')
    } finally {
      setBusyStaffId('')
    }
  }

  return (
    <section className='max-w-5xl'>
      <h1 className='text-3xl font-bold text-blue-950'>Staff Accounts</h1>
      <p className='mt-2 text-slate-600'>
        Save each staff member’s contact details, teaching subjects, assigned classes, and passport photo. Staff numbers are assigned automatically; they receive a one-time setup code and choose their own password.
      </p>

      {error && (
        <p role='alert' className='mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>{error}</p>
      )}
      {notice && (
        <p role='status' className='mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>{notice}</p>
      )}

      <form onSubmit={createStaff} className='mt-6 grid gap-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6'>
        <div>
          <label htmlFor='staff-name' className='block text-sm font-semibold text-slate-700'>Staff name</label>
          <input
            id='staff-name'
            type='text'
            autoComplete='name'
            maxLength={100}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
          />
        </div>
        <div>
          <label htmlFor='staff-email' className='block text-sm font-semibold text-slate-700'>Staff email</label>
          <input
            id='staff-email'
            type='email'
            autoComplete='email'
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
          />
        </div>
        <div>
          <label htmlFor='staff-phone' className='block text-sm font-semibold text-slate-700'>Phone number</label>
          <input
            id='staff-phone'
            type='tel'
            autoComplete='tel'
            pattern='[0-9+() -]{7,20}'
            maxLength={20}
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder='+234 800 000 0000'
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
          />
        </div>
        <div>
          <label htmlFor='staff-subjects' className='block text-sm font-semibold text-slate-700'>Subject(s) taught</label>
          <input
            id='staff-subjects'
            type='text'
            required
            value={subjects}
            onChange={(event) => setSubjects(event.target.value)}
            placeholder='e.g. Mathematics, Basic Science'
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
          />
          <p className='mt-1 text-xs text-slate-500'>Separate multiple subjects with commas.</p>
        </div>
        <fieldset className='sm:col-span-2'>
          <legend className='text-sm font-semibold text-slate-700'>Class(es) taught</legend>
          <div className='mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3'>
            {schoolClasses.map((schoolClass) => (
              <label key={schoolClass} className='flex items-center gap-2 rounded-lg border border-blue-100 px-3 py-2 text-sm text-slate-700'>
                <input
                  type='checkbox'
                  checked={classes.includes(schoolClass)}
                  onChange={() => toggleClass(schoolClass)}
                  className='h-4 w-4 accent-blue-800'
                />
                {schoolClass}
              </label>
            ))}
          </div>
        </fieldset>
        <div className='sm:col-span-2'>
          <label htmlFor='staff-passport-photo' className='block text-sm font-semibold text-slate-700'>Passport photo</label>
          <input
            ref={photoInput}
            id='staff-passport-photo'
            type='file'
            accept='image/jpeg,image/png'
            required
            onChange={(event) => setPassportPhoto(event.target.files?.[0] || null)}
            className='mt-2 block w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-2 file:font-semibold file:text-blue-800'
          />
          <p className='mt-1 text-xs text-slate-500'>JPEG or PNG, maximum 2 MB.</p>
        </div>
        <div className='sm:col-span-2'>
          <button
            type='submit'
            disabled={isSubmitting}
            className='rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
          >
            {isSubmitting ? 'Creating account...' : 'Create staff account and send code'}
          </button>
        </div>
      </form>

      <section className='mt-8 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <h2 className='text-xl font-bold text-blue-950'>Staff directory</h2>
        {isLoading ? (
          <p className='mt-4 text-slate-600'>Loading staff accounts...</p>
        ) : staffAccounts.length === 0 ? (
          <p className='mt-4 text-slate-600'>No staff accounts have been created yet.</p>
        ) : (
          <div className='mt-4 space-y-3'>
            {staffAccounts.map((staff) => {
              const staffId = staff._id || staff.id
              const isBusy = busyStaffId === staffId
              return (
                <article key={staffId} className='flex flex-col gap-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between'>
                  <div>
                    <div className='flex items-start gap-4'>
                      {staff.hasPassportPhoto && (
                        <img
                          src={`/api/admin/staff/${staffId}/photo`}
                          alt={`${staff.name} passport photo`}
                          className='h-16 w-16 rounded-lg border border-blue-200 object-cover'
                        />
                      )}
                      <div>
                        <h3 className='font-bold text-blue-950'>{staff.name}</h3>
                        <p className='mt-1 text-sm font-semibold text-blue-800'>Staff number: {staff.staffNumber || 'Assigning...'}</p>
                        <p className='mt-1 text-sm text-slate-600'>{staff.email}</p>
                        <p className='mt-1 text-sm text-slate-600'>{staff.phone}</p>
                      </div>
                    </div>
                    <p className='mt-3 text-sm text-slate-700'><span className='font-semibold'>Subjects:</span> {staff.subjects?.join(', ')}</p>
                    <p className='mt-1 text-sm text-slate-700'><span className='font-semibold'>Classes:</span> {staff.classes?.join(', ')}</p>
                    <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                      staff.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : staff.status === 'disabled'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}>
                      {staff.status === 'pending' ? 'Invitation pending' : staff.status}
                    </span>
                  </div>
                  <div className='flex flex-wrap gap-2'>
                    {staff.status === 'pending' ? (
                      <button
                        type='button'
                        disabled={isBusy}
                        onClick={() => updateStaff(staff, 'resend')}
                        className='rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60'
                      >
                        {isBusy ? 'Sending...' : 'Resend code'}
                      </button>
                    ) : (
                      <button
                        type='button'
                        disabled={isBusy}
                        onClick={() => updateStaff(staff, 'status')}
                        className='rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60'
                      >
                        {isBusy ? 'Saving...' : staff.status === 'active' ? 'Disable account' : 'Enable account'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

export default StaffManagement
