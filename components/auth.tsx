"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { signedIn } from "@/lib/academy";
import { auth } from "@/lib/services";
import { credentials } from "@/lib/schemas";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { useHub } from "./provider";
import { Demo } from "./demo";
import { Mascot } from "./mascot";
export function Auth({ signup = false }: { signup?: boolean }) {
  const router = useRouter(),
    { update } = useHub(),
    [reset, ask] = useState(false),
    [sending, send] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof credentials>>({
    resolver: zodResolver(credentials),
  });
  useEffect(() => {
    if (!signup) {
      const address = localStorage.getItem("dh.email");
      if (address) {
        setValue("email", address);
        setValue("remember", true);
      }
    }
  }, [setValue, signup]);
  function fail(e: unknown) {
    setError("root", {
      message: e instanceof Error ? e.message : "Please try again.",
    });
  }
  return (
    <main className="min-h-dvh grid lg:grid-cols-2 bg-paper">
      <div className="hidden lg:block bg-[url(/berlin.png)] bg-cover bg-[56%_center]" />
      <div className="flex flex-col p-5 sm:p-10 items-center">
        <Brand />
        <section className="max-w-md w-full py-8 my-auto">
          <Mascot className="w-16 mx-auto" />
          <h1 className="mt-4 text-center">
            {signup ? "Create a student account" : "Welcome back"}
          </h1>
          <p className="text-center muted mt-2 mb-6">
            Demo only. Use sample details and a made-up password.
          </p>
          <form
            noValidate
            className="stack"
            onSubmit={handleSubmit(async (d) => {
              try {
                const role = signup
                  ? await auth.signup(d.email, d.password)
                  : await auth.login(d.email, d.password, !!d.remember);
                update((s) => {
                  signedIn(s, role);
                  s.profiles[role].email = d.email;
                  if (d.name) {
                    s.profiles.student.name = d.name;
                    s.submissions
                      .filter((x) => x.id.startsWith("self"))
                      .forEach((x) => (x.name = d.name!));
                  }
                });
                toast.success(signup ? "Welcome to DeutschHub!" : "Signed in");
                router.push("/" + role);
              } catch (e) {
                fail(e);
              }
            })}
          >
            {signup && (
              <label className="field">
                Full name
                <input autoComplete="name" {...register("name")} />
                <small>{errors.name?.message}</small>
              </label>
            )}
            <label className="field">
              Email
              <input
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                {...register("email")}
              />
              <small>{errors.email?.message}</small>
            </label>
            <label className="field">
              Password
              <input
                type="password"
                placeholder="At least 6 characters"
                autoComplete={signup ? "new-password" : "current-password"}
                {...register("password")}
              />
              <small>{errors.password?.message}</small>
            </label>
            {!signup && (
              <div className="row text-sm">
                <label className="actions">
                  <input type="checkbox" {...register("remember")} />
                  Remember me
                </label>
                <button
                  type="button"
                  className="link"
                  onClick={() => ask(true)}
                >
                  Forgot password?
                </button>
              </div>
            )}
            {errors.root && (
              <p className="error" role="alert">
                {errors.root.message}
              </p>
            )}
            <Button disabled={isSubmitting}>
              {isSubmitting && <LoaderCircle className="animate-spin" />}
              {signup ? "Sign up" : "Log in"}
            </Button>
          </form>
          {!signup && (
            <>
              <Button
                className="w-full mt-3"
                variant="outline"
                onClick={() => auth.google().catch(fail)}
              >
                <b className="text-lg">G</b> Continue with Google
              </Button>
              <div className="my-5 text-center muted">or explore a demo</div>
              <Demo />
            </>
          )}
          <p className="text-sm mt-6 text-center">
            {signup ? "Already have an account? " : "New to DeutschHub? "}
            <Link href={signup ? "/login" : "/signup"} className="link">
              {signup ? "Log in" : "Sign up as a student"}
            </Link>
          </p>
        </section>
      </div>
      <Modal open={reset} close={() => ask(false)} title="Reset password">
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            send(true);
            await auth.reset(
              String(new FormData(e.currentTarget).get("email")),
            );
            send(false);
            ask(false);
            toast.success("Reset simulated. No email was sent.");
          }}
        >
          <label className="field">
            Account email
            <input required type="email" name="email" />
          </label>
          <Button disabled={sending}>Request reset link</Button>
        </form>
      </Modal>
    </main>
  );
}
