import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './Admin.css'

const toLocalDateTime = (value) => {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

function ExamManagement() {
  const navigate = useNavigate()
  const [examType, setExamType] = useState('entrance')
  const [schoolLevel, setSchoolLevel] = useState('junior')
  const [examAt, setExamAt] = useState('')
  const [venue, setVenue] = useState('')
  const [instructions, setInstructions] = useState('')
  const [timetableEntries, setTimetableEntries] = useState([])
  const [publishedAt, setPublishedAt] = useState(null)
  const [isPublished, setIsPublished] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [hasLoadedTimetable, setHasLoadedTimetable] = useState(false)
  const [isDraftDirty, setIsDraftDirty] = useState(false)
  const [draftSaveStatus, setDraftSaveStatus] = useState('idle')
  const [draftSaveAttempt, setDraftSaveAttempt] = useState(0)
  const draftRevisionRef = useRef(0)
  const draftSaveTimerRef = useRef(null)
  const draftRequestRef = useRef(false)
  const examTitle = examType === 'school' ? 'School Exam' : 'Entrance Exam'
  const schoolLevelTitle = schoolLevel === 'junior' ? 'Junior' : 'Senior'
  const schoolClasses = schoolLevel === 'junior'
    ? ['JSS 1', 'JSS 2', 'JSS 3']
    : ['SS 1', 'SS 2', 'SS 3']

  const selectExamType = (type) => {
    if (type === examType) return
    setIsLoading(true)
    setHasLoadedTimetable(false)
    setIsDraftDirty(false)
    setDraftSaveStatus('idle')
    setError('')
    setNotice('')
    setExamAt('')
    setVenue('')
    setInstructions('')
    setTimetableEntries([])
    setPublishedAt(null)
    setIsPublished(false)
    setExamType(type)
  }

  const selectSchoolLevel = (level) => {
    if (level === schoolLevel) return
    setIsLoading(true)
    setHasLoadedTimetable(false)
    setIsDraftDirty(false)
    setDraftSaveStatus('idle')
    setError('')
    setNotice('')
    setTimetableEntries([])
    setPublishedAt(null)
    setIsPublished(false)
    setSchoolLevel(level)
  }

  useEffect(() => {
    let active = true

    const loadExam = async () => {
      try {
        if (examType === 'school') {
          const response = await fetch(`/api/admin/school-exam-timetable/${schoolLevel}`)
          const result = await response.json()

          if (response.status === 401) {
            navigate('/signin', { replace: true })
            return
          }
          if (!response.ok) {
            throw new Error(result.message || 'Unable to load the school exam timetable.')
          }

          if (active) {
            setTimetableEntries(result.entries || [])
            setPublishedAt(result.publishedAt)
            setIsPublished(Boolean(result.publishedEntries?.length))
            draftRevisionRef.current += 1
            setHasLoadedTimetable(true)
            setIsDraftDirty(false)
            setDraftSaveStatus(result.entries?.length ? 'saved' : 'idle')
          }
          return
        }

        const response = await fetch(`/api/admin/exam-details/${examType}`)
        const result = await response.json()

        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load exam details.')
        }

        if (active) {
          setExamAt(toLocalDateTime(result.examAt))
          setVenue(result.venue)
          setInstructions(result.instructions)
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Unable to load exam details.')
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadExam()

    return () => {
      active = false
    }
  }, [examType, schoolLevel, navigate])

  useEffect(() => {
    if (
      examType !== 'school' ||
      isLoading ||
      !hasLoadedTimetable ||
      isSaving ||
      !isDraftDirty ||
      draftSaveStatus !== 'pending'
    ) {
      return undefined
    }

    draftSaveTimerRef.current = window.setTimeout(async () => {
      if (draftRequestRef.current) {
        return
      }

      const entriesToSave = timetableEntries
      const levelToSave = schoolLevel
      const revisionToSave = draftRevisionRef.current
      draftRequestRef.current = true
      setDraftSaveStatus('saving')

      try {
        const response = await fetch(`/api/admin/school-exam-timetable/${levelToSave}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries: entriesToSave, publish: false }),
        })
        const result = await response.json()

        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to save the school exam timetable.')
        }

        if (revisionToSave === draftRevisionRef.current) {
          setIsDraftDirty(false)
          setDraftSaveStatus('saved')
          setError('')
        } else {
          setDraftSaveStatus('pending')
        }
      } catch (saveError) {
        setError(saveError.message || 'Unable to save the school exam timetable.')
        setDraftSaveStatus('error')
      } finally {
        draftRequestRef.current = false
        setDraftSaveAttempt((attempt) => attempt + 1)
      }
    }, 700)

    return () => window.clearTimeout(draftSaveTimerRef.current)
  }, [
    draftSaveAttempt,
    draftSaveStatus,
    examType,
    hasLoadedTimetable,
    isDraftDirty,
    isLoading,
    isSaving,
    navigate,
    schoolLevel,
    timetableEntries,
  ])

  const markDraftChanged = () => {
    draftRevisionRef.current += 1
    setIsDraftDirty(true)
    setDraftSaveStatus('pending')
    setError('')
    setNotice('')
  }

  const updateTimetableEntry = (index, field, value) => {
    setTimetableEntries(timetableEntries.map((entry, entryIndex) => (
      entryIndex === index ? { ...entry, [field]: value } : entry
    )))
    markDraftChanged()
  }

  const addTimetableEntry = () => {
    setTimetableEntries([
      ...timetableEntries,
      { subject: '', schoolClass: schoolClasses[0], date: '', startTime: '', endTime: '' },
    ])
    markDraftChanged()
  }

  const removeTimetableEntry = (index) => {
    setTimetableEntries(timetableEntries.filter((_, entryIndex) => entryIndex !== index))
    markDraftChanged()
  }

  const handleSchoolTimetableSubmit = async (event) => {
    event.preventDefault()
    const publish = event.nativeEvent.submitter?.value === 'publish'
    setError('')
    setNotice('')

    if (publish && timetableEntries.length === 0) {
      setError('Add at least one exam before publishing the timetable.')
      return
    }

    setIsSaving(true)
    window.clearTimeout(draftSaveTimerRef.current)
    draftRequestRef.current = true
    setDraftSaveStatus('saving')
    try {
      const response = await fetch(`/api/admin/school-exam-timetable/${schoolLevel}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: timetableEntries, publish }),
      })
      const result = await response.json()

      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to save the school exam timetable.')
      }

      setTimetableEntries(result.entries)
      setPublishedAt(result.publishedAt)
      setIsPublished(Boolean(result.publishedEntries?.length))
      setNotice(result.message)
      setIsDraftDirty(false)
      setDraftSaveStatus('saved')
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the school exam timetable.')
      if (!publish) {
        setDraftSaveStatus('error')
      }
    } finally {
      draftRequestRef.current = false
      setIsSaving(false)
      setDraftSaveAttempt((attempt) => attempt + 1)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSaving(true)

    try {
      const response = await fetch(`/api/admin/exam-details/${examType}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examAt: new Date(examAt).toISOString(),
          venue,
          instructions,
        }),
      })
      const result = await response.json()

      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to save exam details.')
      }

      setExamAt(toLocalDateTime(result.exam.examAt))
      setVenue(result.exam.venue)
      setInstructions(result.exam.instructions)
      setNotice(result.message)
    } catch (saveError) {
      setError(saveError.message || 'Unable to save exam details.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className='max-w-5xl'>
      <div className='mb-8 rounded-2xl bg-gradient-to-r from-blue-950 via-blue-800 to-blue-700 p-6 text-white shadow-xl sm:p-8'>
        <p className='text-sm font-bold uppercase tracking-[0.25em] text-blue-200'>
          Examination
        </p>
        <div className='mt-4 grid gap-3 sm:grid-cols-2'>
          <button
            type='button'
            disabled={isSaving || isDraftDirty}
            aria-pressed={examType === 'school'}
            onClick={() => selectExamType('school')}
            className={`rounded-xl border p-4 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-300 ${
              examType === 'school'
                ? 'border-2 border-white bg-white text-blue-950 shadow-lg'
                : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wide ${examType === 'school' ? 'text-blue-700' : 'text-blue-100'}`}>
              School
            </p>
            <h2 className={`mt-1 text-xl font-black sm:text-2xl ${examType === 'school' ? 'text-blue-950' : ''}`}>
              School Exam
            </h2>
          </button>
          <button
            type='button'
            disabled={isSaving || isDraftDirty}
            aria-pressed={examType === 'entrance'}
            onClick={() => selectExamType('entrance')}
            className={`rounded-xl border p-4 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-300 ${
              examType === 'entrance'
                ? 'border-2 border-white bg-white text-blue-950 shadow-lg'
                : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <p className={`text-xs font-bold uppercase tracking-wide ${examType === 'entrance' ? 'text-blue-700' : 'text-blue-100'}`}>
              Admissions
            </p>
            <h2 className={`mt-1 text-xl font-black sm:text-2xl ${examType === 'entrance' ? 'text-blue-950' : ''}`}>
              Entrance Exam
            </h2>
          </button>
        </div>
      </div>
      <h1 className='text-3xl font-bold text-blue-950'>{examTitle}</h1>
      <p className='mt-2 text-slate-600'>
        {examType === 'entrance'
          ? 'Set the date, time, venue, and instructions shown in applicants’ Exam Slip and Entrance Exam sections.'
          : 'Create a class-based school exam timetable and publish it to approved students. No venue is required.'}
      </p>

      {error && (
        <p role='alert' className='mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
          {error}
        </p>
      )}
      {notice && (
        <p role='status' className='mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>
          {notice}
        </p>
      )}

      {examType === 'school' ? (
        <form
          onSubmit={handleSchoolTimetableSubmit}
          className='mt-8 rounded-2xl border-2 border-blue-200 bg-white p-5 shadow-lg sm:p-8'
        >
          <div className='mb-7 grid gap-3 sm:grid-cols-2' aria-label='School exam timetable boards'>
            <button
              type='button'
              disabled={isLoading || isSaving || isDraftDirty}
              aria-pressed={schoolLevel === 'junior'}
              onClick={() => selectSchoolLevel('junior')}
              className={`rounded-xl border-2 p-5 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-200 ${
                schoolLevel === 'junior'
                  ? 'border-blue-800 bg-blue-900 text-white shadow-lg'
                  : 'border-blue-200 bg-blue-50 text-blue-950 hover:border-blue-500'
              }`}
            >
              <span className={`text-xs font-bold uppercase tracking-wider ${schoolLevel === 'junior' ? 'text-blue-200' : 'text-blue-700'}`}>
                JSS 1 · JSS 2 · JSS 3
              </span>
              <span className='mt-1 block text-xl font-black'>Junior Exam Board</span>
              <span className={`mt-1 block text-sm ${schoolLevel === 'junior' ? 'text-blue-100' : 'text-slate-600'}`}>
                Publish this schedule to approved junior students.
              </span>
            </button>
            <button
              type='button'
              disabled={isLoading || isSaving || isDraftDirty}
              aria-pressed={schoolLevel === 'senior'}
              onClick={() => selectSchoolLevel('senior')}
              className={`rounded-xl border-2 p-5 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-200 ${
                schoolLevel === 'senior'
                  ? 'border-blue-800 bg-blue-900 text-white shadow-lg'
                  : 'border-blue-200 bg-blue-50 text-blue-950 hover:border-blue-500'
              }`}
            >
              <span className={`text-xs font-bold uppercase tracking-wider ${schoolLevel === 'senior' ? 'text-blue-200' : 'text-blue-700'}`}>
                SS 1 · SS 2 · SS 3
              </span>
              <span className='mt-1 block text-xl font-black'>Senior Exam Board</span>
              <span className={`mt-1 block text-sm ${schoolLevel === 'senior' ? 'text-blue-100' : 'text-slate-600'}`}>
                Publish this schedule to approved senior students.
              </span>
            </button>
          </div>

          <div className='flex flex-wrap items-start justify-between gap-4 border-b border-blue-100 pb-5'>
            <div>
              <h2 className='text-2xl font-black text-blue-950'>{schoolLevelTitle} Exam Timetable</h2>
              <p className='mt-2 text-slate-600'>
                Add each subject and class schedule to the {schoolLevel.toUpperCase()} board. No venue is required.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${
              isPublished ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
            }`}>
              {isPublished ? 'Published to students' : 'Draft'}
            </span>
          </div>

          {isPublished && publishedAt && (
            <p className='mt-4 text-sm text-slate-600'>
              Published {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(publishedAt))}.
              Saving a draft will not change the version students currently see.
            </p>
          )}

          <div className='mt-6 space-y-5'>
            {timetableEntries.map((entry, index) => (
              <fieldset
                key={`${entry.subject}-${entry.schoolClass}-${index}`}
                disabled={isLoading || isSaving}
                className='grid gap-4 rounded-xl border border-blue-200 bg-blue-50/60 p-4 sm:grid-cols-2 sm:p-5'
              >
                <legend className='px-2 font-bold text-blue-900'>Exam {index + 1}</legend>
                <div>
                  <label htmlFor={`exam-subject-${index}`} className='block text-sm font-semibold text-slate-700'>
                    Subject
                  </label>
                  <input
                    id={`exam-subject-${index}`}
                    type='text'
                    maxLength={100}
                    required
                    value={entry.subject}
                    onChange={(event) => updateTimetableEntry(index, 'subject', event.target.value)}
                    placeholder='e.g. Mathematics'
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                  />
                </div>
                <div>
                  <label htmlFor={`exam-class-${index}`} className='block text-sm font-semibold text-slate-700'>
                    Class
                  </label>
                  <select
                    id={`exam-class-${index}`}
                    required
                    value={entry.schoolClass}
                    onChange={(event) => updateTimetableEntry(index, 'schoolClass', event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                  >
                    {schoolClasses.map((schoolClass) => (
                      <option key={schoolClass}>{schoolClass}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`exam-date-${index}`} className='block text-sm font-semibold text-slate-700'>
                    Exam date
                  </label>
                  <input
                    id={`exam-date-${index}`}
                    type='date'
                    required
                    value={entry.date}
                    onChange={(event) => updateTimetableEntry(index, 'date', event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                  />
                </div>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div>
                    <label htmlFor={`exam-start-${index}`} className='block text-sm font-semibold text-slate-700'>
                      Start time
                    </label>
                    <input
                      id={`exam-start-${index}`}
                      type='time'
                      required
                      value={entry.startTime}
                      onChange={(event) => updateTimetableEntry(index, 'startTime', event.target.value)}
                      className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                    />
                  </div>
                  <div>
                    <label htmlFor={`exam-end-${index}`} className='block text-sm font-semibold text-slate-700'>
                      End time
                    </label>
                    <input
                      id={`exam-end-${index}`}
                      type='time'
                      required
                      value={entry.endTime}
                      onChange={(event) => updateTimetableEntry(index, 'endTime', event.target.value)}
                      className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900'
                    />
                  </div>
                </div>
                <div className='flex items-end sm:col-span-2 sm:justify-end'>
                  <button
                    type='button'
                    disabled={isLoading || isSaving}
                    onClick={() => removeTimetableEntry(index)}
                    className='rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60'
                  >
                    Remove exam
                  </button>
                </div>
              </fieldset>
            ))}
          </div>

          <button
            type='button'
            disabled={isLoading || isSaving}
            onClick={addTimetableEntry}
            className='mt-5 rounded-xl border border-blue-300 px-5 py-3 font-bold text-blue-800 transition hover:bg-blue-50 disabled:opacity-60'
          >
            + Add exam to timetable
          </button>

          <div className='mt-8 flex flex-wrap gap-3 border-t border-blue-100 pt-6'>
            <button
              type='submit'
              value='draft'
              disabled={isLoading || isSaving}
              className='rounded-xl border border-blue-300 px-6 py-3 font-bold text-blue-800 transition hover:bg-blue-50 disabled:opacity-60'
            >
              {isSaving ? 'Saving...' : 'Save draft'}
            </button>
            <button
              type='submit'
              value='publish'
              disabled={isLoading || isSaving || timetableEntries.length === 0}
              className='rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
            >
              {isSaving ? 'Publishing...' : 'Publish timetable to approved students'}
            </button>
          </div>
          <p role='status' className='mt-4 text-sm text-slate-500'>
            {draftSaveStatus === 'pending' && 'Saving your timetable changes automatically...'}
            {draftSaveStatus === 'saving' && 'Saving timetable...'}
            {draftSaveStatus === 'saved' && 'Your draft is saved.'}
            {draftSaveStatus === 'error' && 'Auto-save failed. Use “Save draft” to try again.'}
          </p>
          <p className='mt-4 text-sm text-slate-500'>
            Published timetable entries appear in the School Exam section of approved students’ dashboards.
          </p>
        </form>
      ) : (
      <form onSubmit={handleSubmit} className='mt-8 grid gap-6 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm'>
        <div>
          <label htmlFor='exam-date' className='block text-sm font-semibold text-slate-700'>
            Exam date and time
          </label>
          <input
            id='exam-date'
            type='datetime-local'
            required
            disabled={isLoading || isSaving}
            value={examAt}
            onChange={(event) => setExamAt(event.target.value)}
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
          />
        </div>

        <div>
          <label htmlFor='exam-venue' className='block text-sm font-semibold text-slate-700'>
            Exam venue
          </label>
          <input
            id='exam-venue'
            type='text'
            required
            disabled={isLoading || isSaving}
            value={venue}
            onChange={(event) => setVenue(event.target.value)}
            placeholder='Enter the exam venue'
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
          />
        </div>

        <div>
          <label htmlFor='exam-instructions' className='block text-sm font-semibold text-slate-700'>
            Instructions
          </label>
          <textarea
            id='exam-instructions'
            rows={4}
            disabled={isLoading || isSaving}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            placeholder='Optional instructions applicants should know'
            className='mt-2 w-full rounded-xl border border-blue-200 px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
          />
        </div>

        <p className='text-sm text-slate-500'>The date and time use this device’s local timezone.</p>

        <button
          type='submit'
          disabled={isLoading || isSaving || !examAt || !venue.trim()}
          className='rounded-xl bg-blue-800 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
        >
          {isSaving ? 'Saving...' : 'Save exam details'}
        </button>
      </form>
      )}
    </section>
  )
}

export default ExamManagement
