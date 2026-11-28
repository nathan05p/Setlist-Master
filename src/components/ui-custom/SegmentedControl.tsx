'use client'

import React from 'react'
import { cn } from "@/lib/utils"

export interface SegmentedControlProps {
  options: { label: string; value: string; icon?: React.ReactNode; activeClass?: string }[]
  value: string
  onChange: (value: string) => void
  className?: string
}

export function SegmentedControl({ options, value, onChange, className }: SegmentedControlProps) {
  return (
    <div
      className={cn(
        "inline-flex bg-[#ECECE4] p-1 rounded-2xl items-center border border-[#D8DAD3] shadow-inner",
        className
      )}
    >
      {options.map((opt) => {
        const isActive = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-200 ease-out active:scale-95",
              isActive
                ? opt.activeClass || "bg-[#FAF9F6] text-[#2F312E] shadow-sm ring-1 ring-[#2F312E]/8"
                : "text-[#747A74] hover:text-[#2F312E] hover:bg-[#FAF9F6]/60"
            )}
          >
            {opt.icon}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
