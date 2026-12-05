export const BASE = import.meta.env.BASE_URL;
export const asset = (p: string) => BASE + p.replace(/^\//, "");
export const REPO_URL = "https://github.com/feedofmri/keel";
