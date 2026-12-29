"use client";
import Link from "next/link";
import { useState } from "react";
import { useHub } from "./provider";
import { Modal } from "./ui/dialog";
import { Button } from "./ui/button";
import { Empty, Filter } from "./shared";
import { Role, Notice } from "@/lib/data";
import { when } from "@/lib/academy";
const category = (n: Notice) =>
  n.category ||
  {
    lessons: "Lessons",
    assignments: "Assignments",
    exams: "Exams",
    submissions: "Submissions",
    tests: "Tests",
    exercises: "Exercises",
  }[n.href] ||
  "Updates";
export function Inbox({ role, close }: { role: Role; close: () => void }) {
  const { s, update } = useHub(),
    [filter, set] = useState(""),
    [unread, only] = useState(false);
  const all = s.notices
      .map((n, i) => ({ ...n, i }))
      .filter((n) => n.role === role),
    list = all.filter(
      (n) => (!filter || filter === category(n)) && (!unread || !n.read),
    );
  const read = (i: number) => update((d) => (d.notices[i].read = true));
  return (
    <Modal drawer open title="Notifications" close={close}>
      <div className="stack">
        <Filter
          label="categories"
          options={all.map(category)}
          value={filter}
          set={set}
        />
        <div className="row">
          <label className="actions">
            <input
              type="checkbox"
              checked={unread}
              onChange={(e) => only(e.target.checked)}
            />
            Unread only
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={!all.some((n) => !n.read)}
            onClick={() =>
              update((d) =>
                d.notices.forEach((n) => {
                  if (n.role === role) n.read = true;
                }),
              )
            }
          >
            Mark all as read
          </Button>
        </div>
        {list.map((n) => (
          <article
            key={n.i}
            className={
              "tile stack transition-all hover:border-clay/40 hover:shadow-sm " +
              (!n.read ? "border-l-4 border-l-clay bg-[#fffaf2]" : "")
            }
          >
            <div className="row">
              <span className="tag">{category(n)}</span>
              <span className="text-xs">
                {when(n.time || Date.now() - (n.i + 1) * 3600000)}
              </span>
            </div>
            <Link
              className={
                "hover:underline text-sm " + (!n.read ? "font-semibold" : "")
              }
              onClick={() => {
                read(n.i);
                close();
              }}
              href={"/" + role + "/" + n.href}
            >
              {n.text}
            </Link>
            {!n.read && (
              <button
                className="link text-xs self-start"
                onClick={() => read(n.i)}
              >
                Mark as read
              </button>
            )}
          </article>
        ))}
        {!list.length && (
          <Empty
            title="All caught up"
            detail="No notifications match this view."
          />
        )}
      </div>
    </Modal>
  );
}
