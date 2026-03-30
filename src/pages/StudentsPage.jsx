import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import Modal from '../components/common/Modal'
import ConfirmDialog from '../components/common/ConfirmDialog'

const EMPTY = { name: '', student_number: '', grade_level: '' }

export default function StudentsPage() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('name')
    if (error) toast.error(error.message)
    else setStudents(data)
    setLoading(false)
  }

  useEffect(() => { fetchStudents() }, [])

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowModal(true) }
  const openEdit = (s) => { setEditing(s); setForm({ name: s.name, student_number: s.student_number, grade_level: s.grade_level ?? '' }); setShowModal(true) }
  const closeModal = () => { setShowModal(false); setEditing(null) }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.from('students').update(form).eq('id', editing.id)
        if (error) throw error
        toast.success('Student updated')
      } else {
        const { error } = await supabase.from('students').insert(form)
        if (error) throw error
        toast.success('Student added')
      }
      closeModal()
      fetchStudents()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    const { error } = await supabase.from('students').delete().eq('id', deleteTarget.id)
    if (error) toast.error(error.message)
    else { toast.success('Student deleted'); fetchStudents() }
    setDeleteTarget(null)
    setDeleting(false)
  }

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.student_number.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Students</h1>
          <p className="page-subtitle">{students.length} student{students.length !== 1 ? 's' : ''} registered</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Student</button>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="search-bar">
            <span>🔍</span>
            <input
              placeholder="Search by name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span style={{ color: 'var(--text-3)', fontSize: 12 }}>{filtered.length} result{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="icon">👥</div>
            <h3>{search ? 'No results found' : 'No students yet'}</h3>
            <p>{search ? 'Try a different search term' : 'Click "Add Student" to get started'}</p>
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: '0 0 12px 12px' }}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Student No.</th>
                  <th>Grade Level</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => (
                  <tr key={s.id}>
                    <td style={{ color: 'var(--text-3)', fontSize: 12 }}>{i + 1}</td>
                    <td style={{ fontWeight: 500 }}>{s.name}</td>
                    <td><span className="badge badge-gray">{s.student_number}</span></td>
                    <td>{s.grade_level || <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
                    <td>
                      <div className="flex gap-2">
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(s)}>✏️ Edit</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(s)} style={{ color: 'var(--danger)' }}>🗑️ Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editing ? 'Edit Student' : 'Add Student'} onClose={closeModal}>
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="e.g. Juan dela Cruz" />
              </div>
              <div className="form-group">
                <label className="form-label">Student Number *</label>
                <input className="form-input" value={form.student_number} onChange={e => setForm(f => ({ ...f, student_number: e.target.value }))} required placeholder="e.g. 2024-00001" />
              </div>
              <div className="form-group">
                <label className="form-label">Grade Level</label>
                <select className="form-select" value={form.grade_level} onChange={e => setForm(f => ({ ...f, grade_level: e.target.value }))}>
                  <option value="">Select grade level</option>
                  {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12', 'College'].map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : null}
                {editing ? 'Save Changes' : 'Add Student'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Student"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This will also remove all their grades and attendance records.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleting}
        />
      )}
    </div>
  )
}
