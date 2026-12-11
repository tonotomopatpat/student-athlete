/**
 * Official Arellano University links (feature 5), all taken from arellano.edu.ph itself: its footer and its
 * campus contact pages, checked Dec 11, 2026. Edit here when a page moves; nothing fetches these automatically.
 */
export interface ArellanoLink {
  label: string;
  href: string;
  /** Where it opens, shown in gray under the label. */
  site: string;
}

export interface ArellanoLinkGroup {
  title: string;
  links: ArellanoLink[];
}

const website = (label: string, path: string): ArellanoLink => ({ label, href: `https://arellano.edu.ph${path}`, site: "arellano.edu.ph" });
const facebook = (label: string, page: string): ArellanoLink => ({ label, href: `https://www.facebook.com/${page}`, site: "Facebook" });

export const ARELLANO_LINKS: ArellanoLinkGroup[] = [
  {
    title: "University news",
    links: [
      website("All news", "/news/"),
      website("University news", "/news/arellano-university-news/"),
      website("Sports news", "/news/sports-news/"),
      website("International programs", "/news/international-programs-news/"),
      website("Alumni news", "/news/alumni-news/"),
    ],
  },
  {
    title: "Official social media",
    links: [
      facebook("Arellano University", "ArellanoUniversityOfficial/"),
      facebook("Arellano Sports", "ArellanoSports"),
      { label: "Arellano University on X", href: "https://www.twitter.com/arellano_u", site: "X" },
      { label: "Arellano University on YouTube", href: "https://www.youtube.com/@ArellanoUniversityOfficial", site: "YouTube" },
    ],
  },
  {
    title: "Campuses on Facebook",
    links: [
      facebook("Juan Sumulong, Legarda (main)", "ArellanoUniversityOfficial/"),
      facebook("Jose Abad Santos, Pasay", "aujoseabadsantos"),
      facebook("Apolinario Mabini, Pasay", "A.MabiniCampus"),
      facebook("Andres Bonifacio, Pasig", "A.BonifacioCampus"),
      facebook("Jose Rizal, Malabon", "aujoserizal"),
      facebook("Elisa Esguerra, Malabon", "ElisaEsguerraCampus"),
      facebook("Plaridel, Mandaluyong", "PlaridelCampus"),
      facebook("School of Law", "AUSLOfficeofStudentAffairs"),
    ],
  },
  {
    title: "Student tools",
    links: [
      { label: "Learning management system", href: "https://www.arellanolms.com/", site: "arellanolms.com" },
      { label: "Online library", href: "https://arellanolibrary.com/webopac.asp", site: "arellanolibrary.com" },
      website("Arellano University website", "/"),
    ],
  },
];
