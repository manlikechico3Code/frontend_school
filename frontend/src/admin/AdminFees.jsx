import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const schoolClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']

async function readJson(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The fees service is unavailable. Please try again later.')
  }
  return response.json()
}

const formatAmount = (amount) => new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
}).format(Number(amount))

function AdminFees() {
  const navigate = useNavigate()
  const [fees, setFees] = useState([])
  const [receipts, setReceipts] = useState([])
  const [account, setAccount] = useState({ bankName: '', accountName: '', accountNumber: '' })
  const [feeTitle, setFeeTitle] = useState('')
  const [feeAmount, setFeeAmount] = useState('')
  const [feeDescription, setFeeDescription] = useState('')
  const [feeClasses, setFeeClasses] = useState([])
  const [editingFeeId, setEditingFeeId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [busyFeeId, setBusyFeeId] = useState('')
  const [busyReceiptId, setBusyReceiptId] = useState('')
  const [reviewNotes, setReviewNotes] = useState({})
  const paymentCounts = receipts.reduce((counts, receipt) => {
    counts[receipt.status] = (counts[receipt.status] || 0) + 1
    return counts
  }, { pending: 0, confirmed: 0, rejected: 0 })

  const loadFees = useCallback(async () => {
    const response = await fetch('/api/admin/fees')
    const result = await readJson(response)
    if (response.status === 401) {
      navigate('/signin', { replace: true })
      return
    }
    if (!response.ok) {
      throw new Error(result.message || 'Unable to load fees.')
    }
    setFees(result.fees)
    setAccount(result.account || { bankName: '', accountName: '', accountNumber: '' })
  }, [navigate])

  const loadReceipts = useCallback(async () => {
    const response = await fetch('/api/admin/fees/receipts')
    const result = await readJson(response)
    if (response.status === 401) {
      navigate('/signin', { replace: true })
      return
    }
    if (!response.ok) {
      throw new Error(result.message || 'Unable to load payment receipts.')
    }
    setReceipts(result.receipts)
  }, [navigate])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await Promise.all([loadFees(), loadReceipts()])
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Unable to load fees.')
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
  }, [loadFees, loadReceipts])

  const saveAccount = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSaving(true)
    try {
      const response = await fetch('/api/admin/fees/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(account),
      })
      const result = await readJson(response)
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to save the school account.')
      }
      setAccount(result.account)
      setNotice(result.message)
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the school account.')
    } finally {
      setIsSaving(false)
    }
  }

  const resetFeeForm = () => {
    setEditingFeeId('')
    setFeeTitle('')
    setFeeAmount('')
    setFeeDescription('')
    setFeeClasses([])
  }

  const toggleClass = (schoolClass) => {
    setFeeClasses((current) => (
      current.includes(schoolClass)
        ? current.filter((value) => value !== schoolClass)
        : [...current, schoolClass]
    ))
  }

  const submitFee = async (event) => {
    event.preventDefault()
    const publish = event.nativeEvent.submitter?.value === 'publish'
    setError('')
    setNotice('')
    if (feeClasses.length === 0) {
      setError('Select at least one class for this fee.')
      return
    }

    setIsSaving(true)
    const payload = {
      title: feeTitle,
      amount: Number(feeAmount),
      description: feeDescription,
      classes: feeClasses,
    }

    try {
      let response
      if (editingFeeId) {
        response = await fetch(`/api/admin/fees/${editingFeeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const updateResult = await readJson(response)
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(updateResult.message || 'Unable to update the fee draft.')
        }
        if (publish) {
          response = await fetch(`/api/admin/fees/${editingFeeId}/publish`, { method: 'POST' })
          const publishResult = await readJson(response)
          if (response.status === 401) {
            navigate('/signin', { replace: true })
            return
          }
          if (!response.ok) {
            throw new Error(publishResult.message || 'Unable to publish the fee.')
          }
          setNotice(publishResult.message)
        } else {
          setNotice(updateResult.message)
        }
      } else {
        response = await fetch('/api/admin/fees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, publish }),
        })
        const result = await readJson(response)
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to save the fee.')
        }
        setNotice(result.message)
      }

      resetFeeForm()
      await loadFees()
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the fee.')
    } finally {
      setIsSaving(false)
    }
  }

  const editDraft = (fee) => {
    setEditingFeeId(fee._id)
    setFeeTitle(fee.title)
    setFeeAmount(String(fee.amount))
    setFeeDescription(fee.description || '')
    setFeeClasses(fee.classes || [])
    setError('')
    setNotice(`Editing draft: ${fee.title}`)
  }

  const updateFee = async (fee, action) => {
    setError('')
    setNotice('')
    setBusyFeeId(fee._id)
    try {
      const response = action === 'publish'
        ? await fetch(`/api/admin/fees/${fee._id}/publish`, { method: 'POST' })
        : action === 'archive'
          ? await fetch(`/api/admin/fees/${fee._id}/archive`, { method: 'POST' })
          : await fetch(`/api/admin/fees/${fee._id}`, { method: 'DELETE' })
      const result = await readJson(response)
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update this fee.')
      }
      setNotice(result.message)
      await loadFees()
    } catch (updateError) {
      setError(updateError.message || 'Unable to update this fee.')
    } finally {
      setBusyFeeId('')
    }
  }

  const reviewReceipt = async (receipt, status) => {
    const reviewNote = reviewNotes[receipt._id] || ''
    if (status === 'rejected' && !reviewNote.trim()) {
      setError('Add a reason before rejecting a receipt.')
      return
    }

    setError('')
    setNotice('')
    setBusyReceiptId(receipt._id)
    try {
      const response = await fetch(`/api/admin/fees/receipts/${receipt._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewNote }),
      })
      const result = await readJson(response)
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to review this receipt.')
      }
      setNotice(result.message)
      await loadReceipts()
    } catch (reviewError) {
      setError(reviewError.message || 'Unable to review this receipt.')
    } finally {
      setBusyReceiptId('')
    }
  }

  return (
    <section className='max-w-5xl'>
      <h1 className='text-3xl font-bold text-blue-950'>Fees &amp; Payments</h1>
      <p className='mt-2 text-slate-600'>
        Publish school fees and track student payments by reviewing submitted teller receipts.
      </p>
      <a
        href='#payment-tracking'
        className='mt-4 inline-flex rounded-xl bg-blue-800 px-4 py-2 font-semibold text-white transition hover:bg-blue-700'
      >
        Review student payments
      </a>

      {error && (
        <p role='alert' className='mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>{error}</p>
      )}
      {notice && (
        <p role='status' className='mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>{notice}</p>
      )}

      <form onSubmit={saveAccount} className='mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <h2 className='text-xl font-bold text-blue-950'>Shared payment account</h2>
        <p className='mt-1 text-sm text-slate-600'>These details are shown to approved students for every published fee.</p>
        <div className='mt-4 grid gap-4 sm:grid-cols-3'>
          <div>
            <label htmlFor='fee-bank-name' className='block text-sm font-semibold text-slate-700'>Bank name</label>
            <input
              id='fee-bank-name'
              required
              maxLength={100}
              value={account.bankName}
              onChange={(event) => setAccount((current) => ({ ...current, bankName: event.target.value }))}
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
          <div>
            <label htmlFor='fee-account-name' className='block text-sm font-semibold text-slate-700'>Account name</label>
            <input
              id='fee-account-name'
              required
              maxLength={100}
              value={account.accountName}
              onChange={(event) => setAccount((current) => ({ ...current, accountName: event.target.value }))}
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
          <div>
            <label htmlFor='fee-account-number' className='block text-sm font-semibold text-slate-700'>Account number</label>
            <input
              id='fee-account-number'
              inputMode='numeric'
              pattern='[0-9]{6,20}'
              maxLength={20}
              required
              value={account.accountNumber}
              onChange={(event) => setAccount((current) => ({ ...current, accountNumber: event.target.value }))}
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
        </div>
        <button
          type='submit'
          disabled={isSaving}
          className='mt-4 rounded-xl border border-blue-300 px-5 py-3 font-bold text-blue-800 transition hover:bg-blue-50 disabled:opacity-60'
        >
          Save shared account
        </button>
      </form>

      <form onSubmit={submitFee} className='mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <h2 className='text-xl font-bold text-blue-950'>{editingFeeId ? 'Edit fee draft' : 'Add a fee'}</h2>
        <div className='mt-4 grid gap-4 sm:grid-cols-2'>
          <div>
            <label htmlFor='fee-title' className='block text-sm font-semibold text-slate-700'>Fee name</label>
            <input
              id='fee-title'
              required
              maxLength={100}
              value={feeTitle}
              onChange={(event) => setFeeTitle(event.target.value)}
              placeholder='e.g. First Term Tuition'
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
          <div>
            <label htmlFor='fee-amount' className='block text-sm font-semibold text-slate-700'>Amount (₦)</label>
            <input
              id='fee-amount'
              type='number'
              min='0.01'
              max='1000000000'
              step='0.01'
              required
              value={feeAmount}
              onChange={(event) => setFeeAmount(event.target.value)}
              placeholder='e.g. 25000'
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
          <fieldset className='sm:col-span-2'>
            <legend className='text-sm font-semibold text-slate-700'>Classes that should see this fee</legend>
            <div className='mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3'>
              {schoolClasses.map((schoolClass) => (
                <label key={schoolClass} className='flex items-center gap-2 rounded-lg border border-blue-100 px-3 py-2 text-sm text-slate-700'>
                  <input
                    type='checkbox'
                    checked={feeClasses.includes(schoolClass)}
                    onChange={() => toggleClass(schoolClass)}
                    className='h-4 w-4 accent-blue-800'
                  />
                  {schoolClass}
                </label>
              ))}
            </div>
          </fieldset>
          <div className='sm:col-span-2'>
            <label htmlFor='fee-description' className='block text-sm font-semibold text-slate-700'>Description or payment note (optional)</label>
            <textarea
              id='fee-description'
              rows={3}
              maxLength={500}
              value={feeDescription}
              onChange={(event) => setFeeDescription(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
        </div>
        <div className='mt-5 flex flex-wrap gap-3'>
          <button
            type='submit'
            value='draft'
            disabled={isSaving}
            className='rounded-xl border border-blue-300 px-5 py-3 font-bold text-blue-800 transition hover:bg-blue-50 disabled:opacity-60'
          >
            {isSaving ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type='submit'
            value='publish'
            disabled={isSaving || !account.bankName || !account.accountName || !account.accountNumber}
            className='rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
          >
            {isSaving ? 'Publishing...' : 'Publish to selected classes'}
          </button>
          {editingFeeId && (
            <button type='button' onClick={resetFeeForm} className='rounded-xl px-5 py-3 font-semibold text-slate-600 hover:bg-slate-100'>
              Cancel editing
            </button>
          )}
        </div>
      </form>

      <section className='mt-8 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <h2 className='text-xl font-bold text-blue-950'>Fee announcements</h2>
        {isLoading ? (
          <p className='mt-4 text-slate-600'>Loading fee announcements...</p>
        ) : fees.length === 0 ? (
          <p className='mt-4 text-slate-600'>No fees have been added yet.</p>
        ) : (
          <div className='mt-4 space-y-3'>
            {fees.map((fee) => {
              const isBusy = busyFeeId === fee._id
              return (
                <article key={fee._id} className='rounded-xl border border-blue-100 bg-blue-50/60 p-4'>
                  <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
                    <div>
                      <h3 className='font-bold text-blue-950'>{fee.title}</h3>
                      <p className='mt-1 font-semibold text-blue-800'>{formatAmount(fee.amount)}</p>
                      <p className='mt-1 text-sm text-slate-600'>Classes: {fee.classes.join(', ')}</p>
                      {fee.description && <p className='mt-2 whitespace-pre-wrap text-sm text-slate-600'>{fee.description}</p>}
                      <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                        fee.status === 'published'
                          ? 'bg-green-100 text-green-800'
                          : fee.status === 'archived'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {fee.status}
                      </span>
                    </div>
                    {fee.status !== 'archived' && (
                      <div className='flex flex-wrap gap-2'>
                        {fee.status === 'draft' ? (
                          <>
                            <button type='button' disabled={isBusy} onClick={() => editDraft(fee)} className='rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60'>
                              Edit
                            </button>
                            <button type='button' disabled={isBusy} onClick={() => updateFee(fee, 'publish')} className='rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60'>
                              {isBusy ? 'Publishing...' : 'Publish'}
                            </button>
                            <button type='button' disabled={isBusy} onClick={() => updateFee(fee, 'delete')} className='rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60'>
                              Delete
                            </button>
                          </>
                        ) : (
                          <button type='button' disabled={isBusy} onClick={() => updateFee(fee, 'archive')} className='rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60'>
                            {isBusy ? 'Withdrawing...' : 'Withdraw'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section id='payment-tracking' className='mt-8 scroll-mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <h2 className='text-xl font-bold text-blue-950'>Student payment tracking</h2>
        <p className='mt-1 text-sm text-slate-600'>Review student uploads and confirm or reject them. An upload alone does not mark a fee as paid.</p>
        <div className='mt-4 grid gap-3 sm:grid-cols-3' aria-label='Payment receipt status summary'>
          <div className='rounded-xl border border-amber-200 bg-amber-50 p-4'>
            <p className='text-sm font-semibold text-amber-800'>Pending review</p>
            <p className='mt-1 text-2xl font-bold text-amber-950'>{paymentCounts.pending}</p>
          </div>
          <div className='rounded-xl border border-green-200 bg-green-50 p-4'>
            <p className='text-sm font-semibold text-green-800'>Confirmed payments</p>
            <p className='mt-1 text-2xl font-bold text-green-950'>{paymentCounts.confirmed}</p>
          </div>
          <div className='rounded-xl border border-red-200 bg-red-50 p-4'>
            <p className='text-sm font-semibold text-red-800'>Rejected receipts</p>
            <p className='mt-1 text-2xl font-bold text-red-950'>{paymentCounts.rejected}</p>
          </div>
        </div>
        <p className='mt-3 text-xs text-slate-500'>Counts reflect the latest receipts shown below.</p>
        {isLoading ? (
          <p className='mt-4 text-slate-600'>Loading payment receipts...</p>
        ) : receipts.length === 0 ? (
          <p className='mt-4 text-slate-600'>No student payment receipts have been submitted.</p>
        ) : (
          <div className='mt-4 space-y-4'>
            {receipts.map((receipt) => {
              const isBusy = busyReceiptId === receipt._id
              return (
                <article key={receipt._id} className='rounded-xl border border-blue-100 bg-blue-50/60 p-4'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div>
                      <h3 className='font-bold text-blue-950'>{receipt.applicantId?.name || 'Student account'}</h3>
                      <p className='mt-1 text-sm text-slate-600'>
                        {receipt.applicantId?.email} · {receipt.applicantId?.course}
                      </p>
                      <p className='mt-2 text-sm font-semibold text-slate-800'>
                        {receipt.feeId?.title} · {receipt.feeId ? formatAmount(receipt.feeId.amount) : ''}
                      </p>
                      <p className='mt-1 text-xs text-slate-500'>
                        Submitted {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(receipt.submittedAt))}
                      </p>
                      <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                        receipt.status === 'confirmed'
                          ? 'bg-green-100 text-green-800'
                          : receipt.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {receipt.status === 'confirmed' ? 'Payment confirmed' : receipt.status === 'pending' ? 'Pending review' : 'Rejected'}
                      </span>
                    </div>
                    <a
                      href={`/api/admin/fees/receipts/${receipt._id}/file`}
                      className='rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100'
                    >
                      Download receipt
                    </a>
                  </div>
                  {receipt.reviewNote && (
                    <p className='mt-3 rounded-lg bg-white p-3 text-sm text-slate-700'>
                      <span className='font-semibold'>Review note:</span> {receipt.reviewNote}
                    </p>
                  )}
                  {receipt.status === 'pending' && (
                    <div className='mt-4 border-t border-blue-100 pt-4'>
                      <label htmlFor={`receipt-note-${receipt._id}`} className='block text-sm font-semibold text-slate-700'>
                        Rejection reason (required only when rejecting)
                      </label>
                      <textarea
                        id={`receipt-note-${receipt._id}`}
                        rows={2}
                        maxLength={500}
                        value={reviewNotes[receipt._id] || ''}
                        onChange={(event) => setReviewNotes((current) => ({ ...current, [receipt._id]: event.target.value }))}
                        className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                      />
                      <div className='mt-3 flex flex-wrap gap-2'>
                        <button
                          type='button'
                          disabled={isBusy}
                          onClick={() => reviewReceipt(receipt, 'confirmed')}
                          className='rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-600 disabled:opacity-60'
                        >
                          {isBusy ? 'Saving...' : 'Confirm payment'}
                        </button>
                        <button
                          type='button'
                          disabled={isBusy}
                          onClick={() => reviewReceipt(receipt, 'rejected')}
                          className='rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60'
                        >
                          {isBusy ? 'Saving...' : 'Reject receipt'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

export default AdminFees
