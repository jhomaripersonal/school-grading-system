import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState({ students: 0, subjects: 0, enrollments: 0, attendanceToday: 0 })
  const [recentStudents, setRecentStudents] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const today = new Date().toISOString().split('T')[0]
      const [s, sub, enr, att, recent] = await Promise.all([
        supabase.from('students').select('id', { count: 'exact', head: true }),
        supabase.from('subjects').select('id', { count: 'exact', head: true }).eq('teacher_id', user.id),
        supabase.from('enrollments').select('id', { count: 'exact', head: true })
          .in('subject_id', (await supabase.from('subjects').select('id').eq('teacher_id', user.id)).data?.map(s => s.id) ?? []),
        supabase.from('attendance').select('id', { count: 'exact', head: true }).eq('date', today),
        supabase.from('students').select('id, name, student_number, created_at').order('created_at', { ascending: false }).limit(5),
      ])
      setStats({
        students: s.count ?? 0,
        subjects: sub.count ?? 0,
        enrollments: enr.count ?? 0,
        attendanceToday: att.count ?? 0,
      })
      setRecentStudents(recent.data ?? [])
      setLoading(false)
    }
    load()
  }, [user])

  if (loading) return (
    <div className="loading-page">
      <div className="spinner" />
      <span>Loading dashboard...</span>
    </div>
  )

  const statCards = [
    { icon: '👥', label: 'Total Students', value: stats.students, color: '#dbeafe', link: '/students' },
    { icon: '📚', label: 'My Subjects', value: stats.subjects, color: '#d1fae5', link: '/subjects' },
    { icon: '📝', label: 'Enrollments', value: stats.enrollments, color: '#ede9fe', link: '/subjects' },
    { icon: '📋', label: "Today's Attendance", value: stats.attendanceToday, color: '#fef3c7', link: '/attendance' },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Welcome back! Here's an overview of your class.</p>
        </div>
      </div>

      <div className="stats-grid">
        {statCards.map((s) => (
          <Link to={s.link} key={s.label} style={{ textDecoration: 'none' }}>
            <div className="stat-card" style={{ cursor: 'pointer' }}>
              <div className="stat-icon" style={{ background: s.color }}>{s.icon}</div>
              <div className="stat-label">{s.label}</div>
              <div className="stat-value">{s.value}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Recently Added Students</span>
          <Link to="/students" className="btn btn-ghost btn-sm">View all →</Link>
        </div>
        {recentStudents.length === 0 ? (
          <div className="empty-state">
            <div className="icon">👥</div>
            <h3>No students yet</h3>
            <p>Add your first student to get started</p>
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: '0 0 12px 12px' }}>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Student No.</th>
                  <th>Added</th>
                </tr>
              </thead>
              <tbody>
                {recentStudents.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 500 }}>{s.name}</td>
                    <td><span className="badge badge-gray">{s.student_number}</span></td>
                    <td style={{ color: 'var(--text-3)', fontSize: 12 }}>
                      {new Date(s.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
