import React, { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog'
import { usePcoStore } from '@/store/usePcoStore'
import { fetchPcoPlans, fetchPlanDetails } from '@/lib/pcoApi'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Clock, Users, X, ChevronDown, CheckCircle2, Circle, Paperclip, Music, AlignLeft, MoreHorizontal, FileText, Download } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PlanningCenterDashboardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PlanningCenterDashboard({ open, onOpenChange }: PlanningCenterDashboardProps) {
  const { appId, appSecret, setCredentials, clearCredentials, plans, setPlans, currentPlanId, setCurrentPlan, currentPlanItems, currentPlanTeams, setCurrentPlanData, isLoading, setLoading, error, setError } = usePcoStore()
  
  const [tempId, setTempId] = useState(appId || '')
  const [tempSecret, setTempSecret] = useState(appSecret || '')
  
  const isConnected = !!(appId && appSecret)

  useEffect(() => {
    if (isConnected && open && plans.length === 0) {
      loadPlans()
    }
  }, [isConnected, open])
  
  useEffect(() => {
    if (isConnected && open && currentPlanId) {
      loadPlanDetails(currentPlanId)
    }
  }, [currentPlanId, isConnected, open])

  const loadPlans = async () => {
    try {
      setLoading(true)
      setError(null)
      // Mock loading delay to feel real
      await new Promise(r => setTimeout(r, 800))
      // MOCK DATA for now since we don't have valid keys
      const mockPlans = [
        { id: '1', title: 'Serviciu Duminică Dimineața', dates: '8 Septembrie 2026', serviceTypeName: 'Serviciu Principal' }
      ]
      setPlans(mockPlans)
      if (mockPlans.length > 0) {
        setCurrentPlan(mockPlans[0].id)
      }
    } catch (err: any) {
      setError(err.message || 'Eroare la conectare.')
    } finally {
      setLoading(false)
    }
  }

  const loadPlanDetails = async (planId: string) => {
    try {
      setLoading(true)
      const data = await fetchPlanDetails(planId)
      setCurrentPlanData(data.items, data.teams)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleConnect = () => {
    if (tempId && tempSecret) {
      setCredentials(tempId, tempSecret)
    }
  }

  const handleDisconnect = () => {
    clearCredentials()
    setTempId('')
    setTempSecret('')
  }

  // Groupping teams for sidebar
  const teamsGrouped = currentPlanTeams.reduce((acc, member) => {
    if (!acc[member.teamName]) acc[member.teamName] = []
    acc[member.teamName].push(member)
    return acc
  }, {} as Record<string, typeof currentPlanTeams>)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-full h-[95vh] p-0 bg-[#161616] text-[#e0e0e0] border-[#333] rounded-xl overflow-hidden flex flex-col shadow-2xl">
        
        {/* Header - PCO Style */}
        <div className="h-14 bg-[#111111] border-b border-[#2a2a2a] flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center font-bold text-white shadow-sm">
              MD
            </div>
            {isConnected ? (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[15px]">{plans.find(p => p.id === currentPlanId)?.dates || 'Se încarcă...'}</span>
                <ChevronDown className="w-4 h-4 text-[#888]" />
              </div>
            ) : (
              <span className="font-semibold text-[15px]">Integrare Planning Center</span>
            )}
          </div>
          
          <div className="flex items-center gap-3">
            {isConnected && (
              <Button onClick={handleDisconnect} variant="ghost" className="text-xs text-[#888] hover:text-white h-8">Deconectează-te</Button>
            )}
            <DialogClose >
              <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#2a2a2a] text-[#888] hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </DialogClose>
          </div>
        </div>

        {!isConnected ? (
          <div className="flex-1 flex items-center justify-center bg-[#1a1a1a]">
            <div className="max-w-md w-full bg-[#111111] p-8 rounded-2xl border border-[#2a2a2a] shadow-xl">
              <h2 className="text-2xl font-bold mb-2 text-white">Conectare API</h2>
              <p className="text-[#888] text-sm mb-6">
                Introduceți `Application ID` și `Secret` din contul dvs. Planning Center (Personal Access Tokens).
              </p>
              
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#888] uppercase tracking-wider">Application ID</label>
                  <Input 
                    value={tempId}
                    onChange={e => setTempId(e.target.value)}
                    className="mt-1 bg-[#1a1a1a] border-[#333] text-white focus:border-green-500 rounded-lg h-11"
                    placeholder="ex: 1a2b3c4d5e..."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#888] uppercase tracking-wider">Secret</label>
                  <Input 
                    type="password"
                    value={tempSecret}
                    onChange={e => setTempSecret(e.target.value)}
                    className="mt-1 bg-[#1a1a1a] border-[#333] text-white focus:border-green-500 rounded-lg h-11"
                    placeholder="ex: a1b2c3d4e5..."
                  />
                </div>
                
                {error && <div className="p-3 bg-red-950/50 border border-red-900 text-red-200 text-sm rounded-lg">{error}</div>}
                
                <Button 
                  onClick={handleConnect}
                  disabled={!tempId || !tempSecret}
                  className="w-full bg-green-600 hover:bg-green-500 text-white font-bold h-11 rounded-lg mt-2"
                >
                  Conectează
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Sidebar - Teams */}
            <div className="w-72 bg-[#191919] border-r border-[#2a2a2a] flex flex-col shrink-0 overflow-y-auto">
              <div className="p-3">
                <button className="flex items-center gap-3 w-full p-2 rounded-lg text-[#aaa] hover:bg-[#252525] hover:text-white transition-colors text-sm font-medium">
                  <Clock className="w-4 h-4" /> Times
                </button>
                <button className="flex items-center gap-3 w-full p-2 rounded-lg bg-[#2a2a2a] text-white transition-colors text-sm font-medium mt-1">
                  <Users className="w-4 h-4" /> Teams
                </button>
              </div>
              
              <div className="px-4 py-2">
                {Object.entries(teamsGrouped).map(([teamName, members]) => (
                  <div key={teamName} className="mb-6">
                    <div className="flex items-center justify-between text-[#888] text-xs font-bold tracking-wider uppercase mb-3">
                      <div className="flex items-center gap-1 cursor-pointer hover:text-white">
                        <ChevronDown className="w-3 h-3" /> {teamName}
                      </div>
                      <div className="flex items-center gap-1 text-[10px]">
                        <span className="flex items-center gap-0.5 text-green-500"><CheckCircle2 className="w-3 h-3" /> {members.filter(m => m.status === 'confirmed').length}</span>
                        <span className="flex items-center gap-0.5 text-red-400"><Circle className="w-3 h-3" /> {members.filter(m => m.status !== 'confirmed').length}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      {members.map(m => (
                        <div key={m.id} className="flex flex-col gap-1">
                          <span className="text-[10px] text-[#666] uppercase font-bold tracking-wider">{m.role}</span>
                          <div className="flex items-center gap-2">
                            <div className="relative">
                              <div className="w-6 h-6 rounded-full bg-[#333] flex items-center justify-center text-[10px] font-bold">
                                {m.name.charAt(0)}
                              </div>
                              {m.status === 'confirmed' ? (
                                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border border-[#191919]" />
                              ) : (
                                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-red-400 rounded-full border border-[#191919]" />
                              )}
                            </div>
                            <span className="text-sm font-medium text-[#ccc]">{m.name}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Main Area - Order */}
            <div className="flex-1 flex flex-col bg-[#111111] overflow-hidden relative">
              
              {/* Main Area Tabs */}
              <div className="h-12 border-b border-[#2a2a2a] flex items-center px-6 gap-8">
                <button className="h-full border-b-2 border-green-500 text-white font-medium text-sm flex items-center px-1">Order</button>
                <button className="h-full border-b-2 border-transparent text-[#888] hover:text-[#ccc] font-medium text-sm flex items-center px-1">Teams</button>
                <button className="h-full border-b-2 border-transparent text-[#888] hover:text-[#ccc] font-medium text-sm flex items-center px-1">Rehearse</button>
                <div className="flex-1 flex justify-end">
                  <Button size="sm" className="bg-[#2a2a2a] hover:bg-[#333] text-white border border-[#444] rounded h-7 px-3 text-xs flex items-center gap-2 shadow-none">
                    <Download className="w-3 h-3" /> Importă în Setlist Master
                  </Button>
                </div>
              </div>

              {isLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#111111]/50 backdrop-blur-sm">
                  <div className="animate-pulse flex flex-col items-center gap-2">
                    <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
                    <span className="text-xs text-[#888]">Se încarcă datele din PCO...</span>
                  </div>
                </div>
              )}

              {/* List Header */}
              <div className="flex items-center px-4 h-10 border-b border-[#222] text-[#888] text-[10px] font-bold tracking-widest uppercase">
                <div className="w-16 text-center">Length</div>
                <div className="flex-1 px-4">Title</div>
              </div>

              {/* Items List */}
              <div className="flex-1 overflow-y-auto pb-20">
                {currentPlanItems.map((item, idx) => {
                  if (item.itemType === 'header') {
                    return (
                      <div key={item.id} className="group flex items-center px-4 min-h-12 bg-[#2a2a2a] border-b border-[#222] hover:bg-[#333] transition-colors">
                        <div className="w-16 flex items-center justify-center text-[#888] text-xs">
                          <MoreHorizontal className="w-4 h-4 opacity-50" />
                        </div>
                        <div className="flex-1 px-4 text-[13px] font-bold text-[#e0e0e0] uppercase tracking-wider">
                          {item.title}
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div key={item.id} className="group flex items-center px-4 min-h-14 bg-[#111111] border-b border-[#222] hover:bg-[#1a1a1a] transition-colors cursor-default">
                      <div className="w-16 text-center font-mono text-xs text-[#888]">{item.length}</div>
                      <div className="flex-1 px-4 flex flex-col justify-center">
                        <div className="text-[14px] text-[#ccc] font-medium leading-tight">
                          {item.title}
                        </div>
                        {item.description && (
                          <div className="text-[11px] text-[#666] mt-0.5">
                            {item.description}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 px-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="text-[#888] hover:text-white" title="Atașamente"><Paperclip className="w-4 h-4" /></button>
                        <button className="text-[#888] hover:text-white" title="Cântec"><Music className="w-4 h-4" /></button>
                      </div>
                      <div className="w-12 flex justify-end">
                        <div className="flex items-center gap-1 text-[#666] text-xs">
                          <Paperclip className="w-3 h-3" /> 1
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
