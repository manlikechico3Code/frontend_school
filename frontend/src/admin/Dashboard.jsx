import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './Admin.css'

const Dashboard = () => {
  const [counts, setCounts] = useState({ admissions: 0, students: 0, pending: 0 })
  const [academicYear, setAcademicYear] = useState('2026/2027')
  const [term, setTerm] = useState('First Term')
  const [schoolClass, setSchoolClass] = useState('JSS 1')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadCounts = async () => {
      try {
        const response = await fetch('/api/admissions')
        const admissions = await response.json()

        if (!response.ok) {
          throw new Error(admissions.message || 'Unable to load admission counts.')
        }

        setCounts({
          admissions: admissions.length,
          students: admissions.filter((admission) => admission.status === 'approved').length,
          pending: admissions.filter((admission) => admission.status === 'pending').length,
        })
      } catch (loadError) {
        setError(loadError.message || 'Unable to load admission counts.')
      } finally {
        setIsLoading(false)
      }
    }

    loadCounts()
  }, [])

  return (
    <div>
      <h1 className='text-3xl font-bold text-blue-950'>Dashboard</h1>
      <p className='mt-2 text-slate-600'>Admission and student overview.</p>

      <section className='mt-6 flex flex-col gap-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h2 className='text-lg font-bold text-blue-950'>Admission schedule</h2>
          <p className='mt-1 text-sm text-slate-600'>
            Set when the public admission link opens and closes.
          </p>
        </div>
        <Link
          to='/admin/admissions-window'
          className='inline-flex justify-center rounded-xl bg-blue-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700'
        >
          Set Admission Dates
        </Link>
      </section>

      {error && (
        <p role='alert' className='mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
          {error}
        </p>
      )}

      <section className='dashboard-cards' aria-label='School totals'>
        <article className='dash-card'>
          <h3>Total Admissions</h3>
          <p aria-live='polite'>{isLoading ? '—' : counts.admissions}</p>
          <span className='mt-2 block text-sm text-slate-500'>Applications received</span>
        </article>

        <article className='dash-card'>
          <h3>Total Students</h3>
          <p aria-live='polite'>{isLoading ? '—' : counts.students}</p>
          <span className='mt-2 block text-sm text-slate-500'>Approved student accounts</span>
        </article>

        <article className='dash-card'>
          <h3>Pending Applications</h3>
          <p aria-live='polite'>{isLoading ? '—' : counts.pending}</p>
          <span className='mt-2 block text-sm text-slate-500'>Awaiting approval or rejection</span>
        </article>
      </section>

      <section className='mt-8 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm'>
        <div>
          <h2 className='text-xl font-bold text-blue-950'>Course Registration &amp; Results</h2>
          <p className='mt-1 text-sm text-slate-600'>
            Choose an academic period and class to view the dashboard sections.
          </p>
        </div>

        <div className='mt-5 grid gap-4 sm:grid-cols-3'>
          <div>
            <label htmlFor='dashboard-academic-year' className='block text-sm font-semibold text-slate-700'>
              Academic Year
            </label>
            <select
              id='dashboard-academic-year'
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
            >
              <option>2025/2026</option>
              <option>2026/2027</option>
              <option>2027/2028</option>
            </select>
          </div>

          <div>
            <label htmlFor='dashboard-term' className='block text-sm font-semibold text-slate-700'>
              Term
            </label>
            <select
              id='dashboard-term'
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
            >
              <option>First Term</option>
              <option>Second Term</option>
              <option>Third Term</option>
            </select>
          </div>

          <div>
            <label htmlFor='dashboard-class' className='block text-sm font-semibold text-slate-700'>
              Class
            </label>
            <select
              id='dashboard-class'
              value={schoolClass}
              onChange={(event) => setSchoolClass(event.target.value)}
              className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
            >
              <option>JSS 1</option>
              <option>JSS 2</option>
              <option>JSS 3</option>
              <option>SS 1</option>
              <option>SS 2</option>
              <option>SS 3</option>
            </select>
          </div>
        </div>

        <div className='mt-5 grid gap-4 sm:grid-cols-2'>
          <article className='rounded-xl border border-blue-100 bg-blue-50/70 p-5'>
            <h3 className='font-bold text-blue-900'>Course Registration</h3>
            <p className='mt-2 text-sm text-slate-600'>
              {schoolClass} · {term} · {academicYear}
            </p>
            <p className='mt-2 text-xs text-slate-500'>Registration records are not connected yet.</p>
          </article>
          <article className='rounded-xl border border-blue-100 bg-blue-50/70 p-5'>
            <h3 className='font-bold text-blue-900'>Results</h3>
            <p className='mt-2 text-sm text-slate-600'>
              {schoolClass} · {term} · {academicYear}
            </p>
            <p className='mt-2 text-xs text-slate-500'>Result records are not connected yet.</p>
          </article>
        </div>
      </section>
    </div>
  )
}

export default Dashboard
