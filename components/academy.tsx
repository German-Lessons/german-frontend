"use client";
import { useState } from "react";
import { toast } from "sonner";
import {
  Users,
  ChevronRight,
  UserPlus,
  UserMinus,
  GraduationCap,
  ShieldCheck,
  LockKeyhole,
  ArrowLeft,
} from "lucide-react";
import { Role } from "@/lib/data";
import { roleNames, roster, audit, report, Account, when } from "@/lib/academy";
import { useHub } from "./provider";
import { PageTitle, Filters, Filter, Pager, Empty, Tag, Bar } from "./shared";
import { Modal, Confirm } from "./ui/dialog";
import { Button } from "./ui/button";
import { Avatar } from "./portal";
import { DeutschHubMascot } from "./deutschhub-mascot";
export function Metrics({ rows }: { rows: [string, string | number][] }) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
      {rows.map(([label, n]) => (
        <div
          className="card card-hover relative overflow-hidden stack !gap-1"
          key={label}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-clay/10 blur-2xl"
          />
          <span className="muted relative">{label}</span>
          <strong className="relative text-3xl tracking-tight tabular-nums text-wine">
            {n}
          </strong>
        </div>
      ))}
    </div>
  );
}
function Person({
  user,
  close,
  group,
}: {
  user: Account;
  close: () => void;
  group?: string;
}) {
  const { s } = useHub(),
    rooms = s.school.groups.filter((g) => g.members.includes(user.id));
  const items = s.items.filter(
    (i) => i.kind === "tests" && i.published && i.group === group,
  );
  return (
    <Modal open title="Profile preview" close={close}>
      <div className="stack">
        <div className="flex gap-4 items-center">
          <Avatar name={user.name} large />
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
            <span className="tag">{roleNames[user.role]}</span>
          </div>
        </div>
        <div className="row">
          {user.id} <Tag text={user.active ? "Active" : "Inactive"} />
        </div>
        {rooms.map((g) => (
          <p key={g.code}>
            {g.code} · {g.name} · Slot {g.slot}
          </p>
        ))}
        {group && (
          <>
            <h3>Academic performance</h3>
            {items.map((i) => {
              const row = report(s, group, i).find(
                (r) => r.user.id === user.id,
              )!;
              return (
                <div key={i.id} className="tile stack">
                  <div className="row">
                    <b>{i.title}</b>
                    <span>
                      {row.percent != null
                        ? row.percent + "%"
                        : row.attempted
                          ? "Pending grade"
                          : "Not attempted"}
                    </span>
                  </div>
                  {row.percent != null && <Bar value={row.percent} />}
                </div>
              );
            })}
            {!items.length && <p>No published assessments.</p>}
            {s.submissions
              .filter((v) => v.name === user.name)
              .map((v) => (
                <div key={v.id} className="row text-sm">
                  {s.items.find((i) => i.id === v.assignment)?.title}
                  <span>
                    {v.status} {v.marks}
                  </span>
                </div>
              ))}
          </>
        )}
      </div>
    </Modal>
  );
}
export function Classes({ admin = false }: { admin?: boolean }) {
  const { s, update } = useHub(),
    [room, pick] = useState(""),
    [q, search] = useState(""),
    [slot, filter] = useState(""),
    [selected, set] = useState<Account>(),
    [change, request] = useState<Account>(),
    [adding, add] = useState(false),
    [assessment, choose] = useState(""),
    [missing, only] = useState(false),
    [page, move] = useState(0);
  const rooms = s.school.groups,
    g = rooms.find((r) => r.name === room),
    all = roster(s);
  if (!g) {
    const list = rooms.filter(
      (r) =>
        (!slot || r.slot === slot) &&
        (r.code + " " + r.name).toLowerCase().includes(q.toLowerCase()),
    );
    return (
      <>
        <PageTitle
          title={admin ? "Classes & enrolments" : "My classes"}
          info="Select a class to view its roster."
        />
        <Filters search={q} set={search}>
          <Filter
            label="slots"
            options={rooms.map((r) => r.slot)}
            value={slot}
            set={filter}
          />
          <Filter
            label="class numbers"
            options={rooms.map((r) => r.code)}
            value={rooms.find((r) => r.code === q)?.code || ""}
            set={search}
          />
        </Filters>
        <div className="grid3">
          {list.map((r) => (
            <button
              key={r.code}
              className="card card-hover group stack text-left"
              onClick={() => {
                pick(r.name);
                search("");
                move(0);
              }}
            >
              <div className="row">
                <span className="iconbox">
                  <GraduationCap />
                </span>
                <Tag text={r.members.length ? "Active" : "Empty"} />
              </div>
              <span className="eyebrow">
                {r.code} · Slot {r.slot}
              </span>
              <strong className="text-xl">{r.name}</strong>
              <span className="muted">{r.teacher}</span>
              <div className="row mt-auto">
                <span className="actions text-sm">
                  <Users size={16} />
                  {r.members.length} enrolled
                </span>
                <ChevronRight />
              </div>
            </button>
          ))}
          {!list.length && <Empty title="No matching classes" />}
        </div>
      </>
    );
  }
  const tests = s.items.filter(
      (i) => i.group === room && i.published && i.kind === "tests",
    ),
    test = tests.find((i) => i.id === assessment) || tests[0],
    rows = report(s, room, test);
  const list = rows.filter(
    (r) =>
      (!missing || !r.attempted) &&
      (r.user.name + r.user.id).toLowerCase().includes(q.toLowerCase()),
  );
  const candidates = all.filter(
    (a) => a.role === "student" && a.active && !g.members.includes(a.id),
  );
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="mb-4"
        onClick={() => {
          pick("");
          search("");
          only(false);
          choose("");
        }}
      >
        <ArrowLeft />
        All classes
      </Button>
      <PageTitle
        title={room}
        info={
          g.code +
          " · Slot " +
          g.slot +
          " · " +
          g.teacher +
          " · " +
          rows.length +
          " enrolled"
        }
      >
        {admin && (
          <Button onClick={() => add(true)}>
            <UserPlus />
            Add enrolment
          </Button>
        )}
      </PageTitle>
      <Filters
        search={q}
        set={(v) => {
          search(v);
          move(0);
        }}
      >
        {!admin && !!tests.length && (
          <>
            <select
              aria-label="Assessment"
              value={test?.id}
              onChange={(e) => {
                choose(e.target.value);
                move(0);
              }}
            >
              {tests.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <label className="actions">
              <input
                type="checkbox"
                checked={missing}
                onChange={(e) => {
                  only(e.target.checked);
                  move(0);
                }}
              />
              Not attempted ({rows.filter((r) => !r.attempted).length})
            </label>
          </>
        )}
      </Filters>
      <div className="card lines">
        {list
          .slice(page * 8, page * 8 + 8)
          .map(({ user: u, percent, attempted }) => (
            <div className="row-hover row" key={u.id}>
              <button
                onClick={() => set(u)}
                className="flex text-left gap-3 items-center hover:text-clay"
              >
                <Avatar name={u.name} />
                <div>
                  <b>{u.name}</b>
                  <p className="muted">{u.id}</p>
                </div>
              </button>
              <div className="actions">
                {!admin && test && (
                  <Tag
                    text={
                      percent != null
                        ? percent + "%"
                        : attempted
                          ? "Pending grade"
                          : "Not attempted"
                    }
                  />
                )}
                <Button size="sm" variant="outline" onClick={() => set(u)}>
                  View profile
                </Button>
                {admin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={"Remove " + u.name}
                    onClick={() => request(u)}
                  >
                    <UserMinus />
                  </Button>
                )}
              </div>
            </div>
          ))}
        {!list.length && <Empty title="No matching students" />}
      </div>
      <Pager count={list.length} size={8} page={page} set={move} />
      {selected && (
        <Person
          user={selected}
          group={admin ? undefined : room}
          close={() => set(undefined)}
        />
      )}
      {adding && (
        <Modal title="Add enrolment" open close={() => add(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              request(
                candidates.find(
                  (a) => a.id === new FormData(e.currentTarget).get("user"),
                ),
              );
              add(false);
            }}
          >
            <label className="field">
              Student
              <select required name="user">
                {candidates.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name} · {a.id}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={!candidates.length}>Add student</Button>
          </form>
        </Modal>
      )}
      {change && (
        <Confirm
          title={
            g.members.includes(change.id)
              ? "Remove enrolment?"
              : "Add enrolment?"
          }
          detail={change.name + " · " + room}
          close={() => request(undefined)}
          onConfirm={() => {
            const removing = g.members.includes(change.id);
            update((d) => {
              const target = d.school.groups.find((r) => r.code === g.code)!;
              target.members = removing
                ? target.members.filter((x) => x !== change.id)
                : [...target.members, change.id];
              audit(
                d,
                "Administrator",
                (removing ? "Removed " : "Enrolled ") +
                  change.name +
                  " · " +
                  room,
              );
            });
            request(undefined);
            move(0);
            toast.success("Enrolment updated");
          }}
        />
      )}
    </>
  );
}
export function UsersPage() {
  const { s, update } = useHub(),
    [q, search] = useState(""),
    [role, filter] = useState(""),
    [status, choose] = useState(""),
    [page, move] = useState(0),
    [user, set] = useState<Account>(),
    [change, request] = useState<Account>();
  const list = roster(s).filter(
    (u) =>
      (!role || role === roleNames[u.role]) &&
      (!status || u.active === (status === "Active")) &&
      (u.name + u.id + u.email).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="User management"
        info="Administrator only · Account access and profile details"
      />
      <Filters
        search={q}
        set={(v) => {
          search(v);
          move(0);
        }}
      >
        <Filter
          label="roles"
          options={["VIT Student", "General Learner", "Teacher"]}
          value={role}
          set={(v) => {
            filter(v);
            move(0);
          }}
        />
        <Filter
          label="statuses"
          options={["Active", "Inactive"]}
          value={status}
          set={(v) => {
            choose(v);
            move(0);
          }}
        />
      </Filters>
      <div className="card lines">
        {list.slice(page * 8, page * 8 + 8).map((a) => (
          <div className="row-hover row" key={a.id}>
            <button
              onClick={() => set(a)}
              className="text-left flex items-center gap-3 hover:text-clay"
            >
              <Avatar name={a.name} />
              <div>
                <strong>{a.name}</strong>
                <p className="muted">{a.email}</p>
              </div>
            </button>
            <div className="actions">
              <span className="tag">{roleNames[a.role]}</span>
              <span className="muted">{a.active ? "Active" : "Inactive"}</span>
              <Button size="sm" variant="ghost" onClick={() => set(a)}>
                Preview
              </Button>
              <Button size="sm" variant="outline" onClick={() => request(a)}>
                {a.active ? "Deactivate" : "Activate"}
              </Button>
            </div>
          </div>
        ))}
        {!list.length && <Empty title="No matching accounts" />}
      </div>
      <Pager page={page} set={move} size={8} count={list.length} />
      {user && <Person user={user} close={() => set(undefined)} />}
      {change && (
        <Confirm
          title={change.active ? "Deactivate account?" : "Activate account?"}
          detail={change.name + " · This changes the demo account status."}
          close={() => request(undefined)}
          onConfirm={() => {
            update((d) => {
              d.school.accounts.find((a) => a.id === change.id)!.active =
                !change.active;
              audit(
                d,
                "Administrator",
                (change.active ? "Deactivated " : "Activated ") + change.name,
              );
            });
            toast.success("Account updated");
            request(undefined);
            move(0);
          }}
        />
      )}
    </>
  );
}
export function Logs({
  preview = false,
  security = false,
}: {
  preview?: boolean;
  security?: boolean;
}) {
  const { s } = useHub(),
    [q, set] = useState(""),
    [status, filter] = useState("");
  const rows = s.school.logs.filter(
    (r) =>
      (!security ||
        /login|activated/i.test(r.action) ||
        r.status === "Recorded") &&
      (!status || status === r.status) &&
      (r.action + r.user).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      {!preview && (
        <>
          <PageTitle title="Activity & security logs" />
          <Filters search={q} set={set}>
            <Filter
              label="statuses"
              options={s.school.logs.map((r) => r.status)}
              value={status}
              set={filter}
            />
          </Filters>
        </>
      )}
      <div className={preview ? "lines" : "card lines"}>
        {rows.slice(0, preview ? 4 : undefined).map((r, i) => (
          <div key={i} className="row text-sm">
            <div>
              <b>{r.action}</b>
              <p>
                {r.user} · {when(r.time)}
              </p>
            </div>
            <Tag text={r.status} />
          </div>
        ))}
        {!rows.length && <Empty title="No matching activity" />}
      </div>
    </>
  );
}
export function Permissions() {
  const { s } = useHub();
  return (
    <>
      <PageTitle
        title="Roles & permissions"
        info="Preview of planned permissions. Server enforcement is pending."
      />
      <div className="grid2">
        {(Object.keys(roleNames) as Role[]).map((r) => (
          <section className="card stack" key={r}>
            <h2 className="actions">
              <ShieldCheck />
              {roleNames[r]}
            </h2>
            <p>
              {
                {
                  student:
                    "Enrolled classes, assignments, exams and personal results.",
                  teacher:
                    "Class materials, assessment design, monitoring and grading.",
                  learner: "Public A1 lessons and independent practice only.",
                  admin:
                    "Manage accounts, enrolments, authorizations and audit records.",
                }[r]
              }
            </p>
            {r === "admin" && (
              <span className="actions text-sm">
                <LockKeyhole size={16} />
                Administrator only
              </span>
            )}
          </section>
        ))}
      </div>
      <section className="card stack mt-5">
        <h2>Teacher authorization</h2>
        {roster(s)
          .filter((a) => a.role === "teacher")
          .map((a) => (
            <div className="row" key={a.id}>
              {a.name}
              <Tag text={a.active ? "Authorized" : "Suspended"} />
            </div>
          ))}
      </section>
    </>
  );
}
export function Admin() {
  const { s } = useHub(),
    users = s.school.accounts;
  return (
    <div className="stack !gap-5">
      <section className="card !bg-[radial-gradient(circle_at_90%_15%,#6a2918_0%,#3c150c_65%,#280c06_100%)] text-cream row !border-clay/35 shadow-[0_14px_34px_-16px_rgba(40,12,6,0.5)]">
        <div className="flex items-center gap-4">
          <DeutschHubMascot
            mode="badge"
            variant="welcome"
            context="admin"
            animation="idle"
            size="xs"
            interactive
            className="hidden sm:inline-flex"
          />
          <div>
            <span className="text-sm text-sand">Restricted workspace · Demo</span>
            <h1 className="mt-2">Administration</h1>
          </div>
        </div>
        <ShieldCheck size={46} />
      </section>
      <Metrics
        rows={[
          ["Total users", users.length + 1],
          ["VIT students", users.filter((a) => a.role === "student").length],
          ["Teachers", users.filter((a) => a.role === "teacher").length],
          [
            "Active classes",
            s.school.groups.filter((g) => g.members.length).length,
          ],
          [
            "Published lessons",
            s.items.filter((i) => i.kind === "lectures" && i.published).length,
          ],
          [
            "Active tests",
            s.items.filter((i) => i.kind === "tests" && i.published).length,
          ],
        ]}
      />
      <div className="grid2">
        <section className="card stack">
          <h2>Platform activity</h2>
          <Logs preview />
        </section>
        <section className="card stack">
          <h2>Recent security activity</h2>
          <Logs preview security />
        </section>
      </div>
    </div>
  );
}
