import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import cssLogo from '../assets/csslogo.jpeg'
import './Admin.css'

function AdminLayout() {
  const navigate = useNavigate()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
    } finally {
      localStorage.removeItem('isAdmin')
      navigate('/signin')
    }
  }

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
        <nav className='admin-navigation' aria-label='Admin navigation'>
          <NavLink to='/admin/dashboard' aria-label='Dashboard' title='Dashboard'>
            <span className='admin-nav-icon' aria-hidden='true'>D</span>
            <span className='admin-nav-label'>Dashboard</span>
          </NavLink>
          <NavLink to='/admin/approvals' aria-label='Approvals' title='Approvals'>
            <span className='admin-nav-icon' aria-hidden='true'>A</span>
            <span className='admin-nav-label'>Approvals</span>
          </NavLink>
          <NavLink to='/admin/manage' aria-label='Manage' title='Manage'>
            <span className='admin-nav-icon' aria-hidden='true'>M</span>
            <span className='admin-nav-label'>Manage</span>
          </NavLink>
          <NavLink to='/admin/admissions-window' aria-label='Admission Window' title='Admission Window'>
            <span className='admin-nav-icon' aria-hidden='true'>AW</span>
            <span className='admin-nav-label'>Admission Window</span>
          </NavLink>
          <NavLink to='/admin/exam' aria-label='Exam' title='Exam'>
            <span className='admin-nav-icon' aria-hidden='true'>E</span>
            <span className='admin-nav-label'>Exam</span>
          </NavLink>
          <NavLink to='/admin/fees' aria-label='Fees and Payments' title='Fees and Payments'>
            <span className='admin-nav-icon' aria-hidden='true'>F</span>
            <span className='admin-nav-label'>Fees &amp; Payments</span>
          </NavLink>
          <NavLink to='/admin/staff' aria-label='Staff Accounts' title='Staff Accounts'>
            <span className='admin-nav-icon' aria-hidden='true'>SA</span>
            <span className='admin-nav-label'>Staff Accounts</span>
          </NavLink>
          <NavLink to='/admin/course' aria-label='Course' title='Course'>
            <span className='admin-nav-icon' aria-hidden='true'>C</span>
            <span className='admin-nav-label'>Course</span>
          </NavLink>
          <NavLink to='/admin/attendance' aria-label='Attendance' title='Attendance'>
            <span className='admin-nav-icon' aria-hidden='true'>AT</span>
            <span className='admin-nav-label'>Attendance</span>
          </NavLink>
          <NavLink to='/admin/announcements' aria-label='Announcement' title='Announcement'>
            <span className='admin-nav-icon' aria-hidden='true'>AN</span>
            <span className='admin-nav-label'>Announcement</span>
          </NavLink>
        </nav>

        <button className='logout-btn' onClick={handleLogout}>
          <span className='admin-nav-icon' aria-hidden='true'>↪</span>
          <span className='admin-nav-label'>Logout</span>
        </button>
      </aside>

      <main className='admin-content'>
        <header className='admin-content-header'>
          <div className='admin-school-profile'>
            <div className='admin-school-copy'>
              <p>Community Secondary School</p>
              <span>Admin Panel</span>
            </div>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  )
}

export default AdminLayout
