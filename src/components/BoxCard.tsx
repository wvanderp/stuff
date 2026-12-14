import { Link } from 'react-router-dom'
import type { Id } from '../../convex/_generated/dataModel'
import CopyButton from './CopyButton'

interface BoxCardProps {
  box: {
    _id: Id<'boxes'>
    name: string
    description: string
    identifier: string
  }
}

export default function BoxCard({ box }: BoxCardProps) {
  const name = box.name.trim() || 'Unnamed box'

  return (
    <div className="rounded-lg bg-gray-900 p-4">
      <Link to={`/boxes/${box._id}`} className="font-semibold text-gray-100 hover:text-blue-300">
        📦 {name}
      </Link>
      {box.description && (
        <p className="mt-1 line-clamp-2 text-sm text-gray-400">{box.description}</p>
      )}
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded bg-gray-800 px-2 py-1 font-mono text-sm text-gray-200">
          {box.identifier}
        </code>
        <CopyButton text={box.identifier} label={`Copy identifier of ${name}`} />
      </div>
    </div>
  )
}
