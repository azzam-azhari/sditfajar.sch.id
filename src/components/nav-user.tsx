"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  ChevronRightIcon,
  CircleUserRoundIcon,
  EllipsisVerticalIcon,
  GlobeIcon,
  KeyRoundIcon,
  LogOutIcon,
} from "lucide-react"
import { logoutAction } from "@/actions/auth.actions"
import { ChangePasswordDialog } from "@/components/change-password-dialog"
import { ROLE_LABELS, type UserRole } from "@/constants/auth"
import { cn } from "@/lib/utils"

export function NavUser({
  user,
}: {
  user: {
    name: string
    email: string
    avatar?: string | null
    role?: string
  }
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const pathname = usePathname()
  const [isPending, startTransition] = React.useTransition()
  const [passwordOpen, setPasswordOpen] = React.useState(false)

  const isProfileActive = pathname === "/dashboard/profil"
  const roleLabel =
    user.role && user.role in ROLE_LABELS
      ? ROLE_LABELS[user.role as UserRole]
      : null

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction()
    })
  }

  const handleNavigateProfile = () => {
    if (isMobile) setOpenMobile(false)
  }

  const initials = user.name
    ? user.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "SD"

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 shrink-0 rounded-full border border-border/70">
                <AvatarImage
                  src={user.avatar || undefined}
                  alt={user.name}
                  className="object-cover"
                />
                <AvatarFallback className="rounded-full bg-primary/10 text-primary font-medium text-xs">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground font-mono">
                  {user.email}
                </span>
              </div>
              <EllipsisVerticalIcon className="ml-auto size-4 shrink-0" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-64 min-w-60 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            {/* Header User Account Menu: klik langsung membuka halaman Profil Saya */}
            <DropdownMenuItem
              asChild
              className={cn(
                "cursor-pointer p-2 focus:bg-accent",
                isProfileActive && "bg-accent/70"
              )}
            >
              <Link
                href="/dashboard/profil"
                onClick={handleNavigateProfile}
                aria-label="Buka halaman Profil Saya"
              >
                <div className="flex w-full min-w-0 items-center gap-2.5 text-left text-sm">
                  <Avatar className="size-9 shrink-0 rounded-full border border-border/70">
                    <AvatarImage
                      src={user.avatar || undefined}
                      alt={user.name}
                      className="object-cover"
                    />
                    <AvatarFallback className="rounded-full bg-primary/10 text-primary font-medium text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left leading-tight min-w-0 gap-0.5">
                    <span className="truncate font-semibold text-foreground text-sm">
                      {user.name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground font-mono">
                      {user.email}
                    </span>
                    {roleLabel && (
                      <Badge
                        variant="secondary"
                        className="mt-0.5 w-fit px-1.5 py-0 text-[10px] font-medium"
                      >
                        {roleLabel}
                      </Badge>
                    )}
                  </div>
                  <ChevronRightIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />
                </div>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                asChild
                className={cn(
                  "cursor-pointer",
                  isProfileActive && "bg-accent/60 font-medium text-foreground"
                )}
              >
                <Link href="/dashboard/profil" onClick={handleNavigateProfile}>
                  <CircleUserRoundIcon className="size-4" />
                  Profil Saya
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => setPasswordOpen(true)}
                className="cursor-pointer"
              >
                <KeyRoundIcon className="size-4" />
                Ganti Password
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/" target="_blank" className="cursor-pointer">
                  <GlobeIcon className="size-4" />
                  Website Sekolah
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={handleLogout}
              disabled={isPending}
              className="cursor-pointer"
            >
              <LogOutIcon className="size-4" />
              {isPending ? "Keluar..." : "Keluar (Logout)"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
