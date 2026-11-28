// The public site map, shared by the header, the mobile menu and the footer.
export const PRIMARY = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/guarantee", label: "Guarantee" },
  { to: "/results", label: "Results" },
  { to: "/dataset", label: "Dataset" },
  { to: "/docs", label: "Docs" },
];
export const FOOTER: { title: string; links: { to: string; label: string; external?: boolean }[] }[] = [
  { title: "Research", links: [{ to: "/how-it-works", label: "How it works" }, { to: "/guarantee", label: "The guarantee" },
    { to: "/results", label: "Results" }, { to: "/dataset", label: "Dataset" }, { to: "/compare", label: "Related work" }, { to: "/models", label: "Generators" }] },
  { title: "Developers", links: [{ to: "/docs", label: "Quickstart" }, { to: "/docs/configuration", label: "Configuration" },
    { to: "/docs/github-action", label: "GitHub Action" }, { to: "/docs/cli", label: "CLI" }, { to: "/docs/reproduce", label: "Reproduce the thesis" }, { to: "/docs/faq", label: "FAQ" }] },
  { title: "Project", links: [{ to: "/about", label: "About" }, { to: "/security", label: "Security" }, { to: "/privacy", label: "Privacy" },
    { to: "/terms", label: "Terms" }, { to: "https://github.com/feedofmri/keel", label: "GitHub", external: true }] },
];
