"use client";

import { useActionState } from "react";
import type { TestResult } from "@/app/actions/sources";

export function TestSourceButton({ action }: { action: () => Promise<TestResult> }) {
  const [result, run, pending] = useActionState<TestResult | null>(async () => action(), null);
  return (
    <div>
      <form action={run}>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          {pending ? "Test en cours…" : "Tester la source"}
        </button>
      </form>
      {result && (
        <div role="status" className={`mt-3 rounded-md border p-3 text-sm ${result.ok ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50 text-red-800"}`}>
          <p className="font-medium">{result.message}</p>
          {result.preview && (
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap text-xs text-zinc-700">{result.preview}</pre>
          )}
        </div>
      )}
    </div>
  );
}
