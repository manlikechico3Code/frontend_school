import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import cssLogo from '../assets/csslogo.jpeg'
import '../admin/Admin.css'

const sections = [
  { id: 'profile', label: 'Profile', icon: 'P' },
  { id: 'subjects', label: 'Subjects', icon: 'S' },
  { id: 'teaching-timetable', label: 'Scheme of Work', icon: 'SW' },
  { id: 'period-session', label: 'Period & Session', icon: 'PS' },
  { id: 'results', label: 'Results', icon: 'R' },
]

const academicYears = ['2025/2026', '2026/2027', '2027/2028']
const schoolClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']
const terms = [
  { value: 'First Term', label: '1st Term' },
  { value: 'Second Term', label: '2nd Term' },
  { value: 'Third Term', label: '3rd Term' },
]
const resultMarkFields = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'test', label: 'Test' },
  { value: 'exam', label: 'Exam' },
  { value: 'project', label: 'Project' },
]

const formatTimetableDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

const formatPublishedAt = (value) => {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function StaffDashboard() {
  const navigate = useNavigate()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [staff, setStaff] = useState(null)
  const [activeSection, setActiveSection] = useState('profile')
  const [isSchemeOfWorkExpanded, setIsSchemeOfWorkExpanded] = useState(false)
  const [isTeachingPlanEditorOpen, setIsTeachingPlanEditorOpen] = useState(false)
  const [staffClassToAdd, setStaffClassToAdd] = useState('')
  const [isAddingStaffClass, setIsAddingStaffClass] = useState(false)
  const [staffClassError, setStaffClassError] = useState('')
  const [staffClassNotice, setStaffClassNotice] = useState('')
  const [academicYear, setAcademicYear] = useState('2026/2027')
  const [term, setTerm] = useState('First Term')
  const [selectedClass, setSelectedClass] = useState('')
  const [selectedResultSubject, setSelectedResultSubject] = useState('')
  const [selectedResultStudentId, setSelectedResultStudentId] = useState('')
  const [resultStudents, setResultStudents] = useState([])
  const [isResultLoading, setIsResultLoading] = useState(false)
  const [isPublishingResults, setIsPublishingResults] = useState(false)
  const [resultError, setResultError] = useState('')
  const [resultNotice, setResultNotice] = useState('')
  const [selectedTeachingSubject, setSelectedTeachingSubject] = useState('')
  const [selectedTeachingClass, setSelectedTeachingClass] = useState('')
  const [selectedTeachingTerm, setSelectedTeachingTerm] = useState('First Term')
  const [teachingPlans, setTeachingPlans] = useState([])
  const [teachingTopicsText, setTeachingTopicsText] = useState('')
  const [isTeachingPlanLoading, setIsTeachingPlanLoading] = useState(false)
  const [isSavingTeachingPlan, setIsSavingTeachingPlan] = useState(false)
  const [publishingTeachingPlanId, setPublishingTeachingPlanId] = useState('')
  const [deletingTeachingPlanId, setDeletingTeachingPlanId] = useState('')
  const [teachingPlanToPublish, setTeachingPlanToPublish] = useState(null)
  const [publishTargetClass, setPublishTargetClass] = useState('')
  const [teachingPlanError, setTeachingPlanError] = useState('')
  const [teachingPlanNotice, setTeachingPlanNotice] = useState('')
  const [examTimetables, setExamTimetables] = useState([])
  const [isTimetableLoading, setIsTimetableLoading] = useState(false)
  const [timetableError, setTimetableError] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    const loadStaff = async () => {
      try {
        const response = await fetch('/api/staff/me')
        const result = await response.json()
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load your staff account.')
        }
        if (active) {
          setStaff(result.staff)
          setSelectedClass(result.staff.classes?.[0] || '')
          setSelectedResultSubject(result.staff.subjects?.[0] || '')
          setSelectedTeachingSubject(result.staff.subjects?.[0] || '')
          setSelectedTeachingClass(result.staff.classes?.[0] || '')
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Unable to load your staff account.')
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadStaff()
    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    if (activeSection !== 'period-session' || !staff) {
      return undefined
    }

    let active = true
    let requestInProgress = false
    let hasLoaded = false
    const loadTimetables = async () => {
      if (requestInProgress) {
        return
      }
      requestInProgress = true
      if (!hasLoaded) {
        setIsTimetableLoading(true)
      }

      try {
        const response = await fetch('/api/staff/school-exam-timetable', { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load the published timetable.')
        }
        if (active) {
          setExamTimetables(result.timetables || [])
          setTimetableError('')
          hasLoaded = true
        }
      } catch (loadError) {
        if (active) {
          setTimetableError(loadError.message || 'Unable to load the published timetable.')
        }
      } finally {
        requestInProgress = false
        if (active) {
          setIsTimetableLoading(false)
        }
      }
    }

    loadTimetables()
    const refreshInterval = window.setInterval(loadTimetables, 15000)
    window.addEventListener('focus', loadTimetables)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', loadTimetables)
    }
  }, [activeSection, navigate, staff])

  useEffect(() => {
    if (activeSection !== 'teaching-timetable' || !staff) {
      return undefined
    }

    let active = true
    const loadTeachingPlans = async () => {
      setIsTeachingPlanLoading(true)
      setTeachingPlanError('')
      try {
        const response = await fetch('/api/staff/teaching-plans', { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load your teaching plans.')
        }
        if (active) {
          const plans = result.plans || []
          setTeachingPlans(plans)
          const selectedPlan = plans.find((plan) => (
            plan.subject === selectedTeachingSubject &&
            plan.schoolClass === selectedTeachingClass &&
            plan.term === selectedTeachingTerm
          ))
          setTeachingTopicsText(selectedPlan?.topics?.join('\n') || '')
        }
      } catch (loadError) {
        if (active) {
          setTeachingPlanError(loadError.message || 'Unable to load your teaching plans.')
        }
      } finally {
        if (active) {
          setIsTeachingPlanLoading(false)
        }
      }
    }

    loadTeachingPlans()
    return () => {
      active = false
    }
  }, [
    activeSection,
    navigate,
    selectedTeachingClass,
    selectedTeachingSubject,
    selectedTeachingTerm,
    staff,
  ])

  useEffect(() => {
    if (
      activeSection !== 'results' ||
      !staff ||
      !selectedClass ||
      !selectedResultSubject ||
      !term ||
      !academicYear
    ) {
      return undefined
    }

    let active = true
    const loadClassResults = async () => {
      setIsResultLoading(true)
      setResultError('')
      setSelectedResultStudentId('')
      try {
        const query = new URLSearchParams({
          class: selectedClass,
          subject: selectedResultSubject,
          term,
          academicYear,
        })
        const response = await fetch(`/api/staff/results?${query}`, { cache: 'no-store' })
        const result = await response.json()
        if (response.status === 401) {
          navigate('/signin', { replace: true })
          return
        }
        if (!response.ok) {
          throw new Error(result.message || 'Unable to load class results.')
        }
        if (active) {
          const savedByStudent = new Map((result.results || []).map((item) => [
            String(item.studentId),
            item,
          ]))
          setResultStudents((result.students || []).map((student) => {
            const saved = savedByStudent.get(String(student.id))
            return {
              ...student,
              marks: Object.fromEntries(resultMarkFields.map(({ value }) => [
                value,
                saved?.marks?.[value] === undefined ? '' : String(saved.marks[value]),
              ])),
              finalScore: saved?.finalScore,
              classPosition: saved?.classPosition,
              classSize: saved?.classSize,
              publishedAt: saved?.publishedAt,
            }
          }))
        }
      } catch (loadError) {
        if (active) {
          setResultError(loadError.message || 'Unable to load class results.')
        }
      } finally {
        if (active) setIsResultLoading(false)
      }
    }

    loadClassResults()
    return () => {
      active = false
    }
  }, [academicYear, activeSection, navigate, selectedClass, selectedResultSubject, staff, term])

  const updateStudentResultMark = (studentId, field, value) => {
    setResultStudents((current) => current.map((student) => (
      String(student.id) === String(studentId)
        ? { ...student, marks: { ...student.marks, [field]: value } }
        : student
    )))
    setResultNotice('')
  }

  const publishResults = async (event) => {
    event.preventDefault()
    setResultError('')
    setResultNotice('')
    const selectedStudent = resultStudents.find((student) => (
      String(student.id) === String(selectedResultStudentId)
    ))
    if (!selectedStudent) {
      setResultError('Select a student from the class list first.')
      return
    }
    if (resultMarkFields.some(({ value }) => (
      selectedStudent.marks[value] === '' ||
      !Number.isFinite(Number(selectedStudent.marks[value])) ||
      !Number.isInteger(Number(selectedStudent.marks[value])) ||
      Number(selectedStudent.marks[value]) < 0 ||
      Number(selectedStudent.marks[value]) > 100
    ))) {
      setResultError('Enter every mark as a whole number between 0 and 100.')
      return
    }
    if (
      selectedStudent.publishedAt &&
      !window.confirm(`Republishing will replace ${selectedStudent.name}’s marks for this subject, term, and session. Continue?`)
    ) {
      return
    }

    setIsPublishingResults(true)
    try {
      const response = await fetch('/api/staff/results/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class: selectedClass,
          subject: selectedResultSubject,
          term,
          academicYear,
          entries: [{
            studentId: selectedStudent.id,
            marks: Object.fromEntries(resultMarkFields.map(({ value }) => [
              value,
              Number(selectedStudent.marks[value]),
            ])),
          }],
        }),
      })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to publish results.')
      }
      setResultNotice(result.message)
      const savedByStudent = new Map((result.results || []).map((item) => [
        String(item.studentId),
        item,
      ]))
      setResultStudents((current) => current.map((student) => {
        const saved = savedByStudent.get(String(student.id))
        return saved
          ? {
            ...student,
            marks: Object.fromEntries(resultMarkFields.map(({ value }) => [
              value,
              String(saved.marks[value]),
            ])),
            finalScore: saved.finalScore,
            classPosition: saved.classPosition,
            classSize: saved.classSize,
            publishedAt: saved.publishedAt,
          }
          : student
      }))
    } catch (publishError) {
      setResultError(publishError.message || 'Unable to publish results.')
    } finally {
      setIsPublishingResults(false)
    }
  }

  const addAssignedClass = async (event) => {
    event.preventDefault()
    setStaffClassError('')
    setStaffClassNotice('')
    if (!staffClassToAdd) {
      setStaffClassError('Choose a class to add.')
      return
    }

    setIsAddingStaffClass(true)
    try {
      const response = await fetch('/api/staff/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolClass: staffClassToAdd }),
      })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to add this class.')
      }

      setStaff((current) => current ? { ...current, classes: result.classes } : current)
      setSelectedClass((current) => current || staffClassToAdd)
      setSelectedTeachingClass((current) => current || staffClassToAdd)
      setStaffClassToAdd('')
      setStaffClassNotice(result.message)
    } catch (addError) {
      setStaffClassError(addError.message || 'Unable to add this class.')
    } finally {
      setIsAddingStaffClass(false)
    }
  }

  const selectedResultStudent = resultStudents.find((student) => (
    String(student.id) === String(selectedResultStudentId)
  ))
  const hasCompleteSelectedMarks = selectedResultStudent && resultMarkFields.every(({ value }) => {
    const mark = Number(selectedResultStudent.marks[value])
    return selectedResultStudent.marks[value] !== ''
      && Number.isInteger(mark)
      && mark >= 0
      && mark <= 100
  })
  const selectedResultAverage = hasCompleteSelectedMarks
    ? Number((resultMarkFields.reduce(
      (sum, { value }) => sum + Number(selectedResultStudent.marks[value]),
      0,
    ) / resultMarkFields.length).toFixed(2))
    : null
  const selectedResultPosition = selectedResultAverage === null
    ? null
    : 1 + resultStudents.filter((student) => (
      String(student.id) !== String(selectedResultStudentId)
      && student.publishedAt
      && Number(student.finalScore) > selectedResultAverage
    )).length
  const selectedResultClassSize = selectedResultAverage === null
    ? 0
    : 1 + resultStudents.filter((student) => (
      String(student.id) !== String(selectedResultStudentId) && student.publishedAt
    )).length
  const rankedResultStudents = [...resultStudents].sort((first, second) => {
    const firstHasPublishedResult = Boolean(first.publishedAt)
    const secondHasPublishedResult = Boolean(second.publishedAt)
    if (firstHasPublishedResult !== secondHasPublishedResult) {
      return firstHasPublishedResult ? -1 : 1
    }
    if (firstHasPublishedResult) {
      return first.classPosition - second.classPosition
        || second.finalScore - first.finalScore
        || first.name.localeCompare(second.name)
    }
    return first.name.localeCompare(second.name)
  })
  const selectedTeachingPlan = teachingPlans.find((plan) => (
    plan.subject === selectedTeachingSubject &&
    plan.schoolClass === selectedTeachingClass &&
    plan.term === selectedTeachingTerm
  ))
  const selectedTermPlans = teachingPlans.filter((plan) => plan.term === selectedTeachingTerm)
  const selectedTeachingTermLabel = terms.find((schoolTerm) => (
    schoolTerm.value === selectedTeachingTerm
  ))?.label || selectedTeachingTerm

  const updateTeachingPlanSelection = (field, value) => {
    const selection = {
      subject: field === 'subject' ? value : selectedTeachingSubject,
      schoolClass: field === 'class' ? value : selectedTeachingClass,
      term: field === 'term' ? value : selectedTeachingTerm,
    }

    if (field === 'subject') setSelectedTeachingSubject(value)
    if (field === 'class') setSelectedTeachingClass(value)
    if (field === 'term') setSelectedTeachingTerm(value)

    const plan = teachingPlans.find((item) => (
      item.subject === selection.subject &&
      item.schoolClass === selection.schoolClass &&
      item.term === selection.term
    ))
    setTeachingTopicsText(plan?.topics?.join('\n') || '')
    setTeachingPlanError('')
    setTeachingPlanNotice('')
  }

  const openTeachingPlanEditor = (existingPlan) => {
    const assignments = (staff?.subjects || []).flatMap((subject) => (
      (staff?.classes || []).map((schoolClass) => ({ subject, schoolClass }))
    ))
    const nextAssignment = assignments.find((assignment) => !teachingPlans.some((plan) => (
      plan.subject === assignment.subject &&
      plan.schoolClass === assignment.schoolClass &&
      plan.term === selectedTeachingTerm
    )))
    const assignment = existingPlan || nextAssignment || assignments[0]
    if (!assignment) {
      return
    }

    const plan = existingPlan || teachingPlans.find((item) => (
      item.subject === assignment.subject &&
      item.schoolClass === assignment.schoolClass &&
      item.term === selectedTeachingTerm
    ))
    setSelectedTeachingSubject(assignment.subject)
    setSelectedTeachingClass(assignment.schoolClass)
    setTeachingTopicsText(plan?.topics?.join('\n') || '')
    setTeachingPlanError('')
    setTeachingPlanNotice('')
    setIsTeachingPlanEditorOpen(true)
  }

  const saveTeachingPlan = async (event) => {
    event.preventDefault()
    setTeachingPlanError('')
    setTeachingPlanNotice('')
    const topics = teachingTopicsText.split(/\r?\n/).map((topic) => topic.trim()).filter(Boolean)

    if (!selectedTeachingSubject || !selectedTeachingClass) {
      setTeachingPlanError('Choose an assigned subject and class before saving.')
      return
    }
    if (topics.length > 60 || topics.some((topic) => topic.length > 200)) {
      setTeachingPlanError('A term plan can contain up to 60 topics, with no more than 200 characters per topic.')
      return
    }

    setIsSavingTeachingPlan(true)
    try {
      const response = await fetch('/api/staff/teaching-plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedTeachingSubject,
          schoolClass: selectedTeachingClass,
          term: selectedTeachingTerm,
          topics,
        }),
      })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to save the teaching plan.')
      }
      setTeachingPlans((currentPlans) => [
        ...currentPlans.filter((plan) => !(
          plan.subject === result.plan.subject &&
          plan.schoolClass === result.plan.schoolClass &&
          plan.term === result.plan.term
        )),
        result.plan,
      ])
      setTeachingPlanNotice(result.message)
      setIsTeachingPlanEditorOpen(false)
    } catch (saveError) {
      setTeachingPlanError(saveError.message || 'Unable to save the teaching plan.')
    } finally {
      setIsSavingTeachingPlan(false)
    }
  }

  const publishTeachingPlan = async (event) => {
    event.preventDefault()
    const planId = teachingPlanToPublish?.id || teachingPlanToPublish?._id
    if (!planId) {
      setTeachingPlanError('This teaching plan is missing its record ID. Refresh and try again.')
      return
    }
    if (!schoolClasses.includes(publishTargetClass)) {
      setTeachingPlanError('Choose a valid class to publish this Scheme of Work to.')
      return
    }

    setTeachingPlanError('')
    setTeachingPlanNotice('')
    setPublishingTeachingPlanId(`${planId}:${publishTargetClass}`)
    try {
      const response = await fetch(`/api/staff/teaching-plans/${planId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolClass: publishTargetClass }),
      })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to publish the Scheme of Work.')
      }
      setTeachingPlans((currentPlans) => [
        ...currentPlans.filter((currentPlan) => !(
          currentPlan.subject === result.plan.subject &&
          currentPlan.schoolClass === result.plan.schoolClass &&
          currentPlan.term === result.plan.term
        )),
        result.plan,
      ])
      setTeachingPlanNotice(result.message)
      setTeachingPlanToPublish(null)
    } catch (publishError) {
      setTeachingPlanError(publishError.message || 'Unable to publish the Scheme of Work.')
    } finally {
      setPublishingTeachingPlanId('')
    }
  }

  const deleteTeachingPlan = async (plan) => {
    const planId = plan.id || plan._id
    if (!planId) {
      setTeachingPlanError('This Scheme of Work is missing its record ID. Refresh and try again.')
      return
    }

    const confirmation = plan.publishedAt
      ? `Delete the ${plan.subject} Scheme of Work for ${plan.schoolClass}? Students will no longer be able to view it.`
      : `Delete the ${plan.subject} Scheme of Work for ${plan.schoolClass}?`
    if (!window.confirm(confirmation)) {
      return
    }

    setTeachingPlanError('')
    setTeachingPlanNotice('')
    setDeletingTeachingPlanId(planId)
    try {
      const response = await fetch(`/api/staff/teaching-plans/${planId}`, { method: 'DELETE' })
      const result = await response.json()
      if (response.status === 401) {
        navigate('/signin', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete the Scheme of Work.')
      }
      setTeachingPlans((currentPlans) => currentPlans.filter((currentPlan) => !(
        currentPlan.subject === plan.subject &&
        currentPlan.schoolClass === plan.schoolClass &&
        currentPlan.term === plan.term
      )))
      setTeachingPlanNotice(result.message)
    } catch (deleteError) {
      setTeachingPlanError(deleteError.message || 'Unable to delete the Scheme of Work.')
    } finally {
      setDeletingTeachingPlanId('')
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/staff/logout', { method: 'POST' })
    } finally {
      navigate('/signin', { replace: true })
    }
  }

  const initials = staff?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'ST'

  const selectedSection = sections.find((section) => section.id === activeSection) || sections[0]

  return (
    <div className={`admin-layout${isSidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className='admin-sidebar'>
        <div className='admin-brand'>
          <img src={cssLogo} alt='Community Secondary School logo' />
          <div className='admin-brand-copy'>
            <h2>Community Secondary School</h2>
            <p>Staff Portal</p>
          </div>
        </div>
        <button
          type='button'
          className='sidebar-toggle staff-sidebar-toggle'
          onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isSidebarCollapsed}
          title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span aria-hidden='true'>{isSidebarCollapsed ? '›' : '‹'}</span>
        </button>
        <button
          type='button'
          onClick={() => setActiveSection('profile')}
          aria-current={activeSection === 'profile' ? 'page' : undefined}
          className={`staff-profile-button${activeSection === 'profile' ? ' active' : ''}`}
          title={staff?.name || 'Staff profile'}
        >
          {staff?.hasPassportPhoto ? (
            <img src='/api/staff/me/photo' alt='' />
          ) : (
            <span className='staff-profile-initials'>{initials}</span>
          )}
          <span className='admin-nav-label'>
            <strong>{staff?.name || 'Staff profile'}</strong>
            <small>{staff?.email || 'Your account'}</small>
          </span>
        </button>
        <nav aria-label='Staff navigation' className='admin-navigation'>
          {sections.map((section) => section.id === 'teaching-timetable' ? (
            <div key={section.id} className='staff-navigation-group'>
              <button
                type='button'
                onClick={() => {
                  const wasActive = activeSection === section.id
                  setActiveSection(section.id)
                  setIsSchemeOfWorkExpanded((expanded) => wasActive ? !expanded : true)
                }}
                aria-current={activeSection === section.id ? 'page' : undefined}
                aria-expanded={isSchemeOfWorkExpanded}
                aria-controls='staff-scheme-of-work-terms'
                className={`staff-navigation-button${activeSection === section.id ? ' active' : ''}`}
                title={section.label}
              >
                <span className='admin-nav-icon' aria-hidden='true'>{section.icon}</span>
                <span className='admin-nav-label'>{section.label}</span>
                <span className='staff-scheme-chevron' aria-hidden='true'>
                  {isSchemeOfWorkExpanded ? '⌄' : '›'}
                </span>
              </button>
              {isSchemeOfWorkExpanded && (
                <div id='staff-scheme-of-work-terms' role='group' aria-label='Scheme of Work terms' className='staff-term-navigation'>
                  {terms.map((schoolTerm, index) => (
                    <button
                      key={schoolTerm.value}
                      type='button'
                      onClick={() => {
                        setActiveSection(section.id)
                        setIsTeachingPlanEditorOpen(false)
                        updateTeachingPlanSelection('term', schoolTerm.value)
                      }}
                      aria-current={activeSection === section.id && selectedTeachingTerm === schoolTerm.value ? 'page' : undefined}
                      className={`staff-term-navigation-button${
                        activeSection === section.id && selectedTeachingTerm === schoolTerm.value ? ' active' : ''
                      }`}
                      title={schoolTerm.label}
                    >
                      <span className='staff-term-number' aria-hidden='true'>{index + 1}</span>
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
              onClick={() => setActiveSection(section.id)}
              aria-current={activeSection === section.id ? 'page' : undefined}
              className={`staff-navigation-button${activeSection === section.id ? ' active' : ''}`}
              title={section.label}
            >
              <span className='admin-nav-icon' aria-hidden='true'>{section.icon}</span>
              <span className='admin-nav-label'>{section.label}</span>
            </button>
          ))}
        </nav>
        <button
          type='button'
          onClick={handleLogout}
          className='logout-btn'
        >
          <span className='admin-nav-icon' aria-hidden='true'>↪</span>
          <span className='admin-nav-label'>Sign out</span>
        </button>
      </aside>

      <main className='admin-content'>
        <header className='admin-content-header'>
          <div className='admin-school-profile'>
            <div className='admin-school-copy'>
              <p>Community Secondary School</p>
              <span>Staff Portal</span>
            </div>
            {staff?.hasPassportPhoto && <img src='/api/staff/me/photo' alt={`${staff.name} profile`} />}
          </div>
        </header>
        {activeSection !== 'teaching-timetable' && (
          <>
            <p className='text-xs font-bold uppercase tracking-[0.16em] text-blue-700'>Staff workspace</p>
            <h1 className='mt-2 text-3xl font-bold text-blue-950'>
              {isLoading
                ? 'Loading account...'
                : activeSection === 'profile'
                  ? `Welcome${staff?.name ? `, ${staff.name}` : ''}`
                  : selectedSection.label}
            </h1>
            <p className='mt-2 text-slate-600'>Manage your profile, teaching subjects, academic period, and results.</p>
          </>
        )}

        {error && (
          <p role='alert' className='mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
            {error}
          </p>
        )}

        {isLoading && !error && (
          <p role='status' className='mt-8 rounded-2xl border border-blue-100 bg-white p-6 text-slate-600 shadow-sm'>
            Loading your staff account...
          </p>
        )}

        {!isLoading && staff && activeSection === 'profile' && (
          <section className='mt-7'>
            <div className='rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
              <div className='flex flex-col gap-6 sm:flex-row sm:items-center'>
                {staff.hasPassportPhoto ? (
                  <img
                    src='/api/staff/me/photo'
                    alt={`${staff.name} profile`}
                    className='h-32 w-32 rounded-3xl border-4 border-blue-50 object-cover shadow-sm'
                  />
                ) : (
                  <div className='flex h-32 w-32 items-center justify-center rounded-3xl bg-blue-100 text-4xl font-black text-blue-900'>
                    {initials}
                  </div>
                )}
                <div>
                  <p className='text-sm font-bold uppercase tracking-wide text-blue-700'>Staff profile</p>
                  <h2 className='mt-2 text-3xl font-black text-blue-950'>{staff.name}</h2>
                  {staff.staffNumber && (
                    <p className='mt-2 font-semibold text-blue-800'>Staff number: {staff.staffNumber}</p>
                  )}
                  <p className='mt-2 text-slate-600'>{staff.email}</p>
                  <p className='mt-1 text-slate-600'>{staff.phone}</p>
                  <span className='mt-4 inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800'>
                    Account active
                  </span>
                </div>
              </div>
            </div>

            <div className='mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
              <article className='rounded-2xl border border-blue-100 bg-white p-5 shadow-sm'>
                <p className='text-sm font-semibold text-slate-500'>Subjects</p>
                <p className='mt-2 text-3xl font-black text-blue-950'>{staff.subjects?.length || 0}</p>
                <button
                  type='button'
                  onClick={() => setActiveSection('subjects')}
                  className='mt-4 text-sm font-bold text-blue-700 hover:text-blue-900'
                >
                  View subjects
                </button>
              </article>
              <article className='rounded-2xl border border-blue-100 bg-white p-5 shadow-sm'>
                <p className='text-sm font-semibold text-slate-500'>Assigned classes</p>
                <p className='mt-2 text-3xl font-black text-blue-950'>{staff.classes?.length || 0}</p>
                <p className='mt-4 text-sm text-slate-600'>{staff.classes?.join(', ') || 'No classes assigned'}</p>
                <form onSubmit={addAssignedClass} className='mt-4'>
                  <label htmlFor='staff-add-class' className='sr-only'>Add a class to your assignments</label>
                  <div className='flex flex-wrap gap-2'>
                    <select
                      id='staff-add-class'
                      value={staffClassToAdd}
                      onChange={(event) => {
                        setStaffClassToAdd(event.target.value)
                        setStaffClassError('')
                        setStaffClassNotice('')
                      }}
                      disabled={isAddingStaffClass || staff.classes?.length === schoolClasses.length}
                      className='min-w-0 flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100'
                    >
                      <option value=''>Choose a class</option>
                      {schoolClasses
                        .filter((schoolClass) => !staff.classes?.includes(schoolClass))
                        .map((schoolClass) => <option key={schoolClass}>{schoolClass}</option>)}
                    </select>
                    <button
                      type='submit'
                      disabled={!staffClassToAdd || isAddingStaffClass}
                      className='rounded-xl bg-blue-800 px-3 py-2 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
                    >
                      {isAddingStaffClass ? 'Adding...' : 'Add class'}
                    </button>
                  </div>
                </form>
                {staffClassError && (
                  <p role='alert' className='mt-3 text-sm text-red-700'>{staffClassError}</p>
                )}
                {staffClassNotice && (
                  <p role='status' className='mt-3 text-sm text-green-700'>{staffClassNotice}</p>
                )}
              </article>
              <article className='rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1'>
                <p className='text-sm font-semibold text-slate-500'>Academic period</p>
                <p className='mt-2 text-xl font-black text-blue-950'>{term}</p>
                <p className='mt-1 text-sm text-slate-600'>{academicYear}</p>
                <button
                  type='button'
                  onClick={() => setActiveSection('period-session')}
                  className='mt-4 text-sm font-bold text-blue-700 hover:text-blue-900'
                >
                  View period &amp; session
                </button>
              </article>
            </div>
          </section>
        )}

        {!isLoading && staff && activeSection === 'subjects' && (
          <section className='mt-7'>
            <h2 className='text-2xl font-black text-blue-950'>My subjects</h2>
            <p className='mt-2 text-slate-600'>Subjects and classes assigned to your staff account.</p>
            {staff.subjects?.length ? (
              <div className='mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
                {staff.subjects.map((subject) => (
                  <article key={subject} className='rounded-2xl border border-blue-100 bg-white p-6 shadow-sm'>
                    <span className='flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 font-black text-blue-900' aria-hidden='true'>
                      {subject.trim().slice(0, 1).toUpperCase()}
                    </span>
                    <h3 className='mt-4 text-xl font-bold text-blue-950'>{subject}</h3>
                    <p className='mt-4 text-xs font-bold uppercase tracking-wide text-slate-500'>Assigned classes</p>
                    <div className='mt-2 flex flex-wrap gap-2'>
                      {(staff.classes || []).map((schoolClass) => (
                        <span key={schoolClass} className='rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800'>
                          {schoolClass}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className='mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                No subjects have been assigned yet. Please contact the administrator.
              </p>
            )}
          </section>
        )}

        {!isLoading && staff && activeSection === 'teaching-timetable' && (
          <section className='mt-7'>
            <div className='flex flex-wrap items-start justify-between gap-4'>
              <div>
                <h2 className='text-2xl font-black text-blue-950'>Scheme of Work · {selectedTeachingTermLabel}</h2>
                <p className='mt-2 text-slate-600'>
                  View or create teaching topics for this term, subject, and class.
                </p>
              </div>
              <button
                type='button'
                onClick={() => {
                  if (isTeachingPlanEditorOpen) {
                    setIsTeachingPlanEditorOpen(false)
                  } else {
                    openTeachingPlanEditor()
                  }
                }}
                disabled={isTeachingPlanLoading || isSavingTeachingPlan}
                className='rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
              >
                {isTeachingPlanEditorOpen ? 'Back to Scheme of Work' : 'Create Scheme of Work'}
              </button>
            </div>

            {teachingPlanError && (
              <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                {teachingPlanError}
              </p>
            )}
            {teachingPlanNotice && (
              <p role='status' className='mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>
                {teachingPlanNotice}
              </p>
            )}
            {isTeachingPlanLoading ? (
              <p role='status' className='mt-5 rounded-2xl border border-blue-100 bg-white p-5 text-slate-600'>
                Loading your teaching plans...
              </p>
            ) : isTeachingPlanEditorOpen ? (
              !staff.subjects?.length || !staff.classes?.length ? (
                <p className='mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900'>
                  An administrator must assign at least one subject and class before you can create a teaching plan.
                </p>
              ) : (
              <form onSubmit={saveTeachingPlan} className='mt-5 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
                <div className='grid gap-5 sm:grid-cols-2'>
                  <div>
                    <label htmlFor='teaching-plan-subject' className='block text-sm font-semibold text-slate-700'>
                      Subject
                    </label>
                    <select
                      id='teaching-plan-subject'
                      value={selectedTeachingSubject}
                      onChange={(event) => updateTeachingPlanSelection('subject', event.target.value)}
                      className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                    >
                      {staff.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor='teaching-plan-class' className='block text-sm font-semibold text-slate-700'>
                      Class
                    </label>
                    <select
                      id='teaching-plan-class'
                      value={selectedTeachingClass}
                      onChange={(event) => updateTeachingPlanSelection('class', event.target.value)}
                      className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                    >
                      {staff.classes.map((schoolClass) => <option key={schoolClass}>{schoolClass}</option>)}
                    </select>
                  </div>
                </div>

                <div className='mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 p-4'>
                  <div>
                    <p className='text-xs font-semibold uppercase tracking-wide text-blue-700'>Selected term</p>
                    <p className='mt-1 text-lg font-bold text-blue-950'>
                      {terms.find((schoolTerm) => schoolTerm.value === selectedTeachingTerm)?.label}
                    </p>
                  </div>
                  <p className='text-sm text-slate-600'>Choose a term from the Scheme of Work menu.</p>
                </div>

                <div className='mt-6'>
                  <label htmlFor='teaching-plan-topics' className='block text-sm font-semibold text-slate-700'>
                    Topics to teach
                  </label>
                  <textarea
                    id='teaching-plan-topics'
                    rows={10}
                    value={teachingTopicsText}
                    onChange={(event) => {
                      setTeachingTopicsText(event.target.value)
                      setTeachingPlanError('')
                      setTeachingPlanNotice('')
                    }}
                    placeholder={'Enter one topic per line, for example:\nFractions and decimals\nArea and perimeter'}
                    className='mt-2 w-full resize-y rounded-xl border border-blue-200 px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  />
                  <p className='mt-2 text-xs text-slate-500'>
                    Put each topic on a new line. You can save up to 60 topics, with up to 200 characters per topic.
                  </p>
                </div>

                {selectedTeachingPlan?.updatedAt && (
                  <p className='mt-4 text-xs text-slate-500'>
                    Last saved {formatPublishedAt(selectedTeachingPlan.updatedAt)}
                  </p>
                )}
                <button
                  type='submit'
                  disabled={isSavingTeachingPlan}
                  className='mt-5 rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
                >
                  {isSavingTeachingPlan ? 'Saving scheme...' : 'Save Scheme of Work'}
                </button>
              </form>
              )
            ) : selectedTermPlans.length ? (
              <div className='mt-5 grid gap-4'>
                {selectedTermPlans.map((plan) => (
                  <article
                    key={`${plan.subject}-${plan.schoolClass}-${plan.term}`}
                    className='rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6'
                  >
                    <div className='flex flex-wrap items-start justify-between gap-3'>
                      <div>
                        <h3 className='text-xl font-bold text-blue-950'>{plan.subject}</h3>
                        <p className='mt-1 text-sm text-slate-600'>
                          {plan.schoolClass} · {selectedTeachingTermLabel}
                        </p>
                        <p className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                          plan.publishedAt && JSON.stringify(plan.topics) === JSON.stringify(plan.publishedTopics || [])
                            ? 'bg-green-100 text-green-800'
                            : plan.publishedAt
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}>
                          {plan.publishedAt && JSON.stringify(plan.topics) === JSON.stringify(plan.publishedTopics || [])
                            ? 'Published to students'
                            : plan.publishedAt
                              ? 'Unpublished changes'
                              : 'Draft'}
                        </p>
                      </div>
                      <div className='flex flex-wrap gap-2'>
                        <button
                          type='button'
                          onClick={() => openTeachingPlanEditor(plan)}
                          disabled={Boolean(deletingTeachingPlanId) || Boolean(publishingTeachingPlanId)}
                          className='rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50'
                        >
                          Edit scheme
                        </button>
                        <button
                          type='button'
                          onClick={() => {
                            setTeachingPlanToPublish(plan)
                            setPublishTargetClass(plan.schoolClass)
                            setTeachingPlanError('')
                            setTeachingPlanNotice('')
                          }}
                          disabled={Boolean(deletingTeachingPlanId) || Boolean(publishingTeachingPlanId)}
                          className='rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
                        >
                          {plan.publishedAt
                            ? 'Publish updates to students'
                            : 'Publish to students'}
                        </button>
                        <button
                          type='button'
                          onClick={() => deleteTeachingPlan(plan)}
                          disabled={Boolean(deletingTeachingPlanId) || Boolean(publishingTeachingPlanId)}
                          className='rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60'
                        >
                          {deletingTeachingPlanId === (plan.id || plan._id) ? 'Deleting...' : 'Delete scheme'}
                        </button>
                      </div>
                    </div>
                    {plan.topics?.length ? (
                      <ol className='mt-5 list-decimal space-y-2 pl-5 text-slate-700'>
                        {plan.topics.map((topic, index) => (
                          <li key={`${index}-${topic}`} className='pl-1'>{topic}</li>
                        ))}
                      </ol>
                    ) : (
                      <p className='mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600'>
                        No topics have been added to this scheme yet.
                      </p>
                    )}
                    {plan.updatedAt && (
                      <p className='mt-4 text-xs text-slate-500'>Last saved {formatPublishedAt(plan.updatedAt)}</p>
                    )}
                    {plan.publishedAt && (
                      <p className='mt-1 text-xs text-slate-500'>Last published {formatPublishedAt(plan.publishedAt)}</p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className='mt-5 rounded-2xl border border-blue-100 bg-white p-6 text-slate-600 shadow-sm'>
                No Scheme of Work has been created for {selectedTeachingTermLabel} yet. Use the button above to start one.
              </p>
            )}
            {teachingPlanToPublish && (
              <div
                className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4'
                role='presentation'
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && !publishingTeachingPlanId) {
                    setTeachingPlanToPublish(null)
                  }
                }}
              >
                <form
                  onSubmit={publishTeachingPlan}
                  role='dialog'
                  aria-modal='true'
                  aria-labelledby='publish-scheme-title'
                  className='w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl sm:p-7'
                >
                  <h3 id='publish-scheme-title' className='text-2xl font-black text-blue-950'>
                    Publish Scheme of Work
                  </h3>
                  <p className='mt-2 text-sm leading-6 text-slate-600'>
                    Choose the class that should receive {teachingPlanToPublish.subject} for {selectedTeachingTermLabel}.
                  </p>
                  <label htmlFor='publish-scheme-class' className='mt-5 block text-sm font-semibold text-slate-700'>
                    Publish to class
                  </label>
                  <select
                    id='publish-scheme-class'
                    value={publishTargetClass}
                    onChange={(event) => setPublishTargetClass(event.target.value)}
                    required
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  >
                    {schoolClasses.map((schoolClass) => (
                      <option key={schoolClass} value={schoolClass}>{schoolClass}</option>
                    ))}
                  </select>
                  {teachingPlanError && (
                    <p role='alert' className='mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700'>
                      {teachingPlanError}
                    </p>
                  )}
                  <div className='mt-6 flex flex-wrap justify-end gap-3'>
                    <button
                      type='button'
                      onClick={() => setTeachingPlanToPublish(null)}
                      disabled={Boolean(publishingTeachingPlanId)}
                      className='rounded-xl border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 disabled:opacity-60'
                    >
                      Cancel
                    </button>
                    <button
                      type='submit'
                      disabled={Boolean(publishingTeachingPlanId)}
                      className='rounded-xl bg-blue-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
                    >
                      {publishingTeachingPlanId ? 'Publishing...' : 'Confirm and publish'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        )}

        {!isLoading && staff && activeSection === 'period-session' && (
          <section className='mt-7'>
            <h2 className='text-2xl font-black text-blue-950'>Period &amp; session</h2>
            <p className='mt-2 text-slate-600'>Choose the academic period you want to view in your staff workspace.</p>
            <div className='mt-5 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
              <div className='grid gap-5 sm:grid-cols-2'>
                <div>
                  <label htmlFor='staff-academic-year' className='block text-sm font-semibold text-slate-700'>
                    Academic session
                  </label>
                  <select
                    id='staff-academic-year'
                    value={academicYear}
                    onChange={(event) => setAcademicYear(event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  >
                    {academicYears.map((year) => <option key={year}>{year}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor='staff-term' className='block text-sm font-semibold text-slate-700'>
                    Term / period
                  </label>
                  <select
                    id='staff-term'
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  >
                    {terms.map((schoolTerm) => (
                      <option key={schoolTerm.value} value={schoolTerm.value}>{schoolTerm.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className='mt-6 rounded-2xl bg-blue-50 p-5'>
                <p className='text-sm font-semibold text-blue-800'>Selected academic period</p>
                <p className='mt-1 text-xl font-black text-blue-950'>
                  {terms.find((schoolTerm) => schoolTerm.value === term)?.label} · {academicYear}
                </p>
                <p className='mt-3 text-sm text-slate-600'>
                  Your assigned classes: {staff.classes?.join(', ') || 'None assigned'}
                </p>
              </div>
            </div>

            <section className='mt-6 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
              <div className='flex flex-wrap items-start justify-between gap-3'>
                <div>
                  <h3 className='text-xl font-bold text-blue-950'>Published school exam timetable</h3>
                  <p className='mt-1 text-sm text-slate-600'>
                    Timetables published by the admin appear here for your assigned classes.
                  </p>
                </div>
                <span className='rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800'>
                  Updates automatically
                </span>
              </div>

              {timetableError && (
                <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                  {timetableError}
                </p>
              )}
              {isTimetableLoading && (
                <p role='status' className='mt-5 text-slate-600'>Loading the published timetable...</p>
              )}
              {!isTimetableLoading && !timetableError && examTimetables.length === 0 && (
                <p className='mt-5 rounded-xl border border-blue-100 bg-blue-50 p-5 text-slate-700'>
                  No timetable is available yet. The admin’s published schedule for your assigned classes will appear here.
                </p>
              )}
              {!timetableError && examTimetables.map((timetable) => (
                <article key={timetable.level} className='mt-6 border-t border-blue-100 pt-5'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <h4 className='text-lg font-bold text-blue-950'>
                      {timetable.level === 'junior' ? 'Junior' : 'Senior'} timetable
                    </h4>
                    {timetable.publishedAt && (
                      <p className='text-xs text-slate-500'>
                        Published {formatPublishedAt(timetable.publishedAt)}
                      </p>
                    )}
                  </div>
                  {timetable.entries.length > 0 ? (
                    <div className='mt-4 overflow-x-auto rounded-xl border border-blue-100'>
                      <table className='w-full min-w-[620px] divide-y divide-blue-100 text-left text-sm'>
                        <thead className='bg-blue-50 text-xs uppercase tracking-wide text-blue-900'>
                          <tr>
                            <th scope='col' className='px-4 py-3'>Date</th>
                            <th scope='col' className='px-4 py-3'>Class</th>
                            <th scope='col' className='px-4 py-3'>Subject</th>
                            <th scope='col' className='px-4 py-3'>Start</th>
                            <th scope='col' className='px-4 py-3'>End</th>
                          </tr>
                        </thead>
                        <tbody className='divide-y divide-blue-50 bg-white'>
                          {timetable.entries.map((entry, index) => (
                            <tr key={`${entry.schoolClass}-${entry.date}-${entry.startTime}-${index}`}>
                              <td className='whitespace-nowrap px-4 py-3 font-medium text-slate-800'>
                                {formatTimetableDate(entry.date)}
                              </td>
                              <td className='whitespace-nowrap px-4 py-3 text-slate-700'>{entry.schoolClass}</td>
                              <td className='px-4 py-3 font-semibold text-blue-950'>{entry.subject}</td>
                              <td className='whitespace-nowrap px-4 py-3 text-slate-700'>{entry.startTime}</td>
                              <td className='whitespace-nowrap px-4 py-3 text-slate-700'>{entry.endTime}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className='mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600'>
                      {timetable.publishedAt
                        ? 'There are no published timetable entries for your assigned classes yet.'
                        : `The ${timetable.level} timetable has not been published yet.`}
                    </p>
                  )}
                </article>
              ))}
            </section>
          </section>
        )}

        {!isLoading && staff && activeSection === 'results' && (
          <section className='mt-7'>
            {selectedResultStudent ? (
              <div className='rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
                <button
                  type='button'
                  onClick={() => {
                    setSelectedResultStudentId('')
                    setResultError('')
                    setResultNotice('')
                  }}
                  className='rounded-lg px-2 py-1 text-sm font-bold text-blue-800 hover:bg-blue-100'
                >
                  ← Back to {selectedClass} students
                </button>
                <div className='mt-5 flex flex-wrap items-start justify-between gap-3'>
                  <div>
                    <p className='text-sm font-bold uppercase tracking-wide text-blue-700'>Student result entry</p>
                    <h2 className='mt-1 text-2xl font-black text-blue-950'>{selectedResultStudent.name}</h2>
                    <p className='mt-2 text-slate-600'>
                      {selectedResultSubject} · {selectedClass} · {term} · {academicYear}
                    </p>
                  </div>
                  {selectedResultStudent.publishedAt && (
                    <p className='text-sm font-semibold text-slate-600'>
                      Current position: {selectedResultStudent.classPosition} of {selectedResultStudent.classSize} published
                    </p>
                  )}
                </div>
                {resultError && (
                  <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                    {resultError}
                  </p>
                )}
                {resultNotice && (
                  <p role='status' className='mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>
                    {resultNotice}
                  </p>
                )}
                <form onSubmit={publishResults} className='mt-6'>
                  <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                    {resultMarkFields.map((field) => (
                      <label key={field.value} className='block text-sm font-semibold text-slate-700'>
                        {field.label} / 100
                        <input
                          type='number'
                          inputMode='numeric'
                          min='0'
                          max='100'
                          step='1'
                          required
                          autoFocus={field.value === 'assignment'}
                          aria-label={`${field.label} mark for ${selectedResultStudent.name}`}
                          value={selectedResultStudent.marks[field.value]}
                          onChange={(event) => updateStudentResultMark(
                            selectedResultStudent.id,
                            field.value,
                            event.target.value,
                          )}
                          className='mt-2 w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-slate-900'
                        />
                      </label>
                    ))}
                  </div>
                  <div
                    aria-live='polite'
                    className='mt-5 grid gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 sm:grid-cols-2'
                  >
                    <p className='text-sm text-slate-700'>
                      Final average:{' '}
                      <strong className='text-blue-950'>
                        {selectedResultAverage === null ? 'Enter all four marks' : `${selectedResultAverage.toFixed(2)} / 100`}
                      </strong>
                    </p>
                    <p className='text-sm text-slate-700'>
                      Position preview:{' '}
                      <strong className='text-blue-950'>
                        {selectedResultPosition === null
                          ? 'Available after all marks are entered'
                          : `${selectedResultPosition} of ${selectedResultClassSize} scored`}
                      </strong>
                    </p>
                  </div>
                  <div className='mt-5 flex flex-wrap items-center justify-between gap-3'>
                    <p className='text-sm text-slate-500'>
                      Use whole-number marks. The final average may include decimals.
                    </p>
                    <button
                      type='submit'
                      disabled={isPublishingResults || isResultLoading}
                      className='rounded-xl bg-blue-800 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60'
                    >
                      {isPublishingResults
                        ? 'Publishing result...'
                        : selectedResultStudent.publishedAt ? 'Update and publish result' : 'Publish result to student'}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <>
                <h2 className='text-2xl font-black text-blue-950'>Results</h2>
                <p className='mt-2 text-slate-600'>
                  Select a student in your class to enter or update their marks. Each mark is out of 100; the final subject score is their average.
                </p>
                <div className='mt-5 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8'>
              <div className='grid gap-5 sm:grid-cols-2 xl:grid-cols-4'>
                <div>
                  <label htmlFor='staff-result-class' className='block text-sm font-semibold text-slate-700'>
                    Class
                  </label>
                  <select
                    id='staff-result-class'
                    value={selectedClass}
                    onChange={(event) => setSelectedClass(event.target.value)}
                    disabled={!staff.classes?.length}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100'
                  >
                    {(staff.classes || []).map((schoolClass) => <option key={schoolClass}>{schoolClass}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor='staff-result-subject' className='block text-sm font-semibold text-slate-700'>
                    Subject
                  </label>
                  <select
                    id='staff-result-subject'
                    value={selectedResultSubject}
                    onChange={(event) => setSelectedResultSubject(event.target.value)}
                    disabled={!staff.subjects?.length}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100'
                  >
                    {(staff.subjects || []).map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor='staff-result-term' className='block text-sm font-semibold text-slate-700'>
                    Term
                  </label>
                  <select
                    id='staff-result-term'
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  >
                    {terms.map((schoolTerm) => (
                      <option key={schoolTerm.value} value={schoolTerm.value}>{schoolTerm.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor='staff-result-year' className='block text-sm font-semibold text-slate-700'>
                    Academic session
                  </label>
                  <select
                    id='staff-result-year'
                    value={academicYear}
                    onChange={(event) => setAcademicYear(event.target.value)}
                    className='mt-2 w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
                  >
                    {academicYears.map((year) => <option key={year}>{year}</option>)}
                  </select>
                </div>
              </div>
              {resultError && (
                <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700'>
                  {resultError}
                </p>
              )}
              {resultNotice && (
                <p role='status' className='mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800'>
                  {resultNotice}
                </p>
              )}
              {isResultLoading ? (
                <p role='status' className='mt-6 text-slate-600'>Loading class students and saved results...</p>
              ) : !resultStudents.length ? (
                <p className='mt-6 rounded-xl border border-blue-100 bg-slate-50 p-5 text-slate-600'>
                  No active approved students are assigned to {selectedClass || 'this class'}.
                </p>
              ) : (
                <div className='mt-6'>
                  <div className='flex flex-wrap items-center justify-between gap-3'>
                    <div>
                      <h3 className='text-lg font-bold text-blue-950'>
                        {selectedResultSubject} · {selectedClass}
                      </h3>
                      <p className='mt-1 text-sm text-slate-600'>
                        {term} · {academicYear} · {resultStudents.length} students
                      </p>
                    </div>
                    <p className='text-sm text-slate-600'>
                      Published students are ordered from highest average to lowest. Positions update on publish; ties share a position.
                    </p>
                  </div>
                  <ul className='mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
                    {rankedResultStudents.map((student) => (
                      <li key={student.id}>
                        <button
                          type='button'
                          onClick={() => {
                            setSelectedResultStudentId(String(student.id))
                            setResultError('')
                            setResultNotice('')
                          }}
                          className='flex w-full items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white p-4 text-left transition hover:border-blue-400 hover:bg-slate-50'
                        >
                          <span>
                            <span className='block font-bold text-blue-950'>{student.name}</span>
                            <span className='mt-1 block text-xs text-slate-500'>
                              {student.publishedAt
                                ? `Position ${student.classPosition} · ${student.finalScore.toFixed(2)} / 100`
                                : 'No result published'}
                            </span>
                          </span>
                          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                            student.publishedAt ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {student.publishedAt ? 'Published' : 'Select'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default StaffDashboard
