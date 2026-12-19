"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { setActiveAcademicYearAction } from "@/actions/academic.actions"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type AcademicYearOption = { id: string; name: string; is_active: boolean }

export function AcademicYearSelect({ years, semesterLabel }: { years: AcademicYearOption[]; semesterLabel?: string | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const active = years.find((y) => y.is_active)
  const activeId = active?.id

  if (years.length === 0) return null

  function handleChange(id: string) {
    if (id === activeId) return
    startTransition(async () => {
      const res = await setActiveAcademicYearAction(id)
      if (res.success) {
        toast.success(res.message)
        router.refresh()
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Select value={activeId} onValueChange={handleChange} disabled={pending}>
      <SelectTrigger className="w-auto text-xs" aria-label="Tahun ajaran aktif">
        <SelectValue placeholder="Tahun ajaran">
          {active && (
            <span className="whitespace-nowrap">
              T.A {active.name}
              {semesterLabel && <span className="ml-1 font-semibold uppercase text-primary">{semesterLabel}</span>}
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        align="end"
        className="w-auto min-w-[max(14rem,var(--radix-select-trigger-width))] max-w-[calc(100vw-2rem)]"
      >
        {years.map((y) => (
          <SelectItem key={y.id} value={y.id} className="text-xs whitespace-nowrap">
            T.A {y.name}
            {y.id === activeId && semesterLabel && (
              <span className="ml-1 font-semibold uppercase text-primary">{semesterLabel}</span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
