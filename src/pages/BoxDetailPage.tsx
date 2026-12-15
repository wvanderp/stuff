import { useParams, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { QRCodeSVG } from 'qrcode.react'
import ItemCard from '../components/ItemCard'
import EditableText from '../components/EditableText'
import BulkAiLabeling from '../components/BulkAiLabeling'

export default function BoxDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const box = useQuery(api.boxes.get, id ? { id: id as Id<'boxes'> } : 'skip')
  const items = useQuery(api.boxes.getItems, id ? { boxId: id as Id<'boxes'> } : 'skip')
  const updateBox = useMutation(api.boxes.update)

  if (box === undefined || items === undefined) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="text-center py-12 text-gray-500">Loading...</div>
      </div>
    )
  }

  if (box === null) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="text-center py-12 text-gray-500">Box not found</div>
      </div>
    )
  }

  const untitledIds = items.filter((item) => item.title === '').map((item) => item._id)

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
      </div>

      {/* Box Info */}
      <div className="bg-gray-900 rounded-lg p-6 mb-6">
        <h1 className="mb-2">
          <EditableText
            label="Name"
            value={box.name}
            required
            onSave={(name) => updateBox({ id: box._id, name })}
            displayClassName="text-3xl font-bold"
            className="text-3xl font-bold"
          />
        </h1>
        <div className="mb-4">
          <EditableText
            label="Description"
            value={box.description}
            multiline
            onSave={(description) => updateBox({ id: box._id, description })}
            displayClassName="text-gray-400"
            emptyText="No description"
          />
        </div>

        {box.photoUrl && (
          <div className="aspect-video bg-gray-800 rounded-lg overflow-hidden mb-4">
            <img
              src={box.photoUrl}
              alt={box.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        
        {/* QR Code */}
        <div className="bg-white p-4 rounded-lg inline-block">
          <QRCodeSVG value={box.identifier} size={200} />
        </div>
        <div className="mt-2 text-sm text-gray-500">
          <span>Box ID: </span>
          <span className="inline-block min-w-0 align-top text-gray-300">
            <EditableText
              label="Box ID"
              value={box.identifier}
              required
              onSave={(identifier) => updateBox({ id: box._id, identifier })}
              displayClassName="font-mono"
              className="text-sm font-mono"
            />
          </span>
        </div>
      </div>

      {/* Items in Box */}
      <div>
        <h2 className="text-xl font-semibold mb-4">
          Items in this box ({items.length})
        </h2>
        <BulkAiLabeling
          key={box._id}
          boxId={box._id}
          getItemIds={async () => untitledIds}
          hasItems={untitledIds.length > 0}
        />
        {items.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            This box is empty
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
