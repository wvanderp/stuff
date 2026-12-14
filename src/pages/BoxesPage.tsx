import { useQuery } from 'convex/react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../convex/_generated/api'
import BoxCard from '../components/BoxCard'

export default function BoxesPage() {
  const navigate = useNavigate()
  const boxes = useQuery(api.boxes.list, {})

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-blue-400 hover:text-blue-300"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
        <Link
          to="/boxes/new"
          className="rounded-lg bg-gray-800 px-4 py-2 font-medium text-white hover:bg-gray-700"
        >
          New box
        </Link>
      </div>

      <h1 className="mb-6 text-3xl font-bold">Boxes</h1>

      {boxes === undefined ? (
        <div className="py-12 text-center text-gray-500">Loading...</div>
      ) : boxes.length === 0 ? (
        <div className="py-12 text-center text-gray-500">No boxes yet.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boxes.map((box) => (
            <BoxCard key={box._id} box={box} />
          ))}
        </div>
      )}
    </div>
  )
}
