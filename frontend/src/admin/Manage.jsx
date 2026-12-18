import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const schoolClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']
const emptyStudentForm = {
  name: '',
  email: '',
  phone: '',
  state: '',
  localGovernment: '',
  gender: '',
  parentName: '',
  previousSchool: '',
  course: 'JSS 1',
  studyStream: '',
  message: '',
}

async function readJson(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The student management service is unavailable. Please try again later.')
  }
  return response.json()
}

function Manage() {
  const navigate = useNavigate()
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('active')
  const [editingStudent, setEditingStudent] = useState(null)
  const [form, setForm] = useState(emptyStudentForm)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [busyStudentId, setBusyStudentId] = useState('')

  const loadStudents = useCallback(async () => {
    const response = await fetch('/api/admin/students', { cache: 'no-store' })
    const result = await readJson(response)
    if (response.status === 401) {
      navigate('/admin/login', { replace: true })
      return
    }
    if (!response.ok) {
      throw new Error(result.message || 'Unable to load approved students.')
    }
    setStudents(result.students || [])
  }, [navigate])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await loadStudents()
      } catch (loadError) {
        if (active) setError(loadError.message || 'Unable to load approved students.')
      } finally {
        if (active) setIsLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [loadStudents])

  const visibleStudents = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesClass = classFilter === 'all' || student.course === classFilter
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'active' ? student.isActive : !student.isActive)
      const searchableText = [
        student.name,
        student.email,
        student.phone,
        student.course,
        student.studyStream,
      ].join(' ').toLowerCase()
      return matchesClass && matchesStatus && searchableText.includes(normalizedSearch)
    })
  }, [classFilter, search, statusFilter, students])

  const activeCount = students.filter((student) => student.isActive).length
  const inactiveCount = students.length - activeCount

  const startEditing = (student) => {
    setEditingStudent(student)
    setForm({
      name: student.name || '',
      email: student.email || '',
      phone: student.phone || '',
      state: student.state || '',
      localGovernment: student.localGovernment || '',
      gender: student.gender || '',
      parentName: student.parentName || '',
      previousSchool: student.previousSchool || '',
      course: student.course || 'JSS 1',
      studyStream: student.studyStream || '',
      message: student.message || '',
    })
    setError('')
    setNotice('')
  }

  const saveStudent = async (event) => {
    event.preventDefault()
    if (!editingStudent) return

    setError('')
    setNotice('')
    setIsSaving(true)
    try {
      const response = await fetch(`/api/admin/students/${encodeURIComponent(editingStudent.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const result = await readJson(response)
      if (response.status === 401) {
        navigate('/admin/login', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update student details.')
      }

      setStudents((current) => current.map((student) => (
        student.id === result.student.id ? result.student : student
      )))
      setEditingStudent(null)
      setNotice(result.message)
    } catch (saveError) {
      setError(saveError.message || 'Unable to update student details.')
    } finally {
      setIsSaving(false)
    }
  }

  const setStudentActive = async (student) => {
    const nextIsActive = !student.isActive
    const action = nextIsActive ? 'reactivate' : 'deactivate'
    if (!window.confirm(`Are you sure you want to ${action} ${student.name}'s student account?`)) return

    setError('')
    setNotice('')
    setBusyStudentId(student.id)
    try {
      const response = await fetch(`/api/admin/students/${encodeURIComponent(student.id)}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextIsActive }),
      })
      const result = await readJson(response)
      if (response.status === 401) {
        navigate('/admin/login', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || `Unable to ${action} student account.`)
      }
      setStudents((current) => current.map((item) => (
        item.id === result.student.id ? result.student : item
      )))
      setNotice(result.message)
    } catch (statusError) {
      setError(statusError.message || `Unable to ${action} student account.`)
    } finally {
      setBusyStudentId('')
    }
  }

  return (
    <section className='max-w-6xl'>
      <h1 className='text-3xl font-bold text-blue-950'>Manage Students</h1>
      <p className='mt-2 text-slate-600'>
        Approved students and their class records. Applicant decisions remain in Approvals.
      </p>

      <div className='mt-6 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-xl border border-blue-200 bg-white p-4'>
          <p className='text-sm font-semibold text-slate-600'>Approved students</p>
          <p className='mt-1 text-2xl font-bold text-blue-950'>{students.length}</p>
        </div>
        <div className='rounded-xl border border-green-200 bg-green-50 p-4'>
          <p className='text-sm font-semibold text-green-800'>Active accounts</p>
          <p className='mt-1 text-2xl font-bold text-green-950'>{activeCount}</p>
        </div>
        <div className='rounded-xl border border-slate-200 bg-slate-50 p-4'>
          <p className='text-sm font-semibold text-slate-600'>Deactivated accounts</p>
          <p className='mt-1 text-2xl font-bold text-slate-900'>{inactiveCount}</p>
        </div>
      </div>

      {error && <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>{error}</p>}
      {notice && <p role='status' className='mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>{notice}</p>}

      <section className='mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6'>
        <div className='grid gap-4 md:grid-cols-[minmax(0,1fr)_12rem_12rem]'>
          <div>
            <label htmlFor='student-search' className='block text-sm font-semibold text-slate-700'>Search students</label>
            <input
              id='student-search'
              type='search'
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder='Name, email, phone, class, or option'
              className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
            />
          </div>
          <div>
            <label htmlFor='student-class-filter' className='block text-sm font-semibold text-slate-700'>Class</label>
            <select
              id='student-class-filter'
              value={classFilter}
              onChange={(event) => setClassFilter(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
            >
              <option value='all'>All classes</option>
              {schoolClasses.map((schoolClass) => <option key={schoolClass} value={schoolClass}>{schoolClass}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor='student-status-filter' className='block text-sm font-semibold text-slate-700'>Account status</label>
            <select
              id='student-status-filter'
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
            >
              <option value='active'>Active</option>
              <option value='inactive'>Deactivated</option>
              <option value='all'>All accounts</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <p role='status' className='mt-6 text-slate-600'>Loading approved students...</p>
        ) : visibleStudents.length === 0 ? (
          <p className='mt-6 rounded-xl bg-slate-50 p-5 text-slate-600'>
            {students.length === 0 ? 'No approved students are on the register yet.' : 'No students match these filters.'}
          </p>
        ) : (
          <div className='mt-5 overflow-x-auto'>
            <table className='w-full min-w-[760px] border-collapse text-left'>
              <thead>
                <tr className='border-b border-blue-100 text-sm text-slate-600'>
                  <th scope='col' className='px-3 py-3 font-semibold'>Student</th>
                  <th scope='col' className='px-3 py-3 font-semibold'>Class</th>
                  <th scope='col' className='px-3 py-3 font-semibold'>Contact</th>
                  <th scope='col' className='px-3 py-3 font-semibold'>Account</th>
                  <th scope='col' className='px-3 py-3 font-semibold'>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => (
                  <tr key={student.id} className='border-b border-slate-100 align-top'>
                    <td className='px-3 py-4'>
                      <p className='font-bold text-blue-950'>{student.name}</p>
                      <p className='mt-1 text-sm text-slate-600'>{student.email}</p>
                    </td>
                    <td className='px-3 py-4'>
                      <p className='font-semibold text-slate-800'>{student.course}</p>
                      {student.studyStream && <p className='mt-1 text-sm text-slate-600'>{student.studyStream}</p>}
                    </td>
                    <td className='px-3 py-4 text-sm text-slate-700'>
                      {student.phone}
                      <p className='mt-1 text-slate-500'>{student.state || 'State not provided'}</p>
                    </td>
                    <td className='px-3 py-4'>
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                        student.isActive ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {student.applicantPortalDisabled ? 'Admin-only' : student.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className='px-3 py-4'>
                      <div className='flex flex-wrap gap-2'>
                        <button
                          type='button'
                          onClick={() => startEditing(student)}
                          className='rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50'
                        >
                          Edit
                        </button>
                        {!student.applicantPortalDisabled && (
                          <button
                            type='button'
                            disabled={busyStudentId === student.id}
                            onClick={() => setStudentActive(student)}
                            className={`rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60 ${
                              student.isActive
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-green-200 text-green-700 hover:bg-green-50'
                            }`}
                          >
                            {busyStudentId === student.id
                              ? 'Saving...'
                              : student.isActive ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className='mt-3 text-sm text-slate-500'>Showing {visibleStudents.length} of {students.length} approved students.</p>
          </div>
        )}
      </section>

      {editingStudent && (
        <div className='fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 sm:p-8'>
          <section
            role='dialog'
            aria-modal='true'
            aria-labelledby='edit-student-title'
            className='my-auto w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7'
          >
            <div className='flex items-start justify-between gap-4'>
              <div>
                <h2 id='edit-student-title' className='text-2xl font-bold text-blue-950'>Edit student profile</h2>
                <p className='mt-1 text-sm text-slate-600'>Update approved student details and class placement.</p>
              </div>
              <button
                type='button'
                onClick={() => setEditingStudent(null)}
                disabled={isSaving}
                aria-label='Close edit form'
                className='rounded-lg px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100'
              >
                Close
              </button>
            </div>
            <form onSubmit={saveStudent} className='mt-5 grid gap-4 sm:grid-cols-2'>
              {[
                ['name', 'Full name', 'text'],
                ['email', 'Email', 'email'],
                ['phone', 'Phone', 'tel'],
                ['state', 'State', 'text'],
                ['localGovernment', 'Local government area', 'text'],
                ['gender', 'Gender', 'text'],
                ['parentName', 'Parent or guardian', 'text'],
                ['previousSchool', 'Previous school', 'text'],
              ].map(([field, label, type]) => (
                <div key={field}>
                  <label htmlFor={`managed-student-${field}`} className='block text-sm font-semibold text-slate-700'>{label}</label>
                  <input
                    id={`managed-student-${field}`}
                    type={type}
                    required={['name', 'email', 'phone'].includes(field)}
                    maxLength={field === 'email' ? 254 : field === 'phone' ? 30 : 120}
                    value={form[field]}
                    onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                    className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
                  />
                </div>
              ))}
              <div>
                <label htmlFor='managed-student-course' className='block text-sm font-semibold text-slate-700'>Class</label>
                <select
                  id='managed-student-course'
                  required
                  value={form.course}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    course: event.target.value,
                    studyStream: event.target.value.startsWith('SS ') ? current.studyStream : '',
                  }))}
                  className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                >
                  {schoolClasses.map((schoolClass) => <option key={schoolClass} value={schoolClass}>{schoolClass}</option>)}
                </select>
              </div>
              {form.course.startsWith('SS ') && (
                <div>
                  <label htmlFor='managed-student-stream' className='block text-sm font-semibold text-slate-700'>Senior school option</label>
                  <select
                    id='managed-student-stream'
                    required
                    value={form.studyStream}
                    onChange={(event) => setForm((current) => ({ ...current, studyStream: event.target.value }))}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                  >
                    <option value=''>Choose Arts or Science</option>
                    <option value='Arts'>Arts</option>
                    <option value='Science'>Science</option>
                  </select>
                </div>
              )}
              <div className='sm:col-span-2'>
                <label htmlFor='managed-student-message' className='block text-sm font-semibold text-slate-700'>Additional note</label>
                <textarea
                  id='managed-student-message'
                  rows={3}
                  maxLength={1000}
                  value={form.message}
                  onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
                  className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900'
                />
              </div>
              <div className='flex justify-end gap-3 sm:col-span-2'>
                <button
                  type='button'
                  onClick={() => setEditingStudent(null)}
                  disabled={isSaving}
                  className='rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60'
                >
                  Cancel
                </button>
                <button
                  type='submit'
                  disabled={isSaving}
                  className='rounded-xl bg-blue-800 px-5 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-60'
                >
                  {isSaving ? 'Saving...' : 'Save student'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default Manage
