"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/ui/SubmitButton";
import styles from "@/components/ui/ui.module.css";
import { logIn, type LoginState } from "@/server/actions/auth";

const INITIAL_STATE: LoginState = { status: "idle" };

// React clears the form after its action, and the state carries no values, so a refused
// password is never sent back to the page.
export function LoginForm() {
  const [state, formAction] = useActionState(logIn, INITIAL_STATE);
  return (
    <>
      <h1 className={styles.pageTitle}>Log in</h1>
      <p className={styles.lead}>Echoboard staff log in here.</p>
      <form action={formAction}>
        {state.status === "error" ? (
          <div role="alert" className={styles.banner}>
            The user name or password is not right.
          </div>
        ) : null}
        <div className={styles.field}>
          <label htmlFor="login-username" className={styles.label}>
            User name
          </label>
          <input
            id="login-username"
            name="username"
            autoComplete="username"
            className={styles.input}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="login-password" className={styles.label}>
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className={styles.input}
          />
        </div>
        <div className={styles.formActions}>
          <SubmitButton>Log in</SubmitButton>
        </div>
      </form>
    </>
  );
}
