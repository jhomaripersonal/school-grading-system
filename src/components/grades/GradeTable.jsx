import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
import './GradeTable.css'

function scoreClass(score, max) {
  if (score == null) return ''
  const pct = (score / max) * 100
  if (pct >= 75) return 'score-high'
  if (pct >= 50) return 'score-mid'
  return 'score-low'
}

function calcAverage(grades, components) {
  if (!components.length) return null
  const totalWeight = components.reduce((s, c) => s + Number(c.weight), 0)
  if (!totalWeight) return null
  let weightedSum = 0
  let coveredWeight = 0
  for (const c of components) {
    const g = grades.find(g => g.component_id === c.id)
    if (g?.score != null) {
      const pct = (g.score / c.max_score) * 100
      weightedSum += pct * (Number(c.weight) / totalWeight)
      coveredWeight += Number(c.weight)
    }
  }
  if (!coveredWeight) return null
  return (weightedSum * totalWeight) / coveredWeight
}

export default function GradeTable({ components, enrollments, subjectId }) {
  const [grades, setGrades] = useState([])
  const [editing, setEditing] = useState(null) // { enrollmentId, componentId }
  const [inputVal, setInputVal] = useState('')
  const [saving, setSaving] = useState(false)

  const loadGrades = async () => {
    const enrollIds = enrollments.map(e => e.id)
    if (!enrollIds.length) return
    const { data } = await supabase.from('grades').select('*').in('enrollment_id', enrollIds)
    setGrades(data ?? [])
  }

  useEffect(() => { loadGrades() }, [enrollments, subjectId])

  const getGrade = (enrollmentId, componentId) =>
    grades.find(g => g.enrollment_id === enrollmentId && g.component_id === componentId)

  const startEdit = (enrollmentId, componentId, current) => {
    setEditing({ enrollmentId, componentId })
    setInputVal(current?.score ?? '')
  }

  const cancelEdit = () => { setEditing(null); setInputVal('') }

  const saveGrade = async (enrollmentId, componentId, maxScore) => {
    setSaving(true)
    const score = inputVal === '' ? null : Number(inputVal)
    if (score !== null && (score < 0 || score > maxScore)) {
      toast.error(`Score must be between 0 and ${maxScore}`)
      setSaving(false)
      return
    }
    const existing = getGrade(enrollmentId, componentId)
    let error
    if (existing) {
      if (score === null) {
        ({ error } = await supabase.from('grades').delete().eq('id', existing.id))
      } else {
        ({ error } = await supabase.from('grades').update({ score }).eq('id', existing.id))
      }
    } else if (score !== null) {
      ({ error } = await supabase.from('grades').insert({ enrollment_id: enrollmentId, component_id: componentId, score }))
    }
    if (error) toast.error(error.message)
    else loadGrades()
    setEditing(null)
    setInputVal('')
    setSaving(false)
  }

  if (enrollments.length === 0) return (
    <div className="card">
      <div className="empty-state">
        <div className="icon">📊</div>
        <h3>No students enrolled</h3>
        <p>Go to the Students tab to enroll students first</p>
      </div>
    </div>
  )

  if (components.length === 0) return (
    <div className="card">
      <div className="empty-state">
        <div className="icon">🧩</div>
        <h3>No grade components</h3>
        <p>Go to the Components tab to add quizzes, exams, or projects</p>
      </div>
    </div>
  )

  return (
    <div className="grade-table-wrap">
      <div className="table-wrapper">
        <table className="grade-table">
          <thead>
            <tr>
              <th className="sticky-col">Student</th>
              {components.map(c => (
                <th key={c.id} className="comp-header">
                  <div className="comp-name">{c.name}</div>
                  <div className="comp-meta">/{c.max_score} · {c.weight}%</div>
                </th>
              ))}
              <th>Final Grade</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map(e => {
              const studentGrades = grades.filter(g => g.enrollment_id === e.id)
              const avg = calcAverage(studentGrades, components)
              return (
                <tr key={e.id}>
                  <td className="sticky-col student-col">
                    <div style={{ fontWeight: 500 }}>{e.students?.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{e.students?.student_number}</div>
                  </td>
                  {components.map(c => {
                    const g = getGrade(e.id, c.id)
                    const isEditing = editing?.enrollmentId === e.id && editing?.componentId === c.id
                    return (
                      <td key={c.id} className="grade-cell">
                        {isEditing ? (
                          <div className="grade-edit">
                            <input
                              type="number"
                              className="grade-input"
                              value={inputVal}
                              onChange={ev => setInputVal(ev.target.value)}
                              min={0}
                              max={c.max_score}
                              autoFocus
                              onKeyDown={ev => {
                                if (ev.key === 'Enter') saveGrade(e.id, c.id, c.max_score)
                                if (ev.key === 'Escape') cancelEdit()
                              }}
                            />
                            <button className="btn btn-primary btn-sm" onClick={() => saveGrade(e.id, c.id, c.max_score)} disabled={saving}>✓</button>
                            <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>✕</button>
                          </div>
                        ) : (
                          <button
                            className={`grade-display ${scoreClass(g?.score, c.max_score)}`}
                            onClick={() => startEdit(e.id, c.id, g)}
                            title="Click to edit"
                          >
                            {g?.score ?? <span className="text-muted">—</span>}
                          </button>
                        )}
                      </td>
                    )
                  })}
                  <td>
                    {avg != null ? (
                      <span className={`avg-score ${scoreClass(avg, 100)}`}>{avg.toFixed(2)}%</span>
                    ) : <span style={{ color: 'var(--text-3)' }}>—</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="grade-hint">💡 Click any cell to enter or edit a score. Press Enter to save, Esc to cancel.</p>
    </div>
  )
}
