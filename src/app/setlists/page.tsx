import { FolderOpen } from 'lucide-react'

export default function SetlistsPage() {
  return (
    <div className="flex-1 w-full h-full bg-gray-50 flex items-center justify-center p-8">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-sm border p-12 text-center">
        <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <FolderOpen className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight mb-3">Programe & Setlists</h1>
        <p className="text-muted-foreground text-lg mb-8 max-w-md mx-auto">
          Creează și organizează setlist-uri pentru următoarele evenimente sau servicii.
        </p>
        <button className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-6 py-2 rounded-md font-medium transition-colors">
          Creează Setlist Nou
        </button>
      </div>
    </div>
  )
}
