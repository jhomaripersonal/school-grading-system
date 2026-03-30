import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import Modal from '../components/common/Modal'
import ConfirmDialog from '../components/common/ConfirmDialog'
import GradeTable from '../components/grades/GradeTable'
import './SubjectDetailPage.css'

const COMPONENT_TYPES = ['quiz', 'exam', 'project', 'assignment', 'activity']
const COMP_EMPTY = { name: '', type: 'quiz', weight: '', max_score: 100 }

export default function SubjectDetailPage() {
  const { id } = useParams()
  const [subject, setSubject] = useState(null)
  const [components, setComponents] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [allStudents, setAllStudents] = useState([])
  const [tab, setTab] = useState('grades')
  const [loading, setLoading] = useState(true)

  const [showCompModal, setShowCompModal] = useState(false)
  const [editingComp, setEditingComp] = useState(null)
  const [compForm, setCompForm] = useState(COMP_EMPTY)
  const [savingComp, setSavingComp] = useState(false)
  const [deleteComp, setDeleteComp] = useState(null)
  const [deletingComp, setDeletingComp] = useState(false)

  const [showEnrollModal, setShowEnrollModal] = useState(false)
  const [selectedStudents, setSelectedStudents] = useState([])
  const [enrolling, setEnrolling] = useState(false)
  const [deleteEnroll, setDeleteEnroll] = useState(null)
  const [deletingEnroll, setDeletingEnroll] = useState(false)

  const loadAll = async () => {
    const [subRes, compRes, enrollRes, studRes] = await Promise.all([
      supabase.from('subjects').select('*').eq('id', id).single(),
      supabase.from('grade_components').select('*').eq('subject_id', id).order('created_at'),
      supabase.from('enrollments').select('*, students(id, name, student_number)').eq('subject_id', id).order('created_at'),
      supabase.from('students').select('id, name, student_number').order('name'),
    ])
    if (subRes.error) toast.error(subRes.error.message)
    else setSubject(subRes.data)
    setComponents(compRes.data ?? [])
    setEnrollments(enrollRes.data ?? [])
    setAllStudents(studRes.data ?? [])
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [id])

  /* ── Components ── */
  const openAddComp = () => { setEditingComp(null); setCompForm(COMP_EMPTY); setShowCompModal(true) }
  const openEditComp = (c) => { setEditingComp(c); setCompForm({ name: c.name, type: c.type, weight: c.weight, max_score: c.max_score }); setShowCompModal(true) }

  const handleSaveComp = async (e) => {
    e.preventDefault()
    setSavingComp(true)
    const payload = { ...compForm, subject_id: id, weight: Number(compForm.weight), max_score: Number(compForm.max_score) }
    const { error } = editingComp
      ? await supabase.from('grade_components').update(payload).eq('id', editingComp.id)
      : await supabase.from('grade_components').insert(payload)
    if (error) toast.error(error.message)
    else { toast.success(editingComp ? 'Component updated' : 'Component added'); setShowCompModal(false); loadAll() }
    setSavingComp(false)
  }

  const handleDeleteComp = async () => {
    setDeletingComp(true)
    const { error } = await supabase.from('grade_components').delete().eq('id', deleteComp.id)
    if (error) toast.error(error.message)
    else { toast.success('Component deleted'); loadAll() }
    setDeleteComp(null)
    setDeletingComp(false)
  }

  /* ── Enrollments ── */
  const enrolledIds = new Set(enrollments.map(e => e.student_id))
  const unenrolled = allStudents.filter(s => !enrolledIds.has(s.id))

  const handleEnroll = async () => {
    if (!selectedStudents.length) return
    setEnrolling(true)
    const rows = selectedStudents.map(sid => ({ student_id: sid, subject_id: id }))
    const { error } = await supabase.from('enrollments').insert(rows)
    if (error) toast.error(error.message)
    else { toast.success(`${selectedStudents.length} student(s) enrolled`); setShowEnrollModal(false); setSelectedStudents([]); loadAll() }
    setEnrolling(false)
  }

  const handleUnenroll = async () => {
    setDeletingEnroll(true)
    const { error } = await supabase.from('enrollments').delete().eq('id', deleteEnroll.id)
    if (error) toast.error(error.message)
    else { toast.success('Student unenrolled'); loadAll() }
    setDeleteEnroll(null)
    setDeletingEnroll(false)
  }

  const toggleStudent = (id) => setSelectedStudents(sel => sel.includes(id) ? sel.filter(s => s !== id) : [...sel, id])

  if (loading) return <div className="loading-page"><div className="spinner" /></div>
  if (!subject) return <div className="page"><p>Subject not found.</p></div>

  const totalWeight = components.reduce((sum, c) => sum + Number(c.weight), 0)

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 4 }}>
            <Link to="/subjects" style={{ color: 'var(--primary)' }}>Subjects</Link> / {subject.name}
          </div>
          <h1 className="page-title">{subject.name}</h1>
          {subject.description && <p className="page-subtitle">{subject.description}</p>}
        </div>
      </div>

      <div className="tabs">
        {[['grades', '📊 Grades'], ['components', '🧩 Components'], ['students', '👥 Students']].map(([key, label]) => (
          <button key={key} className={`tab-btn${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {/* GRADES TAB */}
      {tab === 'grades' && (
        <GradeTable components={components} enrollments={enrollments} subjectId={id} />
      )}

      {/* COMPONENTS TAB */}
      {tab === 'components' && (
        <div>
          <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
            <div>
              <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                {components.length} component{components.length !== 1 ? 's' : ''}
                {totalWeight > 0 && ` · Total weight: ${totalWeight}%`}
              </span>
            </div>
            <button className="btn btn-primary btn-sm" onClick={openAddComp}>+ Add Component</button>
          </div>

          {components.length === 0 ? (
            <div className="card"><div className="empty-state"><div className="icon">🧩</div><h3>No components yet</h3><p>Add quizzes, exams, and projects to track grades</p></div></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Name</th><th>Type</th><th>Weight (%)</th><th>Max Score</th><th>Actions</th></tr></thead>
                <tbody>
                  {components.map(c => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 500 }}>{c.name}</td>
                      <td><span className={`badge ${typeBadge(c.type)}`}>{c.type}</span></td>
                      <td>{c.weight}%</td>
                      <td>{c.max_score}</td>
                      <td>
                        <div className="flex gap-2">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEditComp(c)}>✏️ Edit</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setDeleteComp(c)} style={{ color: 'var(--danger)' }}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STUDENTS TAB */}
      {tab === 'students' && (
        <div>
          <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{enrollments.length} enrolled student{enrollments.length !== 1 ? 's' : ''}</span>
            {unenrolled.length > 0 && (
              <button className="btn btn-primary btn-sm" onClick={() => { setSelectedStudents([]); setShowEnrollModal(true) }}>+ Enroll Students</button>
            )}
          </div>

          {enrollments.length === 0 ? (
            <div className="card"><div className="empty-state"><div className="icon">👥</div><h3>No students enrolled</h3><p>Enroll students to start recording grades</p></div></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead><tr><th>#</th><th>Name</th><th>Student No.</th><th>Actions</th></tr></thead>
                <tbody>
                  {enrollments.map((e, i) => (
                    <tr key={e.id}>
                      <td style={{ color: 'var(--text-3)', fontSize: 12 }}>{i + 1}</td>
                      <td style={{ fontWeight: 500 }}>{e.students?.name}</td>
                      <td><span className="badge badge-gray">{e.students?.student_number}</span></td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => setDeleteEnroll(e)} style={{ color: 'var(--danger)' }}>Unenroll</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Component Modal */}
      {showCompModal && (
        <Modal title={editingComp ? 'Edit Component' : 'Add Grade Component'} onClose={() => setShowCompModal(false)}>
          <form onSubmit={handleSaveComp}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Name *</label>
                <input className="form-input" value={compForm.name} onChange={e => setCompForm(f => ({ ...f, name: e.target.value }))} required placeholder="e.g. Quiz 1" />
              </div>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Type *</label>
                  <select className="form-select" value={compForm.type} onChange={e => setCompForm(f => ({ ...f, type: e.target.value }))}>
                    {COMPONENT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Max Score *</label>
                  <input className="form-input" type="number" min={1} value={compForm.max_score} onChange={e => setCompForm(f => ({ ...f, max_score: e.target.value }))} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Weight (%) *</label>
                <input className="form-input" type="number" min={0} max={100} step={0.01} value={compForm.weight} onChange={e => setCompForm(f => ({ ...f, weight: e.target.value }))} required placeholder="e.g. 20" />
                <span className="form-error" style={{ color: 'var(--text-3)' }}>How much this component contributes to the final grade</span>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowCompModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={savingComp}>
                {savingComp ? <span className="spinner" /> : null}
                {editingComp ? 'Save Changes' : 'Add Component'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Enroll Modal */}
      {showEnrollModal && (
        <Modal title="Enroll Students" onClose={() => setShowEnrollModal(false)}>
          <div className="modal-body">
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Select students to enroll in {subject.name}:</p>
            <div className="enroll-list">
              {unenrolled.map(s => (
                <label key={s.id} className="enroll-item">
                  <input type="checkbox" checked={selectedStudents.includes(s.id)} onChange={() => toggleStudent(s.id)} />
                  <span className="enroll-name">{s.name}</span>
                  <span className="badge badge-gray">{s.student_number}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowEnrollModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleEnroll} disabled={enrolling || !selectedStudents.length}>
              {enrolling ? <span className="spinner" /> : null}
              Enroll {selectedStudents.length > 0 ? `(${selectedStudents.length})` : ''}
            </button>
          </div>
        </Modal>
      )}

      {deleteComp && (
        <ConfirmDialog title="Delete Component" message={`Delete "${deleteComp.name}"? All grades for this component will be lost.`} onConfirm={handleDeleteComp} onCancel={() => setDeleteComp(null)} loading={deletingComp} />
      )}
      {deleteEnroll && (
        <ConfirmDialog title="Unenroll Student" message={`Remove "${deleteEnroll.students?.name}" from this subject? Their grades and attendance for this subject will also be deleted.`} onConfirm={handleUnenroll} onCancel={() => setDeleteEnroll(null)} loading={deletingEnroll} />
      )}
    </div>
  )
}

function typeBadge(type) {
  const map = { quiz: 'badge-blue', exam: 'badge-red', project: 'badge-purple', assignment: 'badge-green', activity: 'badge-yellow' }
  return map[type] ?? 'badge-gray'
}
