import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import toast from 'react-hot-toast'
import './Sidebar.css'

const navItems = [
  { to: '/', icon: '🏠', label: 'Dashboard', end: true },
  { to: '/students', icon: '👥', label: 'Students' },
  { to: '/subjects', icon: '📚', label: 'Subjects' },
  { to: '/attendance', icon: '📋', label: 'Attendance' },
]

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out')
    navigate('/login')
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-icon">🎓</span>
        <div>
          <div className="brand-name">GradeBook</div>
          <div className="brand-sub">School Grading System</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(({ to, icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <span className="nav-icon">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">{user?.email?.[0]?.toUpperCase() ?? 'T'}</div>
          <div className="user-meta">
            <div className="user-email truncate">{user?.email}</div>
            <div className="user-role">Teacher</div>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={handleLogout} title="Logout">
          ↩
        </button>
      </div>
    </aside>
  )
}
