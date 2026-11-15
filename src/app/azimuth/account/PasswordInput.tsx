"use client";

import { useState } from "react";

import { INPUT } from "./ui";

/**
 * A password field with a real show/hide toggle button inside it. The button
 * swaps the input between type="password" and type="text" and exposes its state
 * through aria-pressed and an aria-label. Password fields also get the right
 * autocomplete, autocapitalize="off" and spellcheck="false".
 */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  required,
  minLength,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  required?: boolean;
  minLength?: number;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        className={`${INPUT} pr-16`}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="off"
        spellCheck={false}
        required={required}
        minLength={minLength}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute inset-y-0 right-0 flex items-center px-3 font-mono text-xs uppercase tracking-[0.12em] text-dark-muted-2 transition hover:text-bg focus-visible:text-bg focus-visible:outline-none"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}
