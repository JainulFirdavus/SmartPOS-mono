'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, Toggle, useUI } from '@/components/ui'
import { ImageField } from '@/components/image-field'
import { api } from '@/services/api'
import { useAdmin } from '../../session'
import { catalogEndpoints } from '@/services/endpoints'
import type { Category } from '../menu-editor.types'
import { CategoryColor } from './category-color'

export function CategoryModal({ cat, onClose, onSaved }: { cat: Partial<Category>; onClose: () => void; onSaved: () => void }) {
  const { token } = useAdmin()
  const { toast, confirm } = useUI()
  const [f, setF] = useState({ name: cat.name ?? '', description: cat.description ?? '', emoji: cat.emoji ?? '🍽️', color: cat.color ?? '#f97316', imageUrl: cat.imageUrl ?? null, isVisible: cat.isVisible ?? true })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await api(cat.id ? catalogEndpoints.category(cat.id!) : catalogEndpoints.categories, { method: cat.id ? 'PUT' : 'POST', body: f, token })
      toast(cat.id ? 'Category saved' : 'Category added')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={cat.id ? 'Edit category' : 'New category'} footer={<>
      {cat.id && <Button variant="ghost" className="mr-auto !text-danger" onClick={async () => { if (await confirm({ title: `Delete ${cat.name}?`, message: 'Dishes in it move to “Other”.', danger: true, confirmLabel: 'Delete' })) { await api(catalogEndpoints.category(cat.id!), { method: 'DELETE', token }); onSaved() } }}>Delete</Button>}
      <Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save} disabled={!f.name.trim()}>Save</Button>
    </>}>
      <div className="grid gap-4">
        <div className="grid grid-cols-[80px_1fr] gap-3">
          <Field label="Icon"><Input value={f.emoji} maxLength={4} className="text-center text-xl" onChange={(e) => setF({ ...f, emoji: e.target.value })} /></Field>
          <Field label="Name"><Input value={f.name} autoFocus onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        </div>
        <Field label="Colour" hint="Tints this category's dishes on the POS Name grid"><CategoryColor value={f.color} onChange={(color) => setF({ ...f, color })} /></Field>
        <Field label="Description" hint="Shown under the category on the QR menu"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <ImageField token={token} value={f.imageUrl} onChange={(url) => setF({ ...f, imageUrl: url })} label="Category photo (optional)" aspect="aspect-[3/1]" />
        <Toggle checked={f.isVisible} onChange={(v) => setF({ ...f, isVisible: v })} label="Show this category" description="Hidden categories stay in the menu editor only" />
      </div>
    </Modal>
  )
}
