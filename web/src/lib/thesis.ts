import { useEffect, useState } from "react";
import { asset } from "./env";

/** Output of `keel eval thesis --web-out web/public/data/thesis.json`. */
export interface Row { alpha: number; fdr: number; viol_fdr: number; merge: number }
export interface Thesis {
  simulated: boolean; n_bugs: number; eval_label: string; n_splits: number; delta: number; agent: string | null; datasets: string[];
  inflation: { alphas: number[]; delta: number; by_oracle: Record<string, Row[]> };
  correction: { alphas: number[]; n_audit_pool: number; variants: string[]; auroc: number | null; methods: Record<string, Row[]> };
  budget: Record<string, number>[];
}

export function useThesis() {
  const [data, setData] = useState<Thesis | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch(asset("data/thesis.json")).then(r => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setMissing(true));
  }, []);
  return { data, missing };
}
