import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'
import './AttendancePage.css'

const STATUSES = ['present', 'absent', 'late', 'excused']
const STATUS_CLASS = { present: 'att-present', absent: 'att-absent', late: 'att-late', excused: 'att-excused' }
const STATUS_BADGE = { present: 'badge-green', absent: 'badge-red', late: 'badge-yellow', excused: 'badge-blue' }

function toDateStr(d) { return d.toISOString().split('T')[0] }

export default function AttendancePage() {
  const { user } = useAuth()
  const [subjects, setSubjects] = useState([])
  const [selectedSubject, setSelectedSubject] = useState('')
  const [selectedDate, setSelectedDate] = useState(toDateStr(new Date()))
  const [enrollments, setEnrollments] = useState([])
  const [attendance, setAttendance] = useState([])
  const [saving, setSaving] = useState({})
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState('mark') // 'mark' | 'summary'
  const [summary, setSummary] = useState([])

  useEffect(() => {
    supabase.from('subjects').select('id, name').eq('teacher_id', user.id).order('name')
      .then(({ data }) => {
        setSubjects(data ?? [])
        if (data?.length) setSelectedSubject(data[0].id)
      })
  }, [user])

  useEffect(() => {
    if (!selectedSubject) return
    setLoading(true)
    Promise.all([
      supabase.from('enrollments').select('id, students(id, name, student_number)').eq('subject_id', selectedSubject).order('created_at'),
      supabase.from('attendance').select('*').eq('date', selectedDate)
        .in('enrollment_id', []) // placeholder — loaded after
    ]).then(() => {}) // just trigger enrollments load
    supabase.from('enrollments').select('id, students(id, name, student_number)').eq('subject_id', selectedSubject)
      .then(async ({ data: enrs }) => {
        setEnrollments(enrs ?? [])
        if (enrs?.length) {
          const ids = enrs.map(e => e.id)
          const { data: att } = await supabase.from('attendance').select('*').eq('date', selectedDate).in('enrollment_id', ids)
          setAttendance(att ?? [])
        } else {
          setAttendance([])
        }
        setLoading(false)
      })
  }, [selectedSubject, selectedDate])

  useEffect(() => {
    if (view === 'summary' && selectedSubject) loadSummary()
  }, [view, selectedSubject])

  const loadSummary = async () => {
    const { data: enrs } = await supabase.from('enrollments').select('id, students(id, name, student_number)').eq('subject_id', selectedSubject)
    if (!enrs?.length) { setSummary([]); return }
    const ids = enrs.map(e => e.id)
    const { data: att } = await supabase.from('attendance').select('*').in('enrollment_id', ids)
    const rows = enrs.map(e => {
      const records = att?.filter(a => a.enrollment_id === e.id) ?? []
      const total = records.length
      const counts = STATUSES.reduce((acc, s) => ({ ...acc, [s]: records.filter(r => r.status === s).length }), {})
      const rate = total ? Math.round((counts.present + counts.late) / total * 100) : null
      return { ...e, total, counts, rate }
    })
    setSummary(rows)
  }

  const getRecord = (enrollmentId) => attendance.find(a => a.enrollment_id === enrollmentId)

  const handleStatusChange = async (enrollmentId, status) => {
    setSaving(s => ({ ...s, [enrollmentId]: true }))
    const existing = getRecord(enrollmentId)
    let error
    if (existing) {
      ({ error } = await supabase.from('attendance').update({ status }).eq('id', existing.id))
      if (!error) setAttendance(att => att.map(a => a.id === existing.id ? { ...a, status } : a))
    } else {
      const { data, error: e } = await supabase.from('attendance').insert({ enrollment_id: enrollmentId, date: selectedDate, status }).select().single()
      error = e
      if (!error) setAttendance(att => [...att, data])
    }
    if (error) toast.error(error.message)
    setSaving(s => ({ ...s, [enrollmentId]: false }))
  }

  const markAll = async (status) => {
    setSaving(Object.fromEntries(enrollments.map(e => [e.id, true])))
    for (const e of enrollments) await handleStatusChange(e.id, status)
    setSaving({})
    toast.success(`Marked all as ${status}`)
  }


  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Track daily attendance per subject</p>
        </div>
      </div>

      {subjects.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="icon">📋</div>
            <h3>No subjects yet</h3>
            <p>Create subjects first before tracking attendance</p>
          </div>
        </div>
      ) : (
        <>
          <div className="att-controls card card-body">
            <div className="att-filters">
              <div className="form-group">
                <label className="form-label">Subject</label>
                <select className="form-select" value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)}>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Date</label>
                <input className="form-input" type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
              </div>
            </div>
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button className={`tab-btn${view === 'mark' ? ' active' : ''}`} onClick={() => setView('mark')}>📝 Mark Attendance</button>
              <button className={`tab-btn${view === 'summary' ? ' active' : ''}`} onClick={() => setView('summary')}>📊 Summary</button>
            </div>
          </div>

          {view === 'mark' && (
            <div style={{ marginTop: 16 }}>
              {loading ? (
                <div className="loading-page" style={{ height: 200 }}><div className="spinner" /></div>
              ) : enrollments.length === 0 ? (
                <div className="card"><div className="empty-state"><div className="icon">👥</div><h3>No students enrolled</h3><p>Enroll students in this subject first</p></div></div>
              ) : (
                <>
                  <div className="att-summary-bar card card-body">
                    <div className="att-stat-row">
                      <span style={{ fontWeight: 600 }}>{selectedDate}</span>
                      <div className="flex gap-3">
                        <span className="att-stat"><span className="att-present">✓</span> {attendance.filter(a => a.status === 'present').length} Present</span>
                        <span className="att-stat"><span className="att-absent">✗</span> {attendance.filter(a => a.status === 'absent').length} Absent</span>
                        <span className="att-stat"><span className="att-late">~</span> {attendance.filter(a => a.status === 'late').length} Late</span>
                        <span className="att-stat"><span className="att-excused">◎</span> {attendance.filter(a => a.status === 'excused').length} Excused</span>
                      </div>
                      <div className="flex gap-2">
                        <span style={{ fontSize: 12, color: 'var(--text-3)' }}>Mark all:</span>
                        {STATUSES.map(s => (
                          <button key={s} className="btn btn-secondary btn-sm" onClick={() => markAll(s)}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                    {enrollments.length > 0 && (
                      <div className="att-progress">
                        <div className="att-progress-bar" style={{ width: `${(attendance.length / enrollments.length) * 100}%` }} />
                      </div>
                    )}
                  </div>

                  <div className="att-list card" style={{ marginTop: 12 }}>
                    {enrollments.map((e, i) => {
                      const rec = getRecord(e.id)
                      const currentStatus = rec?.status ?? null
                      return (
                        <div key={e.id} className="att-row">
                          <div className="att-student">
                            <span className="att-num">{i + 1}</span>
                            <div>
                              <div style={{ fontWeight: 500 }}>{e.students?.name}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{e.students?.student_number}</div>
                            </div>
                          </div>
                          <div className="att-buttons">
                            {STATUSES.map(s => (
                              <button
                                key={s}
                                className={`att-status-btn${currentStatus === s ? ' selected ' + s : ''}`}
                                onClick={() => handleStatusChange(e.id, s)}
                                disabled={saving[e.id]}
                              >
                                {saving[e.id] ? <span className="spinner" style={{ width: 12, height: 12 }} /> : statusIcon(s)}
                                {s}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {view === 'summary' && (
            <div style={{ marginTop: 16 }}>
              {summary.length === 0 ? (
                <div className="card"><div className="empty-state"><div className="icon">📊</div><h3>No attendance data</h3><p>Start marking attendance to see summary</p></div></div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Present</th>
                        <th>Absent</th>
                        <th>Late</th>
                        <th>Excused</th>
                        <th>Total Days</th>
                        <th>Attendance Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.map(s => (
                        <tr key={s.id}>
                          <td>
                            <div style={{ fontWeight: 500 }}>{s.students?.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{s.students?.student_number}</div>
                          </td>
                          <td className="att-present">{s.counts.present}</td>
                          <td className="att-absent">{s.counts.absent}</td>
                          <td className="att-late">{s.counts.late}</td>
                          <td className="att-excused">{s.counts.excused}</td>
                          <td>{s.total}</td>
                          <td>
                            {s.rate != null ? (
                              <span className={`badge ${s.rate >= 75 ? 'badge-green' : s.rate >= 50 ? 'badge-yellow' : 'badge-red'}`}>
                                {s.rate}%
                              </span>
                            ) : <span style={{ color: 'var(--text-3)' }}>—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function statusIcon(s) {
  return { present: '✓ ', absent: '✗ ', late: '~ ', excused: '◎ ' }[s] ?? ''
}
