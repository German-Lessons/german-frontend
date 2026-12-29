"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  NotebookPen,
  ClipboardList,
  Files,
  CalendarDays,
  Menu,
  PanelLeft,
  Bell,
  ChevronDown,
  UserRound,
  LogOut,
  FolderCheck,
  ChevronRight,
  GraduationCap,
  Presentation,
} from "lucide-react";
import { Inbox } from "./notifications";
import { roleNames } from "@/lib/academy";
import {
  Users,
  ShieldCheck,
  ChartColumn,
  ScanEye,
  ClipboardCheck,
  ScrollText,
  University,
  LockKeyhole,
} from "lucide-react";
import { Role } from "@/lib/data";
import { auth, canAccess } from "@/lib/services";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Loading, Empty } from "./shared";
import { useHub } from "./provider";
import { Brand } from "./brand";
import { Chat } from "./chat";
import { FloatingMascot } from "./deutschhub-mascot";
import { getMascotRouteConfig, isMascotSuppressed } from "@/lib/mascot";
const icons = {
  Classes: University,
  "Graded tests": ClipboardCheck,
  Monitoring: ScanEye,
  Analytics: ChartColumn,
  Users,
  Permissions: ShieldCheck,
  Logs: ScrollText,
  Dashboard: LayoutDashboard,
  Lessons: BookOpen,
  Lectures: BookOpen,
  Exercises: NotebookPen,
  Tests: ClipboardList,
  Assignments: Files,
  Exams: CalendarDays,
  Submissions: FolderCheck,
  Profile: UserRound,
};
export function Avatar({
  name,
  large = false,
}: {
  name: string;
  large?: boolean;
}) {
  return (
    <span
      className={cn(
        "rounded-full grid place-items-center bg-sand text-wine font-bold shrink-0",
        large ? "size-20 text-2xl" : "size-9 text-sm",
      )}
    >
      {name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Notices({ role, close }: { role: Role; close?: () => void }) {
  const { s, update } = useHub();
  const list = s.notices.filter((n) => n.role === role);
  return (
    <div className="lines">
      {!list.length && <Empty title="All caught up" />}
      {list.slice(0, close ? undefined : 3).map((n, i) => (
        <Link
          href={"/" + role + "/" + n.href}
          onClick={() => {
            update(
              (d) => (d.notices.filter((v) => v.role === role)[i].read = true),
            );
            close?.();
          }}
          className="flex items-center gap-3 text-sm hover:text-clay"
          key={i}
        >
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              n.read ? "bg-sand" : "bg-clay",
            )}
          />
          {n.text}
        </Link>
      ))}
    </div>
  );
}
export function Portal({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const path = usePathname(),
    { s, update, ready } = useHub(),
    [small, collapse] = useState(false),
    [mobile, show] = useState(false),
    [bell, ring] = useState(false),
    [chatOpen, setChatOpen] = useState(false);
  const [adminOK, allow] = useState(false);
  useEffect(() => {
    if (role === "admin")
      allow(sessionStorage.getItem("dh.adminPreview") === "yes");
  }, [role]);
  const running = Object.values(s.school.runs).find((r) => !r.submitted);
  const mascotHidden = isMascotSuppressed(path, !!running);
  const mascotRoute = getMascotRouteConfig(path, role);
  useEffect(() => {
    if (mascotHidden && chatOpen) setChatOpen(false);
  }, [mascotHidden, chatOpen]);
  const general = role === "learner",
    admin = role === "admin",
    student = role === "student",
    base = "/" + role,
    profile = s.profiles[role],
    unread = s.notices.filter((n) => n.role === role && !n.read).length;
  const outsideCourse = s.role === "learner" && (student || role === "teacher");
  useEffect(() => {
    if (!outsideCourse && ready && (!admin || adminOK) && s.role !== role)
      update((d) => (d.role = role));
  }, [role, ready, s.role, update, admin, adminOK, outsideCourse]);
  const links: (keyof typeof icons)[] = admin
    ? ["Dashboard", "Users", "Classes", "Permissions", "Logs"]
    : general
      ? ["Dashboard", "Lessons", "Exercises"]
      : student
        ? [
            "Dashboard",
            "Lessons",
            "Exercises",
            "Tests",
            "Graded tests",
            "Assignments",
            "Exams",
          ]
        : [
            "Dashboard",
            "Classes",
            "Lectures",
            "Assignments",
            "Submissions",
            "Exercises",
            "Tests",
            "Graded tests",
            "Monitoring",
            "Analytics",
            "Exams",
          ];
  if (!ready) return <Loading />;
  if (outsideCourse)
    return (
      <Empty
        title="Class access required"
        detail="This material is reserved for enrolled VIT students and teachers."
      >
        <Link className="link" href="/learner">
          Return to my course
        </Link>
      </Empty>
    );
  if (!canAccess(role)) return <Empty title="Access unavailable" />;
  if (admin && !adminOK)
    return (
      <main className="min-h-dvh grid place-items-center bg-paper p-5">
        <section className="card stack max-w-md">
          <LockKeyhole className="text-clay" />
          <h1>Administrator access</h1>
          <p>
            Restricted to authorized staff. This local preview contains sample
            records only.
          </p>
          <Button
            onClick={() => {
              sessionStorage.setItem("dh.adminPreview", "yes");
              allow(true);
            }}
          >
            Open restricted preview
          </Button>
          <Link href="/login" className="link">
            Return to login
          </Link>
        </section>
      </main>
    );
  if (student && running) {
    if (path !== "/student/graded-tests/" + running.test.id)
      return (
        <Empty hideMascot title="Graded test in progress">
          <Link
            className="link"
            href={"/student/graded-tests/" + running.test.id}
          >
            Resume test
          </Link>
        </Empty>
      );
    return <main className="min-h-dvh bg-paper p-4 sm:p-8">{children}</main>;
  }
  function nav(mini: boolean) {
    return (
      <nav className="stack !gap-2">
        {[...links, "Profile" as const].map((name) => {
          const href =
              base +
              (name === "Dashboard"
                ? ""
                : "/" + name.toLowerCase().replaceAll(" ", "-")),
            Icon = icons[name],
            active =
              path === href || (href !== base && path.startsWith(href + "/"));
          return (
            <Link
              href={href}
              aria-label={name === "Tests" ? "Practice tests" : name}
              title={name === "Tests" ? "Practice tests" : name}
              key={name}
              onClick={() => show(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex gap-3 items-center rounded-xl h-12 px-4 text-sm font-medium transition-all hover:bg-cream/15",
                mini ? "justify-center px-0" : "hover:translate-x-0.5",
                active &&
                  "bg-cream text-wine hover:bg-paper hover:translate-x-0 shadow-[0_4px_14px_-6px_rgba(24,8,4,0.45)]",
              )}
            >
              <Icon size={19} />
              {!mini && (name === "Tests" ? "Practice tests" : name)}
            </Link>
          );
        })}
      </nav>
    );
  }
  return (
    <div className="min-h-dvh portal-bg">
      <header className="h-[72px] px-2 sm:px-6 flex justify-between gap-2 sticky top-0 bg-cream/90 backdrop-blur-md border-b border-sand/90 shadow-[0_2px_16px_-10px_rgba(60,21,12,0.2)] z-30">
        <div className="actions !flex-nowrap">
          <Button
            aria-label="Open navigation"
            size="icon"
            variant="ghost"
            className="lg:hidden"
            onClick={() => show(true)}
          >
            <Menu />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="hidden lg:flex"
            aria-label="Toggle sidebar"
            onClick={() => collapse(!small)}
          >
            <PanelLeft />
          </Button>
          <div className="[&_a]:text-[20px] max-[360px]:[&_a]:text-[17px] sm:[&_a]:text-2xl [&_svg]:w-8">
            <Brand />
          </div>
        </div>
        <div className="actions !flex-nowrap">
          <Button
            size="icon"
            aria-label={"Notifications, " + unread + " unread"}
            className="relative"
            variant="ghost"
            onClick={() => ring(true)}
          >
            <Bell />
            {unread > 0 && (
              <span className="absolute rounded-full bg-clay size-2.5 right-1.5 top-1.5 ring-2 ring-cream mascot-sparkle" />
            )}
          </Button>
          <Dropdown.Root>
            <Dropdown.Trigger
              aria-label="Profile menu"
              className="actions !flex-nowrap rounded-xl hover:bg-paper p-1"
            >
              <Avatar name={profile.name} />
              <span className="text-left hidden sm:block text-sm font-semibold max-w-44 truncate">
                {profile.name}
                <span className="capitalize block text-xs text-clay">
                  {roleNames[role]}
                </span>
              </span>
              <ChevronDown className="hidden sm:block" size={16} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                align="end"
                sideOffset={10}
                className="z-50 bg-cream/95 backdrop-blur-md p-2 rounded-2xl border border-sand shadow-[0_18px_40px_-14px_rgba(60,21,12,0.28)] text-sm min-w-52 fade"
              >
                {(
                  [
                    ["My profile", base + "/profile", UserRound],
                    ["Log out", "/login", LogOut],
                  ] as const
                ).map(([name, url, Icon]) => (
                  <Dropdown.Item key={url} asChild>
                    <Link
                      className="flex gap-3 p-3 items-center data-[highlighted]:bg-paper rounded-lg"
                      href={url}
                      onClick={() => {
                        if (name === "Log out") {
                          sessionStorage.removeItem("dh.adminPreview");
                          auth.logout();
                        }
                      }}
                    >
                      <Icon size={17} />
                      {name}
                    </Link>
                  </Dropdown.Item>
                ))}
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </div>
      </header>
      <div className="flex">
        <aside
          className={cn(
            "hidden lg:block sticky top-[72px] h-[calc(100dvh-72px)] overflow-y-auto shrink-0 py-7 px-4 text-cream transition-all duration-200 shadow-[4px_0_24px_-16px_rgba(60,21,12,0.45)]",
            general
              ? "bg-[linear-gradient(180deg,#9c4a29_0%,#7e371b_100%)]"
              : admin
                ? "bg-[linear-gradient(180deg,#43190f_0%,#2b0e08_100%)] border-r-4 border-clay"
                : student
                  ? "bg-[linear-gradient(180deg,#471a10_0%,#2d0f09_100%)]"
                  : "bg-[linear-gradient(180deg,#671b0d_0%,#461107_100%)]",
            small ? "w-20" : "w-60",
          )}
        >
          <div className="flex items-center gap-3 text-sand px-3 mb-6 text-sm font-semibold">
            {admin ? (
              <ShieldCheck />
            ) : student || general ? (
              <GraduationCap />
            ) : (
              <Presentation />
            )}
            {!small &&
              (general
                ? "General Learner"
                : admin
                  ? "Administrator"
                  : student
                    ? "VIT Student"
                    : "Teacher portal")}
          </div>
          {nav(small)}
        </aside>
        <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 pt-6 pb-28 max-w-[1480px] mx-auto">
          {path !== base && (
            <div className="actions muted mb-5 capitalize">
              <Link href={base} className="hover:underline">
                Dashboard
              </Link>
              {path
                .slice(base.length + 1)
                .split("/")
                .map((x, i, all) => (
                  <span key={i} className="actions">
                    <ChevronRight size={14} />
                    {i === 0 && all.length > 1 ? (
                      <Link className="hover:underline" href={base + "/" + x}>
                        {x}
                      </Link>
                    ) : i === 1 ? (
                      "Details"
                    ) : (
                      x
                    )}
                  </span>
                ))}
            </div>
          )}
          <motion.div
            key={path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <Modal
        title={
          general
            ? "General Learner"
            : admin
              ? "Administrator"
              : student
                ? "VIT Student"
                : "Teacher portal"
        }
        open={mobile}
        close={() => show(false)}
      >
        {nav(false)}
      </Modal>
      {bell && <Inbox role={role} close={() => ring(false)} />}
      {!mascotHidden && (
        <FloatingMascot
          role={role}
          variant={mascotRoute.variant}
          context={mascotRoute.context}
          subtle={mascotRoute.subtle}
          onOpenChat={student ? () => setChatOpen(true) : undefined}
        />
      )}
      {student && !mascotHidden && (
        <Chat hideTrigger open={chatOpen} onOpenChange={setChatOpen} />
      )}
    </div>
  );
}
