"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

export type NavLink = {
  title: string
  url: string
  icon: React.ReactNode
  disabled?: boolean
  badge?: string
}

export type NavGroup = {
  title: string
  icon: React.ReactNode
  items: NavLink[]
  /** Tetap tampil sebagai dropdown meskipun baru berisi 1 submenu. */
  alwaysCollapsible?: boolean
}

export type NavEntry = NavLink | NavGroup

export function NavMain({
  label,
  items,
}: {
  label: string
  items: NavEntry[]
}) {
  const pathname = usePathname()

  // Grup yang (setelah disaring permission) kosong dibuang; yang tersisa satu
  // menu ditampilkan sebagai tautan langsung kecuali ditandai alwaysCollapsible.
  const entries = items.flatMap<NavEntry>((entry) => {
    if (!("items" in entry)) return [entry]
    if (entry.items.length === 0) return []
    if (entry.items.length < 2 && !entry.alwaysCollapsible) return entry.items
    return [entry]
  })

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {entries.map((entry) => {
            if (!("items" in entry)) {
              if (entry.disabled) {
                return (
                  <SidebarMenuItem key={entry.url}>
                    <SidebarMenuButton tooltip={entry.title} asChild className="font-medium">
                      <span
                        aria-disabled="true"
                        data-disabled="true"
                        className="flex items-center justify-between gap-2 text-muted-foreground/60 opacity-60 cursor-not-allowed select-none hover:bg-transparent hover:text-muted-foreground/60"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {entry.icon}
                          <span className="truncate">{entry.title}</span>
                        </span>
                        {entry.badge && (
                          <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-muted text-muted-foreground">
                            {entry.badge}
                          </span>
                        )}
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              }
              return (
                <SidebarMenuItem key={entry.url}>
                  <SidebarMenuButton
                    tooltip={entry.title}
                    asChild
                    isActive={pathname === entry.url}
                    className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary font-medium"
                  >
                    <Link href={entry.url}>
                      {entry.icon}
                      <span>{entry.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            }

            const containsActive = entry.items.some(
              (item) =>
                !item.disabled &&
                (pathname === item.url || pathname.startsWith(`${item.url}/`))
            )

            return (
              // key memuat containsActive: grup di-mount ulang (dan terbuka) saat
              // navigasi masuk ke salah satu halamannya.
              <Collapsible
                key={`${entry.title}:${containsActive}`}
                asChild
                defaultOpen={containsActive}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip={entry.title} className="font-medium">
                      {entry.icon}
                      <span>{entry.title}</span>
                      <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 motion-reduce:transition-none" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {entry.items.map((item) => (
                        <SidebarMenuSubItem key={item.url}>
                          {item.disabled ? (
                            <SidebarMenuSubButton asChild>
                              <span
                                aria-disabled="true"
                                data-disabled="true"
                                className="h-8 flex items-center justify-between gap-2 text-muted-foreground/60 opacity-60 cursor-not-allowed select-none hover:bg-transparent hover:text-muted-foreground/60"
                              >
                                <span className="truncate">{item.title}</span>
                                {item.badge && (
                                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-muted text-muted-foreground">
                                    {item.badge}
                                  </span>
                                )}
                              </span>
                            </SidebarMenuSubButton>
                          ) : (
                            <SidebarMenuSubButton
                              asChild
                              isActive={pathname === item.url}
                              className="h-8 data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-medium"
                            >
                              <Link href={item.url}>
                                <span>{item.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          )}
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
