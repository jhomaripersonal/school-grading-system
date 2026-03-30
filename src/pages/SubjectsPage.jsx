import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'
import Modal from '../components/common/Modal'
import ConfirmDialog from '../components/common/ConfirmDialog'
import './SubjectsPage.css'

const EMPTY = { name: '', description: '' }

export default function SubjectsPage() {
  const { user } = useAuth()
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchSubjects = async () => {
    const { data, error } = await supabase
      .from('subjects')
      .select('*, enrollments(count), grade_components(count)')
      .eq('teacher_id', user.id)
      .order('name')
    if (error) toast.error(error.message)
    else setSubjects(data)
    setLoading(false)
  }

  useEffect(() => { fetchSubjects() }, [user])

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowModal(true) }
  const openEdit = (s) => { setEditing(s); setForm({ name: s.name, description: s.description ?? '' }); setShowModal(true) }
  const closeModal = () => { setShowModal(false); setEditing(null) }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.from('subjects').update(form).eq('id', editing.id)
        if (error) throw error
        toast.success('Subject updated')
      } else {
        const { error } = await supabase.from('subjects').insert({ ...form, teacher_id: user.id })
        if (error) throw error
        toast.success('Subject created')
      }
      closeModal()
      fetchSubjects()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    const { error } = await supabase.from('subjects').delete().eq('id', deleteTarget.id)
    if (error) toast.error(error.message)
    else { toast.success('Subject deleted'); fetchSubjects() }
    setDeleteTarget(null)
    setDeleting(false)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Subjects</h1>
          <p className="page-subtitle">{subjects.length} subject{subjects.length !== 1 ? 's' : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Subject</button>
      </div>

      {loading ? (
        <div className="loading-page" style={{ height: 300 }}><div className="spinner" /></div>
      ) : subjects.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="icon">📚</div>
            <h3>No subjects yet</h3>
            <p>Create your first subject to start managing grades</p>
          </div>
        </div>
      ) : (
        <div className="subjects-grid">
          {subjects.map((s) => (
            <Link to={`/subjects/${s.id}`} key={s.id} className="subject-card card">
              <div className="subject-card-header">
                <div className="subject-icon">📚</div>
                <div className="flex gap-2" onClick={(e) => e.preventDefault()}>
                  <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(s)}>✏️</button>
                  <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDeleteTarget(s)} style={{ color: 'var(--danger)' }}>🗑️</button>
                </div>
              </div>
              <div className="subject-name">{s.name}</div>
              {s.description && <div className="subject-desc">{s.description}</div>}
              <div className="subject-meta">
                <span className="badge badge-blue">{s.enrollments?.[0]?.count ?? 0} students</span>
                <span className="badge badge-purple">{s.grade_components?.[0]?.count ?? 0} components</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <Modal title={editing ? 'Edit Subject' : 'Add Subject'} onClose={closeModal}>
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Subject Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="e.g. Mathematics 9" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description..." />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : null}
                {editing ? 'Save Changes' : 'Create Subject'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Subject"
          message={`Delete "${deleteTarget.name}"? All grade components, enrollments, and grades for this subject will also be deleted.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleting}
        />
      )}
    </div>
  )
}
