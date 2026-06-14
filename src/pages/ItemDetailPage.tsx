import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import PhotoCarousel from '../components/PhotoCarousel'
import NotesList from '../components/NotesList'
import EditableStringList from '../components/EditableStringList'
import EditableText from '../components/EditableText'

type BoxOption = {
  _id: Id<'boxes'>
  name: string
  identifier: string
}

function EditableBoxLocation({
  boxId,
  boxes,
  onSave,
}: {
  boxId: Id<'boxes'>
  boxes: BoxOption[]
  onSave: (boxId: Id<'boxes'>) => Promise<unknown>
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftBoxId, setDraftBoxId] = useState<Id<'boxes'>>(boxId)
  const selectRef = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    if (isEditing) {
      selectRef.current?.focus()
    }
  }, [isEditing])

  const selectedBox = boxes.find((box) => box._id === boxId)

  const finishEditing = async () => {
    if (draftBoxId !== boxId) {
      await onSave(draftBoxId)
    }
    setIsEditing(false)
  }

  const startEditing = () => {
    setDraftBoxId(boxId)
    setIsEditing(true)
  }

  if (isEditing) {
    return (
      <select
        ref={selectRef}
        aria-label="Location"
        value={draftBoxId}
        onChange={(event) => setDraftBoxId(event.target.value as Id<'boxes'>)}
        onBlur={finishEditing}
        className="w-full rounded-lg border border-blue-700 bg-gray-900 px-3 py-2 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        {boxes.map((box) => (
          <option key={box._id} value={box._id}>
            {box.name}
          </option>
        ))}
      </select>
    )
  }

  return selectedBox ? (
    <button
      type="button"
      aria-label="Edit Location"
      onClick={startEditing}
      className="inline-flex items-center gap-2 rounded-lg bg-gray-800 px-4 py-2 text-left transition-colors hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
    >
      <span className="text-2xl" aria-hidden="true">📦</span>
      <span className="font-medium">{selectedBox.name}</span>
    </button>
  ) : null
}

export default function ItemDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const item = useQuery(api.items.get, id ? { id: id as Id<'items'> } : 'skip')
  const box = useQuery(api.boxes.get, item?.boxId ? { id: item.boxId } : 'skip')
  const boxes = useQuery(api.boxes.list)
  const notes = useQuery(api.notes.listByItem, id ? { itemId: id as Id<'items'> } : 'skip')
  
  const archiveItem = useMutation(api.items.archive)
  const updateItem = useMutation(api.items.update)

  if (item === undefined || notes === undefined || boxes === undefined || (item !== null && box === undefined)) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="text-center py-12 text-gray-500">Loading...</div>
      </div>
    )
  }

  if (item === null) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="text-center py-12 text-gray-500">Item not found</div>
      </div>
    )
  }

  const handleArchive = async () => {
    if (confirm('Archive this item?')) {
      await archiveItem({ id: id as Id<'items'> })
      navigate('/')
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate('/')}
          className="text-blue-400 hover:text-blue-300 flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
        <button
          onClick={handleArchive}
          className="text-red-400 hover:text-red-300"
        >
          Archive
        </button>
      </div>

      {/* Photo Carousel */}
      {item.photoStorageIds.length > 0 && (
        <div className="mb-6">
          <PhotoCarousel 
            photoStorageIds={item.photoStorageIds} 
            photoUrls={item.photoUrls}
            heroPhotoStorageId={item.heroPhotoStorageId}
            itemId={id as Id<'items'>}
          />
        </div>
      )}

      {/* Title & Description */}
      <div className="mb-6">
        <h1 className="mb-2">
          <EditableText
            label="Name"
            value={item.title}
            required
            onSave={(title) => updateItem({ id: item._id, title })}
            displayClassName="text-3xl font-bold"
            className="text-3xl font-bold"
          />
        </h1>
        <EditableText
          label="Description"
          value={item.description}
          multiline
          onSave={(description) => updateItem({ id: item._id, description })}
          displayClassName="text-gray-400"
          emptyText="No description"
        />
        <button
          type="button"
          onClick={() => navigate(`/items/${item._id}/ai`)}
          className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          AI suggestions
        </button>
      </div>

      {/* Box */}
      {box && (
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Location</h2>
          <EditableBoxLocation
            boxId={item.boxId}
            boxes={boxes}
            onSave={(boxId) => updateItem({ id: item._id, boxId })}
          />
        </div>
      )}

      {/* Keywords */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 mb-2">Keywords</h2>
        <EditableStringList
          label="Keywords"
          values={item.keywords}
          onSave={(keywords) => updateItem({ id: item._id, keywords })}
          emptyText="No keywords"
          itemClassName="bg-gray-800 px-3 py-1 rounded-full text-sm"
        />
      </div>

      {/* Identifiers */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 mb-2">Identifiers</h2>
        <EditableStringList
          label="Identifiers"
          values={item.identifiers}
          onSave={(identifiers) => updateItem({ id: item._id, identifiers })}
          emptyText="No identifiers"
          itemClassName="bg-gray-900 px-3 py-2 rounded text-sm font-mono"
        />
      </div>

      {/* Notes */}
      <div className="mb-6">
        <NotesList itemId={id as Id<'items'>} notes={notes || []} />
      </div>
    </div>
  )
}
