import { Settings as SettingsIcon } from 'lucide-react'

export default function SettingsPage() {
  return (
    <div className="flex-1 w-full h-full bg-gray-50 flex flex-col p-8 lg:p-12">
      <div className="max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <SettingsIcon className="w-8 h-8 text-muted-foreground" />
          <h1 className="text-3xl font-semibold tracking-tight">Setări Aplicație</h1>
        </div>
        
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
          <div className="p-8 border-b">
            <h2 className="text-xl font-medium mb-1">Contul Meu</h2>
            <p className="text-muted-foreground mb-6">Gestionează profilul și preferințele de cont.</p>
            
            <div className="flex gap-4">
               <button className="border bg-background hover:bg-accent h-10 px-6 py-2 rounded-md font-medium transition-colors">
                 Log in
               </button>
            </div>
          </div>

          <div className="p-8">
            <h2 className="text-xl font-medium mb-1">Planning Center</h2>
            <p className="text-muted-foreground mb-6">Conectează-ți contul de PCO pentru a importa setlist-uri automat.</p>
            
            <button className="bg-[#46954A] text-white hover:bg-[#3b7e3e] h-10 px-6 py-2 rounded-md font-medium transition-colors">
              Connect with PCO
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
