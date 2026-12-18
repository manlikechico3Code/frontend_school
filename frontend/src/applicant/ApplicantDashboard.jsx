import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import cssLogo from '../assets/csslogo.jpeg'
import '../admin/Admin.css'
import './Applicant.css'

const formatDate = (value) => {
  if (!value) {
    return 'Not available'
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date)
}

const formatCurrency = (amount) => new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
}).format(Number(amount))

const schemeWorkTerms = [
  { value: 'First Term', label: '1st Term' },
  { value: 'Second Term', label: '2nd Term' },
  { value: 'Third Term', label: '3rd Term' },
]

function ApplicantDashboard() {
  const navigate = useNavigate()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [activeSection, setActiveSection] = useState('profile')
  const [isSchemeWorkMenuExpanded, setIsSchemeWorkMenuExpanded] = useState(false)
  const [selectedSchemeWorkTerm, setSelectedSchemeWorkTerm] = useState('First Term')
  const [selectedSchemeWorkSubject, setSelectedSchemeWorkSubject] = useState('all')
  const [schemeWorkPlans, setSchemeWorkPlans] = useState([])
  const [isSchemeWorkApproved, setIsSchemeWorkApproved] = useState(null)
  const [isSchemeWorkLoading, setIsSchemeWorkLoading] = useState(false)
  const [schemeWorkError, setSchemeWorkError] = useState('')
  const [studentResults, setStudentResults] = useState([])
  const [areResultsApproved, setAreResultsApproved] = useState(null)
  const [isResultsLoading, setIsResultsLoading] = useState(false)
  const [resultsError, setResultsError] = useState('')
  const [admission, setAdmission] = useState(null)
  const [exam, setExam] = useState(null)
  const [schoolExamTimetable, setSchoolExamTimetable] = useState(null)
  const [fees, setFees] = useState([])
  const [feeAccount, setFeeAccount] = useState(null)
  const [feeApproval, setFeeApproval] = useState(null)
  const [feePayments, setFeePayments] = useState([])
  const [feeError, setFeeError] = useState('')
  const [isFeesLoading, setIsFeesLoading] = useState(false)
  const [selectedFee, setSelectedFee] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('')
  const [receiptFile, setReceiptFile] = useState(null)
  const [receiptError, setReceiptError] = useState('')
  const [receiptNotice, setReceiptNotice] = useState('')
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [notificationError, setNotificationError] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const notificationReadVersion = useRef(0)
  const receiptInput = useRef(null)
  const applicantId = admission?.id || admission?._id

  useEffect(() => {
    let active = true
    let requestInProgress = false

    const loadAdmission = async () => {
      if (requestInProgress) {
        return
      }

      requestInProgress = true
      const currentNotificationVersion = notificationReadVersion.current
      try {
        const response = await fetch('/api/applicants/me', { cache: 'no-store' })
        const result = await response.json()

        if (response.status === 401) {
          navigate('/applicant/login', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load your application.')
        }
        if (active) {
          setAdmission(result.admission)
          setExam(result.exam)
          setSchoolExamTimetable(result.schoolExamTimetable)
          setError('')
        }

        try {
          const notificationResponse = await fetch('/api/applicants/notifications', { cache: 'no-store' })
          const notificationResult = await notificationResponse.json()
          if (!notificationResponse.ok) {
            throw new Error(notificationResult.message || 'Unable to load notifications.')
          }
          if (active && notificationReadVersion.current === currentNotificationVersion) {
            setNotifications(notificationResult.notifications)
            setUnreadNotificationCount(notificationResult.unreadCount)
            setNotificationError('')
          }
        } catch (notificationLoadError) {
          if (active && notificationReadVersion.current === currentNotificationVersion) {
            setNotificationError(notificationLoadError.message || 'Unable to load notifications.')
          }
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Unable to load your application.')
        }
      } finally {
        requestInProgress = false
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadAdmission()
    const refreshInterval = window.setInterval(loadAdmission, 3000)
    window.addEventListener('focus', loadAdmission)

    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', loadAdmission)
    }
  }, [navigate])

  useEffect(() => {
    if (!['fees', 'fee-payment'].includes(activeSection) || !applicantId) {
      return undefined
    }

    let active = true
    let requestInProgress = false
    const loadFees = async () => {
      if (requestInProgress) return
      requestInProgress = true
      setIsFeesLoading(true)
      try {
        const response = await fetch('/api/applicants/fees', { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/applicant/login', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load fee information.')
        }
        if (active) {
          setFees(result.fees || [])
          setFeeAccount(result.account || null)
          setFeeApproval(result.approved)
          setFeePayments(result.payments || [])
          setFeeError('')
        }
      } catch (loadError) {
        if (active) {
          setFeeError(loadError.message || 'Unable to load fee information.')
        }
      } finally {
        requestInProgress = false
        if (active) {
          setIsFeesLoading(false)
        }
      }
    }

    loadFees()
    const refreshInterval = window.setInterval(loadFees, 15000)
    window.addEventListener('focus', loadFees)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', loadFees)
    }
  }, [activeSection, applicantId, navigate])

  useEffect(() => {
    if (activeSection !== 'scheme-of-work' || !applicantId) {
      return undefined
    }

    let active = true
    let requestInProgress = false
    let hasLoaded = false
    const loadSchemeOfWork = async () => {
      if (requestInProgress) {
        return
      }
      requestInProgress = true
      if (!hasLoaded) {
        setIsSchemeWorkLoading(true)
      }

      try {
        const response = await fetch('/api/applicants/scheme-of-work', { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/applicant/login', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load the Scheme of Work.')
        }
        if (active) {
          setSchemeWorkPlans(result.plans || [])
          setIsSchemeWorkApproved(result.approved === true)
          setSchemeWorkError('')
          hasLoaded = true
        }
      } catch (loadError) {
        if (active) {
          setSchemeWorkError(loadError.message || 'Unable to load the Scheme of Work.')
        }
      } finally {
        requestInProgress = false
        if (active) {
          setIsSchemeWorkLoading(false)
        }
      }
    }

    loadSchemeOfWork()
    const refreshInterval = window.setInterval(loadSchemeOfWork, 15000)
    window.addEventListener('focus', loadSchemeOfWork)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', loadSchemeOfWork)
    }
  }, [activeSection, applicantId, navigate])

  useEffect(() => {
    if (activeSection !== 'results' || !applicantId) {
      return undefined
    }

    let active = true
    let requestInProgress = false
    const loadResults = async () => {
      if (requestInProgress) return
      requestInProgress = true
      setIsResultsLoading(true)
      try {
        const response = await fetch('/api/applicants/results', { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/applicant/login', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load your results.')
        }
        if (active) {
          setStudentResults(result.results || [])
          setAreResultsApproved(result.approved === true)
          setResultsError('')
        }
      } catch (loadError) {
        if (active) {
          setResultsError(loadError.message || 'Unable to load your results.')
        }
      } finally {
        requestInProgress = false
        if (active) setIsResultsLoading(false)
      }
    }

    loadResults()
    const refreshInterval = window.setInterval(loadResults, 15000)
    window.addEventListener('focus', loadResults)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', loadResults)
    }
  }, [activeSection, applicantId, navigate])

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/applicants/logout', { method: 'POST' })
      if (!response.ok) {
        throw new Error('Unable to sign out. Please try again.')
      }
      navigate('/applicant/login', { replace: true })
    } catch (logoutError) {
      setError(logoutError.message)
    }
  }

  const handleSectionSelect = async (sectionId) => {
    setActiveSection(sectionId)
    if (sectionId !== 'notifications') return

    const requestVersion = ++notificationReadVersion.current
    setNotificationError('')
    try {
      const response = await fetch('/api/applicants/notifications/read', { method: 'POST' })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/applicant/login', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to mark notifications as read.')
      }
      if (notificationReadVersion.current === requestVersion) {
        setNotifications(result.notifications)
        setUnreadNotificationCount(result.unreadCount)
      }
    } catch (readError) {
      setNotificationError(readError.message || 'Unable to mark notifications as read.')
    }
  }

  const submitTellerReceipt = async (event) => {
    event.preventDefault()
    setReceiptError('')
    setReceiptNotice('')
    if (!selectedFee || !receiptFile) {
      setReceiptError('Choose a teller receipt to upload.')
      return
    }
    if (receiptFile.size > 5 * 1024 * 1024) {
      setReceiptError('Receipt must be 5 MB or smaller.')
      return
    }

    setIsUploadingReceipt(true)
    try {
      const formData = new FormData()
      formData.append('receipt', receiptFile)
      const response = await fetch(`/api/applicants/fees/${selectedFee._id}/receipt`, {
        method: 'POST',
        body: formData,
      })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/applicant/login', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to upload the teller receipt.')
      }

      setFeePayments((currentPayments) => [
        ...currentPayments.filter((payment) => payment.feeId !== result.payment.feeId),
        result.payment,
      ])
      setReceiptFile(null)
      if (receiptInput.current) {
        receiptInput.current.value = ''
      }
      setReceiptNotice(result.message)
    } catch (uploadError) {
      setReceiptError(uploadError.message || 'Unable to upload the teller receipt.')
    } finally {
      setIsUploadingReceipt(false)
    }
  }

  const clearReceiptSelection = () => {
    setReceiptFile(null)
    if (receiptInput.current) {
      receiptInput.current.value = ''
    }
  }

  const initials = admission?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  const firstName = admission?.name?.trim().split(/\s+/)[0] || 'Applicant'

  const sections = [
    { id: 'profile', label: 'Profile', icon: 'P' },
    { id: 'exam-slip', label: 'Exam Slip', icon: 'ES' },
    { id: 'notifications', label: 'Notifications', icon: 'N' },
    { id: 'fees', label: 'Fees', icon: 'F' },
    { id: 'results', label: 'Results', icon: 'R' },
    { id: 'scheme-of-work', label: 'Scheme of Work', icon: 'SW' },
    { id: 'school-exam', label: 'School Exam', icon: 'SE' },
    { id: 'entrance-exam', label: 'Entrance Exam', icon: 'EE' },
  ]
  const selectedSchemeWorkTermLabel = schemeWorkTerms.find((schoolTerm) => (
    schoolTerm.value === selectedSchemeWorkTerm
  ))?.label || selectedSchemeWorkTerm
  const selectedSchemeWorkSubjects = [...new Set(schemeWorkPlans
    .filter((plan) => plan.term === selectedSchemeWorkTerm)
    .map((plan) => plan.subject))]
    .sort((first, second) => first.localeCompare(second))
  const selectedSchemeWorkPlans = schemeWorkPlans.filter((plan) => (
    plan.term === selectedSchemeWorkTerm
    && (selectedSchemeWorkSubject === 'all' || plan.subject === selectedSchemeWorkSubject)
  ))

  return (
    <div className={`admin-layout${isSidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className='admin-sidebar'>
        <div className='admin-brand'>
          <img src={cssLogo} alt='Community Secondary School logo' />
        </div>
        <button
          type='button'
          className='sidebar-toggle'
          onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span aria-hidden='true'>{isSidebarCollapsed ? '›' : '‹'}</span>
          <span className='sidebar-toggle-label'>
            {isSidebarCollapsed ? 'Expand menu' : 'Collapse menu'}
          </span>
        </button>
        {admission && (
          <div className='applicant-sidebar-profile'>
            <div
              aria-label={`${admission.name} profile initials`}
              className='applicant-profile-initials'
            >
              {initials}
            </div>
            <div className='applicant-sidebar-profile-copy'>
              <p className='truncate font-bold text-white'>{admission.name}</p>
              <p className='text-xs text-blue-100'>{admission.role === 'student' ? 'Student' : 'Applicant'}</p>
            </div>
          </div>
        )}
        <nav className='admin-navigation applicant-navigation' aria-label='Applicant dashboard sections'>
          {sections.map((section) => section.id === 'scheme-of-work' ? (
            <div key={section.id} className='applicant-scheme-work-group'>
              <button
                type='button'
                aria-current={activeSection === section.id ? 'page' : undefined}
                aria-expanded={isSchemeWorkMenuExpanded}
                aria-controls='applicant-scheme-work-terms'
                title={section.label}
                onClick={() => {
                  const wasActive = activeSection === section.id
                  setActiveSection(section.id)
                  setIsSchemeWorkMenuExpanded((expanded) => wasActive ? !expanded : true)
                }}
                className={`applicant-sidebar-button${activeSection === section.id ? ' active' : ''}`}
              >
                <span className='admin-nav-icon' aria-hidden='true'>{section.icon}</span>
                <span className='admin-nav-label'>{section.label}</span>
                <span className='applicant-scheme-work-chevron' aria-hidden='true'>
                  {isSchemeWorkMenuExpanded ? '⌄' : '›'}
                </span>
              </button>
              {isSchemeWorkMenuExpanded && (
                <div
                  id='applicant-scheme-work-terms'
                  role='group'
                  aria-label='Scheme of Work terms'
                  className='applicant-scheme-work-terms'
                >
                  {schemeWorkTerms.map((schoolTerm, index) => (
                    <button
                      key={schoolTerm.value}
                      type='button'
                      onClick={() => {
                        setActiveSection(section.id)
                        setSelectedSchemeWorkTerm(schoolTerm.value)
                        setSelectedSchemeWorkSubject('all')
                        setIsSchemeWorkMenuExpanded(true)
                      }}
                      aria-current={activeSection === section.id && selectedSchemeWorkTerm === schoolTerm.value ? 'page' : undefined}
                      title={schoolTerm.label}
                      className={`applicant-scheme-work-term${
                        activeSection === section.id && selectedSchemeWorkTerm === schoolTerm.value ? ' active' : ''
                      }`}
                    >
                      <span className='applicant-scheme-work-number' aria-hidden='true'>{index + 1}</span>
                      <span className='admin-nav-label'>{schoolTerm.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button
              key={section.id}
              type='button'
              aria-current={activeSection === section.id || (section.id === 'fees' && activeSection === 'fee-payment') ? 'page' : undefined}
              aria-label={section.id === 'notifications' && unreadNotificationCount
                ? `Notifications, ${unreadNotificationCount} unread`
                : section.label}
              title={section.label}
              onClick={() => handleSectionSelect(section.id)}
              className={`applicant-sidebar-button${activeSection === section.id || (section.id === 'fees' && activeSection === 'fee-payment') ? ' active' : ''}`}
            >
              <span className='admin-nav-icon' aria-hidden='true'>{section.icon}</span>
              <span className='admin-nav-label'>{section.label}</span>
              {section.id === 'notifications' && unreadNotificationCount > 0 && (
                <span className='applicant-notification-count' aria-hidden='true'>
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <button type='button' className='logout-btn' onClick={handleLogout}>
          <span className='admin-nav-icon' aria-hidden='true'>↪</span>
          <span className='admin-nav-label'>Sign out</span>
        </button>
      </aside>

      <main className='admin-content'>
        <header className='admin-content-header applicant-content-header'>
          <Link
            to='/'
            className='rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50'
          >
            Home
          </Link>
          <div className='admin-school-profile'>
            <div className='admin-school-copy'>
              <p>Community Secondary School</p>
              <span>{admission?.role === 'student' ? 'Student Portal' : 'Applicant Portal'}</span>
            </div>
          </div>
        </header>

        {isLoading ? (
          <section className='rounded-2xl border border-blue-200 bg-white p-8 text-slate-700 shadow-sm'>
            Loading your application...
          </section>
        ) : error ? (
          <section role='alert' className='rounded-2xl border border-red-200 bg-red-50 p-8 text-sm text-red-700 shadow-sm'>
            {error}
          </section>
        ) : admission ? (
          <section className='min-h-[420px] rounded-2xl border border-blue-200 bg-white p-6 shadow-sm sm:p-8'>
              {activeSection === 'profile' && (
                <>
                  <div className='mb-6 rounded-2xl bg-gradient-to-r from-blue-900 to-blue-700 px-6 py-5 text-white shadow-lg'>
                    <p className='text-sm font-semibold uppercase tracking-[0.2em] text-blue-100'>
                      Welcome
                    </p>
                    <h1 className='mt-1 text-3xl font-black sm:text-4xl'>
                      {firstName}!
                    </h1>
                  </div>
                  {admission.status === 'approved' && schoolExamTimetable?.entries?.length > 0 && (
                    <section className='mb-6 rounded-2xl border-2 border-blue-300 bg-blue-50 p-5 shadow-sm sm:p-6'>
                      <div className='flex flex-wrap items-start justify-between gap-3'>
                        <div>
                          <p className='text-sm font-bold uppercase tracking-wide text-blue-700'>
                            Published for {schoolExamTimetable.level === 'junior' ? 'Junior' : 'Senior'} Students
                          </p>
                          <h2 className='mt-1 text-xl font-black text-blue-950'>
                            School Exam Timetable
                          </h2>
                          <p className='mt-1 text-sm text-slate-600'>
                            This schedule is shared with approved {schoolExamTimetable.level === 'junior' ? 'JSS 1, JSS 2, and JSS 3' : 'SS 1, SS 2, and SS 3'} students.
                          </p>
                        </div>
                        <span className='rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800'>
                          Published
                        </span>
                      </div>
                      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
                        {schoolExamTimetable.entries.map((entry, index) => (
                          <article
                            key={`${entry.date}-${entry.startTime}-${entry.subject}-${index}`}
                            className='rounded-xl border border-blue-200 bg-white p-4'
                          >
                            <h3 className='font-bold text-blue-950'>{entry.subject}</h3>
                            <p className='mt-1 text-sm text-slate-600'>
                              {entry.schoolClass} · {formatDate(entry.date)}
                            </p>
                            <p className='mt-1 text-sm font-semibold text-slate-700'>
                              {entry.startTime}–{entry.endTime}
                            </p>
                          </article>
                        ))}
                      </div>
                      <button
                        type='button'
                        onClick={() => setActiveSection('school-exam')}
                        className='mt-4 text-sm font-bold text-blue-800 underline underline-offset-2 hover:text-blue-950'
                      >
                        Open full timetable
                      </button>
                    </section>
                  )}
                  <div className='flex flex-wrap items-start justify-between gap-4 border-b border-blue-100 pb-6'>
                    <div>
                      <h2 className='text-2xl font-black text-blue-950'>
                        {admission.role === 'student' ? 'My Student Profile' : 'My Profile'}
                      </h2>
                      <p className='mt-2 text-slate-600'>
                        {admission.role === 'student'
                          ? 'Your student account information.'
                          : 'Your submitted application information.'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-sm font-bold capitalize ${
                        admission.status === 'approved'
                          ? 'bg-green-100 text-green-800'
                          : admission.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                      aria-live='polite'
                    >
                      Application {admission.status}
                    </span>
                  </div>

                  {admission.status === 'approved' && (
                    <div className='mt-6 rounded-2xl border border-green-200 bg-green-50 p-4 text-green-900'>
                      Your admission has been approved. Welcome to CSS Ukpo!
                    </div>
                  )}

                  <dl className='mt-6 grid gap-4 sm:grid-cols-2'>
                    <div className='rounded-xl border-2 border-blue-200 bg-blue-50/70 p-4'>
                      <dt className='text-sm font-bold uppercase tracking-wide text-blue-800'>
                        Date Submitted
                      </dt>
                      <dd className='mt-2 font-semibold text-slate-900'>
                        {formatDate(admission.createdAt)}
                      </dd>
                    </div>
                    <div className='rounded-xl border-2 border-blue-200 bg-blue-50/70 p-4'>
                      <dt className='text-sm font-bold uppercase tracking-wide text-blue-800'>
                        Date of Exam
                      </dt>
                      <dd className='mt-2 font-semibold text-slate-900'>
                        {exam?.examAt ? formatDate(exam.examAt) : 'Not announced'}
                      </dd>
                    </div>
                  </dl>

                  <dl className='mt-6 grid gap-4 sm:grid-cols-2'>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Email</dt>
                      <dd className='mt-1 break-all text-slate-900'>{admission.email}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Phone number</dt>
                      <dd className='mt-1 text-slate-900'>{admission.phone || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Gender</dt>
                      <dd className='mt-1 text-slate-900'>{admission.gender || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>State</dt>
                      <dd className='mt-1 text-slate-900'>{admission.state || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Local government area</dt>
                      <dd className='mt-1 text-slate-900'>{admission.localGovernment || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Parent or guardian</dt>
                      <dd className='mt-1 text-slate-900'>{admission.parentName || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Previous school</dt>
                      <dd className='mt-1 text-slate-900'>{admission.previousSchool || 'Not provided'}</dd>
                    </div>
                    <div className='rounded-xl border border-blue-100 p-4'>
                      <dt className='text-sm font-semibold text-slate-500'>Preferred class</dt>
                      <dd className='mt-1 text-slate-900'>{admission.course || 'Not provided'}</dd>
                    </div>
                    {admission.course?.startsWith('SS ') && (
                      <div className='rounded-xl border border-blue-100 p-4'>
                        <dt className='text-sm font-semibold text-slate-500'>Senior school option</dt>
                        <dd className='mt-1 text-slate-900'>{admission.studyStream || 'Not recorded'}</dd>
                      </div>
                    )}
                    {admission.message && (
                      <div className='rounded-xl border border-blue-100 p-4 sm:col-span-2'>
                        <dt className='text-sm font-semibold text-slate-500'>Message</dt>
                        <dd className='mt-1 whitespace-pre-wrap text-slate-900'>{admission.message}</dd>
                      </div>
                    )}
                  </dl>
                </>
              )}

              {activeSection === 'scheme-of-work' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>
                    Scheme of Work · {selectedSchemeWorkTermLabel}
                  </h1>
                  <p className='mt-2 text-slate-600'>
                    Teaching topics planned for your class, {admission.course}.
                  </p>
                  {isSchemeWorkApproved && selectedSchemeWorkSubjects.length > 0 && (
                    <div className='mt-5 max-w-sm'>
                      <label htmlFor='student-scheme-work-subject' className='block text-sm font-semibold text-slate-700'>
                        Choose a subject
                      </label>
                      <select
                        id='student-scheme-work-subject'
                        value={selectedSchemeWorkSubject}
                        onChange={(event) => setSelectedSchemeWorkSubject(event.target.value)}
                        className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                      >
                        <option value='all'>All subjects</option>
                        {selectedSchemeWorkSubjects.map((subject) => (
                          <option key={subject} value={subject}>{subject}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {schemeWorkError && (
                    <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                      {schemeWorkError}
                    </p>
                  )}
                  {isSchemeWorkLoading && (
                    <p role='status' className='mt-5 text-slate-600'>Loading your Scheme of Work...</p>
                  )}
                  {!isSchemeWorkLoading && !schemeWorkError && isSchemeWorkApproved === false && (
                    <p className='mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                      The Scheme of Work is available after your application is approved.
                    </p>
                  )}
                  {!isSchemeWorkLoading && !schemeWorkError && isSchemeWorkApproved && selectedSchemeWorkPlans.length === 0 && (
                    <p className='mt-5 rounded-xl border border-blue-100 bg-slate-50 p-5 text-slate-600'>
                      No topics have been shared for {selectedSchemeWorkTermLabel} yet.
                    </p>
                  )}
                  {!isSchemeWorkLoading && !schemeWorkError && isSchemeWorkApproved && selectedSchemeWorkPlans.length > 0 && (
                    <div className='mt-5 grid gap-4'>
                      {selectedSchemeWorkPlans.map((plan, index) => (
                        <article
                          key={`${plan.subject}-${plan.schoolClass}-${plan.teacherName}-${index}`}
                          className='rounded-2xl border border-blue-200 bg-white p-5 shadow-sm'
                        >
                          <div className='flex flex-wrap items-start justify-between gap-3'>
                            <div>
                              <h2 className='text-xl font-bold text-blue-950'>{plan.subject}</h2>
                              <p className='mt-1 text-sm text-slate-600'>
                                {plan.schoolClass} · {selectedSchemeWorkTermLabel}
                              </p>
                            </div>
                            {plan.teacherName && (
                              <p className='rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800'>
                                {plan.teacherName}
                              </p>
                            )}
                          </div>
                          {plan.topics?.length ? (
                            <ol className='mt-5 list-decimal space-y-2 pl-5 text-slate-700'>
                              {plan.topics.map((topic, topicIndex) => (
                                <li key={`${topicIndex}-${topic}`} className='pl-1'>{topic}</li>
                              ))}
                            </ol>
                          ) : (
                            <p className='mt-4 text-sm text-slate-500'>No topics have been added yet.</p>
                          )}
                          {plan.publishedAt && (
                            <p className='mt-4 text-xs text-slate-500'>
                              Published {formatDate(plan.publishedAt)}
                            </p>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeSection === 'results' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>My Results</h1>
                  <p className='mt-2 text-slate-600'>
                    Published subject marks and your position among students with published marks. Positions update as teachers publish more results.
                  </p>
                  {resultsError && (
                    <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                      {resultsError}
                    </p>
                  )}
                  {isResultsLoading && (
                    <p role='status' className='mt-5 text-slate-600'>Loading your results...</p>
                  )}
                  {!isResultsLoading && !resultsError && areResultsApproved === false && (
                    <p className='mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                      Results are available after your application is approved.
                    </p>
                  )}
                  {!isResultsLoading && !resultsError && areResultsApproved && studentResults.length === 0 && (
                    <p className='mt-5 rounded-xl border border-blue-100 bg-slate-50 p-5 text-slate-600'>
                      No results have been published for you yet.
                    </p>
                  )}
                  {!isResultsLoading && !resultsError && studentResults.length > 0 && (
                    <div className='mt-5 overflow-x-auto rounded-2xl border border-blue-200 bg-white shadow-sm'>
                      <table className='w-full min-w-[980px] border-collapse text-left'>
                        <thead className='bg-blue-50'>
                          <tr className='text-sm text-slate-700'>
                            <th scope='col' className='px-4 py-3 font-semibold'>Subject</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Term / Session</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Assignment / 100</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Test / 100</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Exam / 100</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Project / 100</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Final average / 100</th>
                            <th scope='col' className='px-4 py-3 font-semibold'>Subject position</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentResults.map((result, index) => (
                            <tr
                              key={`${result.subject}-${result.schoolClass}-${result.term}-${result.academicYear}-${index}`}
                              className='border-t border-slate-100'
                            >
                              <th scope='row' className='px-4 py-4 font-bold text-blue-950'>
                                {result.subject}
                                <p className='mt-1 text-xs font-medium text-slate-500'>{result.schoolClass}</p>
                              </th>
                              <td className='px-4 py-4 text-sm text-slate-700'>
                                {result.term}
                                <p className='mt-1 text-xs text-slate-500'>{result.academicYear}</p>
                              </td>
                              <td className='px-4 py-4 text-slate-700'>{result.marks.assignment}</td>
                              <td className='px-4 py-4 text-slate-700'>{result.marks.test}</td>
                              <td className='px-4 py-4 text-slate-700'>{result.marks.exam}</td>
                              <td className='px-4 py-4 text-slate-700'>{result.marks.project}</td>
                              <td className='px-4 py-4 font-bold text-blue-950'>{Number(result.finalScore).toFixed(2)}</td>
                              <td className='px-4 py-4'>
                                <span className='rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-800'>
                                  {result.classPosition} of {result.classSize} published
                                </span>
                                {result.teacherName && (
                                  <p className='mt-2 text-xs text-slate-500'>Teacher: {result.teacherName}</p>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {activeSection === 'exam-slip' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>Exam Slip</h1>
                  <p className='mt-2 text-slate-600'>Your application identification details.</p>
                  <dl className='mt-6 grid gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6 sm:grid-cols-2'>
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Applicant name</dt>
                      <dd className='mt-1 font-semibold text-slate-900'>{admission.name}</dd>
                    </div>
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Preferred class</dt>
                      <dd className='mt-1 font-semibold text-slate-900'>{admission.course}</dd>
                    </div>
                    {admission.course?.startsWith('SS ') && (
                      <div>
                        <dt className='text-sm font-semibold text-slate-500'>Senior school option</dt>
                        <dd className='mt-1 font-semibold text-slate-900'>{admission.studyStream || 'Not recorded'}</dd>
                      </div>
                    )}
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Application reference</dt>
                      <dd className='mt-1 break-all font-mono text-sm text-slate-900'>{admission.id}</dd>
                    </div>
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Application status</dt>
                      <dd className='mt-1 capitalize text-slate-900'>{admission.status}</dd>
                    </div>
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Exam date and time</dt>
                      <dd className='mt-1 text-slate-900'>
                        {exam?.examAt
                          ? new Intl.DateTimeFormat(undefined, {
                              dateStyle: 'long',
                              timeStyle: 'short',
                            }).format(new Date(exam.examAt))
                          : 'Not announced'}
                      </dd>
                    </div>
                    <div>
                      <dt className='text-sm font-semibold text-slate-500'>Exam venue</dt>
                      <dd className='mt-1 text-slate-900'>{exam?.venue || 'Not announced'}</dd>
                    </div>
                  </dl>
                  {exam?.instructions ? (
                    <p className='mt-5 whitespace-pre-wrap rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950'>
                      {exam.instructions}
                    </p>
                  ) : (
                    <p className='mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900'>
                      {exam?.examAt
                        ? 'Follow any additional instructions from the school.'
                        : 'Exam date and venue will appear here when they are issued by the school.'}
                    </p>
                  )}
                </section>
              )}

              {activeSection === 'fees' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>Fees</h1>
                  <p className='mt-2 text-slate-600'>
                    Fee announcements and bank-transfer instructions for your class.
                  </p>
                  {feeError && (
                    <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                      {feeError}
                    </p>
                  )}
                  {isFeesLoading && (
                    <p className='mt-5 text-slate-600'>Loading fee information...</p>
                  )}
                  {!isFeesLoading && !feeError && feeApproval === false && (
                    <p className='mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                      Fee information is available after your application is approved.
                    </p>
                  )}
                  {!isFeesLoading && !feeError && feeApproval && fees.length === 0 && (
                    <p className='mt-5 rounded-xl border border-blue-100 bg-slate-50 p-5 text-slate-600'>
                      No fees have been announced for {admission.course} yet.
                    </p>
                  )}
                  {!isFeesLoading && fees.length > 0 && (
                    <>
                      {feeAccount && (
                        <div className='mt-6 rounded-2xl border-2 border-blue-200 bg-blue-50 p-5'>
                          <h2 className='text-lg font-bold text-blue-950'>School payment account</h2>
                          <dl className='mt-3 grid gap-3 sm:grid-cols-3'>
                            <div>
                              <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Bank</dt>
                              <dd className='mt-1 font-semibold text-slate-900'>{feeAccount.bankName}</dd>
                            </div>
                            <div>
                              <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Account name</dt>
                              <dd className='mt-1 font-semibold text-slate-900'>{feeAccount.accountName}</dd>
                            </div>
                            <div>
                              <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Account number</dt>
                              <dd className='mt-1 font-semibold tracking-wide text-slate-900'>{feeAccount.accountNumber}</dd>
                            </div>
                          </dl>
                        </div>
                      )}
                      <div className='mt-5 space-y-4'>
                        {fees.map((fee) => {
                          const payment = feePayments.find((item) => item.feeId === fee._id)
                          return (
                            <article key={fee._id} className='rounded-2xl border border-blue-200 bg-white p-5 shadow-sm'>
                              <div className='flex flex-wrap items-start justify-between gap-3'>
                                <div>
                                  <h2 className='text-xl font-bold text-blue-950'>{fee.title}</h2>
                                  <p className='mt-2 text-sm text-slate-600'>For {fee.classes.join(', ')}</p>
                                </div>
                                <p className='rounded-xl bg-green-50 px-4 py-2 text-lg font-black text-green-800'>
                                  {formatCurrency(fee.amount)}
                                </p>
                              </div>
                              {payment && (
                                <p className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                                  payment.status === 'confirmed'
                                    ? 'bg-green-100 text-green-800'
                                    : payment.status === 'rejected'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {payment.status === 'confirmed' ? 'Payment confirmed' : payment.status === 'rejected' ? 'Receipt rejected' : 'Receipt pending review'}
                                </p>
                              )}
                              {fee.description && (
                                <p className='mt-4 whitespace-pre-wrap text-slate-700'>{fee.description}</p>
                              )}
                              <button
                                type='button'
                                onClick={() => {
                                  setSelectedFee(fee)
                                  setPaymentMethod('')
                                  setReceiptError('')
                                  setReceiptNotice('')
                                  clearReceiptSelection()
                                  setActiveSection('fee-payment')
                                }}
                                disabled={payment?.status === 'confirmed'}
                                className='mt-5 rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
                              >
                                {payment?.status === 'confirmed'
                                  ? 'Payment confirmed'
                                  : payment?.status === 'pending'
                                    ? 'View receipt status'
                                    : payment?.status === 'rejected'
                                      ? 'Upload new receipt'
                                      : 'Make payment'}
                              </button>
                            </article>
                          )
                        })}
                      </div>
                    </>
                  )}
                </section>
              )}

              {activeSection === 'fee-payment' && selectedFee && (
                <section>
                  <button
                    type='button'
                    onClick={() => {
                      setPaymentMethod('')
                      clearReceiptSelection()
                      setActiveSection('fees')
                    }}
                    className='rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50'
                  >
                    Back to fees
                  </button>
                  <h1 className='mt-5 text-3xl font-black text-blue-950'>Make payment</h1>
                  <div className='mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5'>
                    <h2 className='text-xl font-bold text-blue-950'>{selectedFee.title}</h2>
                    <p className='mt-2 text-2xl font-black text-green-800'>{formatCurrency(selectedFee.amount)}</p>
                    <p className='mt-1 text-sm text-slate-600'>For {selectedFee.classes.join(', ')}</p>
                  </div>

                  {!paymentMethod ? (
                    <div className='mt-6 grid gap-4 sm:grid-cols-2'>
                      <button
                        type='button'
                        onClick={() => setPaymentMethod('transfer')}
                        className='rounded-2xl border-2 border-blue-200 bg-white p-6 text-left transition hover:border-blue-700 hover:bg-blue-50'
                      >
                        <span className='block text-xl font-black text-blue-950'>Make transfer</span>
                        <span className='mt-2 block text-sm text-slate-600'>Pay using your bank or mobile banking app.</span>
                      </button>
                      <button
                        type='button'
                        onClick={() => setPaymentMethod('bank')}
                        className='rounded-2xl border-2 border-blue-200 bg-white p-6 text-left transition hover:border-blue-700 hover:bg-blue-50'
                      >
                        <span className='block text-xl font-black text-blue-950'>Go to bank</span>
                        <span className='mt-2 block text-sm text-slate-600'>Take the account details to a bank teller.</span>
                      </button>
                    </div>
                  ) : (
                    <div className='mt-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm'>
                      <h2 className='text-xl font-bold text-blue-950'>
                        {paymentMethod === 'transfer' ? 'Bank transfer instructions' : 'Pay at a bank branch'}
                      </h2>
                      <p className='mt-2 text-slate-600'>
                        {paymentMethod === 'transfer'
                          ? 'Open your bank or mobile banking app, choose transfer, and enter the school account details below. Enter the exact fee amount and confirm the account name before sending.'
                          : 'Visit a branch of the bank below and ask the teller to transfer or deposit the fee into this school account. Give the exact amount and tell the teller the student’s name and class.'}
                      </p>
                      {feeAccount ? (
                        <dl className='mt-5 grid gap-4 rounded-xl bg-blue-50 p-4 sm:grid-cols-3'>
                          <div>
                            <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Bank</dt>
                            <dd className='mt-1 font-bold text-slate-900'>{feeAccount.bankName}</dd>
                          </div>
                          <div>
                            <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Account name</dt>
                            <dd className='mt-1 font-bold text-slate-900'>{feeAccount.accountName}</dd>
                          </div>
                          <div>
                            <dt className='text-xs font-semibold uppercase tracking-wide text-slate-500'>Account number</dt>
                            <dd className='mt-1 font-bold tracking-wide text-slate-900'>{feeAccount.accountNumber}</dd>
                          </div>
                        </dl>
                      ) : (
                        <p role='alert' className='mt-4 rounded-xl bg-red-50 p-4 text-red-700'>
                          School payment account details are not available. Please contact the school.
                        </p>
                      )}
                      {paymentMethod === 'bank' && (
                        <>
                          {selectedFee && feePayments.find((payment) => payment.feeId === selectedFee._id)?.status === 'pending' && (
                            <p role='status' className='mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900'>
                              Your teller receipt is waiting for the school administrator to review it. You can upload a replacement while it is pending.
                            </p>
                          )}
                          {selectedFee && feePayments.find((payment) => payment.feeId === selectedFee._id)?.status === 'rejected' && (
                            <p role='alert' className='mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800'>
                              Receipt not accepted: {feePayments.find((payment) => payment.feeId === selectedFee._id)?.reviewNote}
                            </p>
                          )}
                          {selectedFee && feePayments.find((payment) => payment.feeId === selectedFee._id)?.status === 'confirmed' && (
                            <p role='status' className='mt-4 rounded-xl border border-green-200 bg-green-50 p-4 text-green-900'>
                              The school administrator has confirmed this payment.
                            </p>
                          )}
                          {selectedFee && feePayments.find((payment) => payment.feeId === selectedFee._id)?.status !== 'confirmed' && (
                            <form onSubmit={submitTellerReceipt} className='mt-5 rounded-xl border border-blue-100 p-4'>
                              <label htmlFor='teller-receipt' className='block text-sm font-semibold text-slate-700'>
                                Upload teller receipt
                              </label>
                              <input
                                ref={receiptInput}
                                id='teller-receipt'
                                type='file'
                                accept='image/jpeg,image/png,application/pdf'
                                required
                                onChange={(event) => setReceiptFile(event.target.files?.[0] || null)}
                                className='mt-2 block w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-2 file:font-semibold file:text-blue-800'
                              />
                              <p className='mt-1 text-xs text-slate-500'>JPG, PNG, or PDF up to 5 MB.</p>
                              {receiptError && (
                                <p role='alert' className='mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700'>{receiptError}</p>
                              )}
                              {receiptNotice && (
                                <p role='status' className='mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-800'>{receiptNotice}</p>
                              )}
                              <button
                                type='submit'
                                disabled={isUploadingReceipt}
                                className='mt-4 rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60'
                              >
                                {isUploadingReceipt ? 'Uploading receipt...' : 'Submit teller receipt'}
                              </button>
                            </form>
                          )}
                        </>
                      )}
                      <p className='mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900'>
                        Keep your receipt. Uploading it sends it to the school administrator for review; your payment is not confirmed until the administrator approves it.
                      </p>
                      <button
                        type='button'
                        onClick={() => setPaymentMethod('')}
                        className='mt-4 rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50'
                      >
                        Choose another payment method
                      </button>
                    </div>
                  )}
                </section>
              )}

              {activeSection === 'notifications' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>Notifications</h1>
                  <p className='mt-2 text-slate-600'>Updates published by the school appear here.</p>
                  {notificationError && (
                    <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                      {notificationError}
                    </p>
                  )}
                  {notifications.length ? (
                    <div className='mt-6 space-y-4'>
                      {notifications.map((notification) => (
                        <article
                          key={notification._id}
                          className='rounded-2xl border border-blue-200 bg-blue-50/70 p-5'
                        >
                          <div className='flex flex-wrap items-start justify-between gap-2'>
                            <h2 className='font-bold text-blue-950'>{notification.title}</h2>
                            <time className='text-xs text-slate-500' dateTime={notification.createdAt}>
                              {new Intl.DateTimeFormat(undefined, {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              }).format(new Date(notification.createdAt))}
                            </time>
                          </div>
                          <p className='mt-2 text-slate-700'>{notification.message}</p>
                        </article>
                      ))}
                    </div>
                  ) : !notificationError ? (
                    <p className='mt-6 rounded-xl border border-blue-100 bg-slate-50 p-5 text-slate-600'>
                      You have no notifications yet.
                    </p>
                  ) : null}
                </section>
              )}

              {activeSection === 'entrance-exam' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>Entrance Exam</h1>
                  <p className='mt-2 text-slate-600'>Information about your entrance examination.</p>
                  <div className='mt-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-6'>
                    {exam?.examAt ? (
                      <>
                        <p className='font-semibold text-blue-950'>
                          {new Intl.DateTimeFormat(undefined, {
                            dateStyle: 'long',
                            timeStyle: 'short',
                          }).format(new Date(exam.examAt))}
                        </p>
                        <p className='mt-2 text-slate-700'>Venue: {exam.venue}</p>
                        {exam.instructions && (
                          <p className='mt-4 whitespace-pre-wrap text-slate-600'>
                            {exam.instructions}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className='font-semibold text-blue-950'>Exam details are not available yet.</p>
                        <p className='mt-2 text-slate-600'>
                          The school will publish your exam date, time, and venue here when they are confirmed.
                        </p>
                      </>
                    )}
                  </div>
                </section>
              )}

              {activeSection === 'school-exam' && (
                <section>
                  <h1 className='text-3xl font-black text-blue-950'>
                    {admission.course?.startsWith('JSS ') ? 'Junior' : 'Senior'} Exam Timetable
                  </h1>
                  <p className='mt-2 text-slate-600'>
                    The timetable published for approved {admission.course?.startsWith('JSS ') ? 'junior' : 'senior'} students.
                  </p>
                  {admission.status !== 'approved' ? (
                    <div className='mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                      The school exam timetable is available to approved students.
                    </div>
                  ) : schoolExamTimetable?.entries?.length ? (
                    <>
                      <p className='mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-900'>
                        The school has published the exam timetable.
                      </p>
                      <div className='mt-5 overflow-x-auto rounded-2xl border border-blue-200'>
                        <table className='w-full min-w-[640px] border-collapse text-left'>
                          <thead className='bg-blue-900 text-white'>
                            <tr>
                              <th scope='col' className='px-4 py-3 text-sm font-bold'>Subject</th>
                              <th scope='col' className='px-4 py-3 text-sm font-bold'>Class</th>
                              <th scope='col' className='px-4 py-3 text-sm font-bold'>Date</th>
                              <th scope='col' className='px-4 py-3 text-sm font-bold'>Start time</th>
                              <th scope='col' className='px-4 py-3 text-sm font-bold'>End time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {schoolExamTimetable.entries
                              .map((entry, index) => (
                                <tr key={`${entry.date}-${entry.startTime}-${entry.subject}-${index}`} className='border-t border-blue-100 even:bg-blue-50/60'>
                                  <td className='px-4 py-3 font-semibold text-blue-950'>{entry.subject}</td>
                                  <td className='px-4 py-3 text-slate-700'>{entry.schoolClass}</td>
                                  <td className='px-4 py-3 text-slate-700'>{formatDate(entry.date)}</td>
                                  <td className='px-4 py-3 text-slate-700'>{entry.startTime}</td>
                                  <td className='px-4 py-3 text-slate-700'>{entry.endTime}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className='mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                      The school has not published an exam timetable yet.
                    </div>
                  )}
                </section>
              )}
            </section>
        ) : (
          <section className='rounded-3xl border border-white/60 bg-white/95 p-8 shadow-xl'>
            <h1 className='mt-3 text-3xl font-black text-blue-900'>
              No application details
            </h1>
            <p className='mt-3 text-slate-700'>
              Submit an application to view its confirmation here.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}

export default ApplicantDashboard
