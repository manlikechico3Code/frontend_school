import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import Dashboard from './admin/Dashboard.jsx'
import Approvals from './admin/Approvals.jsx'
import Manage from './admin/Manage.jsx'
import ProtectedRoute from './admin/ProctectedRoute.jsx'
import ApplicantDashboard from './applicant/ApplicantDashboard.jsx'
import ApplicantLogin from './applicant/ApplicantLogin.jsx'
import SignIn from './auth/SignIn.jsx'
import AdmissionsWindow from './admin/AdmissionsWindow.jsx'
import PublicAdmission from './components/PublicAdmission.jsx'
import ExamManagement from './admin/ExamManagement.jsx'
import AdminSectionPlaceholder from './admin/AdminSectionPlaceholder.jsx'
import PasswordReset from './components/PasswordReset.jsx'
import StaffSetup from './components/StaffSetup.jsx'
import StaffDashboard from './staff/StaffDashboard.jsx'
import StaffManagement from './admin/StaffManagement.jsx'
import AdminFees from './admin/AdminFees.jsx'
import AdminLogin from './admin/AdminLogin.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path='/' element={<App />} />
        <Route path='/admission' element={<PublicAdmission />} />
        <Route path='/signin' element={<SignIn />} />
        <Route path='/applicant/login' element={<ApplicantLogin />} />
        <Route path='/forgot-password' element={<PasswordReset />} />
        <Route path='/staff/setup' element={<StaffSetup />} />
        <Route path='/staff/dashboard' element={<StaffDashboard />} />
        <Route path='/applicant/dashboard' element={<ApplicantDashboard />} />
        <Route path='/admin/login' element={<AdminLogin />} />

        <Route element={<ProtectedRoute />}>
          <Route path='/admin' element={<AdminLayout />}>
            <Route path='dashboard' element={<Dashboard />} />
            <Route path='approvals' element={<Approvals />} />
            <Route path='manage' element={<Manage />} />
            <Route path='admissions-window' element={<AdmissionsWindow />} />
            <Route path='exam' element={<ExamManagement />} />
            <Route path='fees' element={<AdminFees />} />
            <Route path='staff' element={<StaffManagement />} />
            <Route path='course' element={<AdminSectionPlaceholder title='Course' />} />
            <Route path='attendance' element={<AdminSectionPlaceholder title='Attendance' />} />
            <Route path='announcements' element={<AdminSectionPlaceholder title='Announcement' />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
