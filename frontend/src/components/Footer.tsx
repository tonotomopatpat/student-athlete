import { Link } from "react-router-dom";
import { NAV } from "./navigation";

const GROUPS = [
  { title: "Pages", links: NAV.filter((item) => !item.team).map(({ to, label }) => ({ to, label })) },
  {
    title: "Account",
    links: [
      { to: "/notifications", label: "Alerts" },
      { to: "/me", label: "Me" },
    ],
  },
];

/** `signedIn` is false on the sign-in pages, which have nowhere to link to. */
export function Footer({ signedIn = true }: { signedIn?: boolean }) {
  return (
    <footer className="border-t border-line px-4 pb-24 pt-8 text-ink lg:px-12 lg:pb-8">
      <div className="grid grid-cols-2 gap-8 lg:grid-cols-[2fr_1fr_1fr_2fr]">
        <div className="col-span-2 lg:col-span-1">
          <p className="font-display text-xl">Thesis</p>
          <p className="mt-2 max-w-xs text-sm text-ink-soft">A study planner that fits learning around training and classes.</p>
        </div>
        {signedIn &&
          GROUPS.map((group) => (
            <nav key={group.title} aria-label={`Footer ${group.title.toLowerCase()}`}>
              <p className="text-sm font-semibold">{group.title}</p>
              <ul className="mt-2">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="inline-flex min-h-9 items-center text-sm text-ink-soft hover:text-ink hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        <div className="col-span-2 lg:col-span-1">
          <p className="text-sm font-semibold">About</p>
          <p className="mt-2 max-w-xs text-sm text-ink-soft">An undergraduate thesis project for student-athletes at Arellano University.</p>
        </div>
      </div>
      <p className="num mt-8 border-t border-line pt-4 text-sm text-ink-soft">© {new Date().getFullYear()} Thesis</p>
    </footer>
  );
}
