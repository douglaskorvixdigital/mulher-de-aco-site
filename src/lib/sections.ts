// Which page an article belongs to — one or the other, never both.
// Stories: lives told in the first person (the founder's series, readers' stories).
// Subjects: everything else the editorial team writes (reportage, interviews, work, culture…).
export const PERSONAL_SUBJECTS: readonly string[] = ["founders-journey", "life-stories"];
const PERSONAL_KINDS: readonly string[] = ["personal-essay", "profile"];

export const isPersonalSubject = (slug?: string | null) => !!slug && PERSONAL_SUBJECTS.includes(slug);

/** The subject decides; an article without one is placed by its format. */
export const isPersonal = (s: Record<string, any>) => (s.category ? isPersonalSubject(s.category) : PERSONAL_KINDS.includes(s.kind));

/** The listing a subject's articles live on. */
export const subjectHref = (slug: string) => (isPersonalSubject(slug) ? `/stories?category=${slug}` : `/subjects/${slug}`);
