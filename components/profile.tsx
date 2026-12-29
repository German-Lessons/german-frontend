"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { roleNames } from "@/lib/academy";
import { Profile as Details, Role } from "@/lib/data";
import { profile } from "@/lib/schemas";
import { useHub } from "./provider";
import { Avatar, Portal } from "./portal";
import { PageTitle, Loading } from "./shared";
import { Button } from "./ui/button";
export function Profile({ role }: { role: Role }) {
  const { s, update } = useHub(),
    p = s.profiles[role],
    [edit, enable] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Details>({ defaultValues: p, resolver: zodResolver(profile) });
  return role === "admin" ? (
    <section className="card stack">
      <PageTitle title="Administrator profile" />
      <Avatar name={p.name} large />
      <h2>{p.name}</h2>
      <p>{p.detail} · Restricted access</p>
      <p>{p.bio}</p>
    </section>
  ) : (
    <>
      <PageTitle title="My profile" />
      <form
        className="card stack max-w-2xl"
        onSubmit={handleSubmit((data) => {
          update((d) => {
            d.profiles[role] = data;
            if (role === "student")
              d.submissions
                .filter((x) => x.id.startsWith("self"))
                .forEach((x) => (x.name = data.name));
          });
          enable(false);
          toast.success("Profile saved");
        })}
      >
        <div className="flex gap-4 items-center">
          <Avatar name={p.name} large />
          <div>
            <h2>{p.name}</h2>
            <span className="tag capitalize mt-2">{roleNames[role]}</span>
          </div>
        </div>
        {(["name", "email", "detail", "bio"] as const).map((k) => (
          <label className="field" key={k}>
            {
              {
                name: "Name",
                email: "Email",
                detail:
                  role === "student"
                    ? "Class & level"
                    : role === "learner"
                      ? "Learning level"
                      : "Teaching subject",
                bio: role !== "teacher" ? "Learning goals" : "About me",
              }[k]
            }
            {k === "bio" ? (
              <textarea {...register(k)} readOnly={!edit} />
            ) : (
              <input
                {...register(k)}
                readOnly={!edit || (role === "student" && k === "detail")}
              />
            )}
            <small>{errors[k]?.message}</small>
          </label>
        ))}
        <div className="actions">
          {edit ? (
            <>
              <Button>Save changes</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  reset(p);
                  enable(false);
                }}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button type="button" key="edit" onClick={() => enable(true)}>
              Edit profile
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
export function SharedProfile() {
  const { s, ready } = useHub();
  return ready ? (
    <Portal role={s.role}>
      <Profile role={s.role} />
    </Portal>
  ) : (
    <Loading />
  );
}
