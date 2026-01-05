'use client'

import { useEffect, useMemo, useState } from 'react'

export default function OntologyPage() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [modalMode, setModalMode] = useState(null)
  const [activeNode, setActiveNode] = useState(null)

  // Form state for creating a new concept
  const [form, setForm] = useState({
    name: '',
    description: '',
    synonyms: '', // comma‑separated
  })

  // Edit state
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    synonyms: '',
  })

  const slugify = value =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')

  // Fetch the user's concepts with detailed logging
  const fetchItems = async () => {
    console.log('🛫 fetching /api/ontology')
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/ontology')
      console.log(
        '🛰 response status:',
        res.status,
        res.headers.get('content-type')
      )
      const text = await res.text()
      console.log('📨 raw response:', text)
      if (!res.ok) throw new Error(`Fetch failed (${res.status})`)
      const data = JSON.parse(text)
      console.log('📦 parsed JSON:', data)
      setItems(data)
    } catch (e) {
      console.error('Fetch error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [])

  const openCreateModal = () => {
    setForm({ name: '', description: '', synonyms: '' })
    setModalMode('create')
    setActiveNode(null)
  }

  const openEditModal = node => {
    setEditForm({
      name: node.name,
      description: node.description || '',
      synonyms: (node.synonyms || []).join(', '),
    })
    setModalMode('edit')
    setActiveNode(node)
  }

  const closeModal = () => {
    setModalMode(null)
    setActiveNode(null)
  }

  // Create a new concept
  const handleCreate = async e => {
    e.preventDefault()
    console.log('🛫 creating concept', form)
    setError('')
    try {
      const fallbackSlug = slugify(form.name)
      const payload = {
        name: form.name,
        slug: fallbackSlug,
        description: form.description,
        synonyms: form.synonyms
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
      }
      const res = await fetch('/api/ontology', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      console.log('🛰 create status:', res.status)
      const text = await res.text()
      console.log('📨 create raw:', text)
      if (!res.ok) throw new Error(`Create failed (${res.status})`)
      const created = JSON.parse(text)
      console.log('📦 created object:', created)
      setItems(prev => [...prev, created])
      setForm({ name: '', description: '', synonyms: '' })
      closeModal()
    } catch (e) {
      console.error('Create error:', e)
      setError(e.message)
    }
  }

  // Submit edit
  const handleUpdate = async e => {
    e.preventDefault()
    if (!activeNode) return
    console.log('🛫 updating concept', activeNode.id, editForm)
    setError('')
    try {
      const fallbackSlug = slugify(editForm.name)
      const payload = {
        name: editForm.name,
        slug: fallbackSlug,
        description: editForm.description,
        synonyms: editForm.synonyms
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
      }
      const res = await fetch(`/api/ontology/${activeNode.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      console.log('🛰 update status:', res.status)
      const text = await res.text()
      console.log('📨 update raw:', text)
      if (!res.ok) throw new Error(`Update failed (${res.status})`)
      const updated = JSON.parse(text)
      console.log('📦 updated object:', updated)
      setItems(prev => prev.map(it => (it.id === updated.id ? updated : it)))
      closeModal()
    } catch (e) {
      console.error('Update error:', e)
      setError(e.message)
    }
  }

  // Delete a concept
  const handleDelete = async id => {
    if (!confirm('Delete this concept?')) return
    console.log('🛫 deleting concept', id)
    setError('')
    try {
      const res = await fetch(`/api/ontology/${id}`, {
        method: 'DELETE',
      })
      console.log('🛰 delete status:', res.status)
      const text = await res.text()
      console.log('📨 delete raw:', text)
      if (!res.ok) throw new Error(`Delete failed (${res.status})`)
      setItems(prev => prev.filter(it => it.id !== id))
      closeModal()
    } catch (e) {
      console.error('Delete error:', e)
      setError(e.message)
    }
  }

  const handleAddParent = async (parentId, childId) => {
    if (parentId === childId) return
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/ontology/relations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, childId }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || 'Failed to add parent.')
      }
      await fetchItems()
    } catch (e) {
      console.error('Add parent error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveParent = async (parentId, childId) => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/ontology/relations', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, childId }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || 'Failed to remove parent.')
      }
      await fetchItems()
    } catch (e) {
      console.error('Remove parent error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const searchTerm = search.trim().toLowerCase()

  const treeData = useMemo(() => {
    const childrenByParent = new Map()
    const idToItem = new Map(items.map(item => [item.id, item]))

    items.forEach(item => {
      item.parentRelations?.forEach(relation => {
        if (!relation.child) return
        if (!childrenByParent.has(relation.parentId)) {
          childrenByParent.set(relation.parentId, [])
        }
        childrenByParent.get(relation.parentId).push(relation.child)
      })
    })

    if (!searchTerm) {
      const roots = items.filter(item => !item.childRelations?.length)
      return { roots, childrenByParent, visibleCount: items.length }
    }

    const matchedIds = new Set()
    items.forEach(item => {
      const nameMatch = item.name.toLowerCase().includes(searchTerm)
      const descriptionMatch = (item.description || '')
        .toLowerCase()
        .includes(searchTerm)
      if (nameMatch || descriptionMatch) {
        matchedIds.add(item.id)
      }
    })

    const visibleIds = new Set(matchedIds)
    const includeAncestors = item => {
      const parents = item.childRelations?.map(rel => rel.parentId) || []
      parents.forEach(parentId => {
        if (!visibleIds.has(parentId)) {
          visibleIds.add(parentId)
          const parent = idToItem.get(parentId)
          if (parent) includeAncestors(parent)
        }
      })
    }

    matchedIds.forEach(id => {
      const item = idToItem.get(id)
      if (item) includeAncestors(item)
    })

    const filteredChildrenByParent = new Map()
    childrenByParent.forEach((children, parentId) => {
      if (!visibleIds.has(parentId)) return
      const visibleChildren = children.filter(child => visibleIds.has(child.id))
      if (visibleChildren.length) {
        filteredChildrenByParent.set(parentId, visibleChildren)
      }
    })

    const roots = items.filter(
      item => visibleIds.has(item.id) && !item.childRelations?.length
    )

    return {
      roots,
      childrenByParent: filteredChildrenByParent,
      visibleCount: visibleIds.size,
    }
  }, [items, searchTerm])

  const inputStyle = {
    width: '100%',
    padding: '0.65rem 0.75rem',
    borderRadius: '0.6rem',
    border: '1px solid #2b2b2b',
    background: '#0f172a',
    color: '#e2e8f0',
    outline: 'none',
  }

  const labelStyle = {
    fontSize: '0.85rem',
    color: '#94a3b8',
  }

  const cardStyle = {
    background: 'rgba(15, 23, 42, 0.7)',
    border: '1px solid #1e293b',
    borderRadius: '1rem',
    padding: '1.25rem',
    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.35)',
    backdropFilter: 'blur(6px)',
  }

  const buttonStyle = {
    background: '#2563eb',
    color: '#fff',
    border: 'none',
    borderRadius: '0.45rem',
    padding: '0.35rem 0.7rem',
    cursor: 'pointer',
    fontSize: '0.85rem',
  }

  const secondaryButtonStyle = {
    background: '#0f172a',
    color: '#e2e8f0',
    border: '1px solid #334155',
    borderRadius: '0.6rem',
    padding: '0.35rem 0.6rem',
    cursor: 'pointer',
  }

  const modalOverlayStyle = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  }

  const modalStyle = {
    width: 'min(600px, 90vw)',
    background: '#0f172a',
    borderRadius: '1rem',
    padding: '1.5rem',
    border: '1px solid #1e293b',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.45)',
  }

  const treeLineStyle = {
    borderLeft: '1px solid #334155',
    marginLeft: '0.5rem',
    paddingLeft: '0.75rem',
  }

  const renderTreeNode = (node, parentId = null, depth = 0) => {
    const children = treeData.childrenByParent.get(node.id) || []

    return (
      <li key={node.id} style={{ marginLeft: depth ? '1.25rem' : 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem 0',
          }}
          draggable
          onDragStart={event => {
            event.dataTransfer.setData('text/plain', node.id)
            event.dataTransfer.effectAllowed = 'move'
          }}
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault()
            const childId = event.dataTransfer.getData('text/plain')
            if (childId) {
              handleAddParent(node.id, childId)
            }
          }}
        >
          <button
            type="button"
            onClick={() => openEditModal(node)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#e2e8f0',
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {node.name}
          </button>
          {node.childRelations?.length > 0 && (
            <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
              ({node.childRelations.length} parent
              {node.childRelations.length > 1 ? 's' : ''})
            </span>
          )}
          {parentId && (
            <button
              type="button"
              style={secondaryButtonStyle}
              onClick={() => handleRemoveParent(parentId, node.id)}
            >
              ✕
            </button>
          )}
        </div>
        {children.length > 0 && (
          <ul style={{ listStyle: 'none', paddingLeft: 0, ...treeLineStyle }}>
            {children.map(child => renderTreeNode(child, node.id, depth + 1))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div
      style={{
        padding: '2rem 1.5rem',
        maxWidth: 960,
        margin: '0 auto',
        color: '#e2e8f0',
      }}
    >
      <h1 style={{ fontSize: '2rem', marginBottom: '1.5rem' }}>My Ontology</h1>

      {error && (
        <div
          style={{
            color: '#fecaca',
            background: '#7f1d1d',
            padding: '0.75rem 1rem',
            borderRadius: '0.75rem',
            marginBottom: '1rem',
          }}
        >
          Error: {error}
        </div>
      )}

      {loading && <div style={{ color: '#94a3b8' }}>Loading…</div>}

      <div
        style={{
          display: 'flex',
          gap: '1rem',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <input
          type="text"
          placeholder="Search concepts…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={inputStyle}
        />
      </div>

      <section>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.75rem',
          }}
        >
          <h2 style={{ margin: 0 }}>Concepts ({treeData.visibleCount})</h2>
          <button type="button" style={buttonStyle} onClick={openCreateModal}>
            New Concept
          </button>
        </div>
        <div style={cardStyle}>
          <ul style={{ listStyle: 'none', paddingLeft: 0, margin: 0 }}>
            {treeData.roots.map(root => renderTreeNode(root))}
          </ul>
        </div>
      </section>

      {modalMode && (
        <div style={modalOverlayStyle} onClick={closeModal}>
          <div style={modalStyle} onClick={event => event.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ margin: 0 }}>
                {modalMode === 'create' ? 'Create New Concept' : 'Edit Concept'}
              </h2>
              <button type="button" onClick={closeModal} style={secondaryButtonStyle}>
                Close
              </button>
            </div>

            {modalMode === 'create' ? (
              <form onSubmit={handleCreate} style={{ display: 'grid', gap: '0.9rem' }}>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Name</span>
                  <input
                    placeholder="e.g. Quantum Entanglement"
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    style={inputStyle}
                    required
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Description</span>
                  <textarea
                    placeholder="Short summary of the concept"
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    style={{ ...inputStyle, minHeight: '100px' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Synonyms</span>
                  <input
                    placeholder="comma‑separated"
                    value={form.synonyms}
                    onChange={e => setForm({ ...form, synonyms: e.target.value })}
                    style={inputStyle}
                  />
                </label>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button type="submit" disabled={loading} style={buttonStyle}>
                    {loading ? 'Creating…' : 'Create'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleUpdate} style={{ display: 'grid', gap: '0.9rem' }}>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Name</span>
                  <input
                    value={editForm.name}
                    onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                    style={inputStyle}
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Description</span>
                  <textarea
                    value={editForm.description}
                    onChange={e =>
                      setEditForm({
                        ...editForm,
                        description: e.target.value,
                      })
                    }
                    style={{ ...inputStyle, minHeight: '100px' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.35rem' }}>
                  <span style={labelStyle}>Synonyms</span>
                  <input
                    value={editForm.synonyms}
                    onChange={e =>
                      setEditForm({
                        ...editForm,
                        synonyms: e.target.value,
                      })
                    }
                    style={inputStyle}
                  />
                </label>
                <div
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button type="submit" style={buttonStyle}>
                      Save
                    </button>
                    <button type="button" onClick={closeModal} style={secondaryButtonStyle}>
                      Cancel
                    </button>
                  </div>
                  {activeNode && (
                    <button
                      type="button"
                      onClick={() => handleDelete(activeNode.id)}
                      style={{
                        ...secondaryButtonStyle,
                        borderColor: '#7f1d1d',
                        color: '#fecaca',
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
