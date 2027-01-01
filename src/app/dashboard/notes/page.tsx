import type { Metadata } from "next";
import { ComingSoonView } from "@/components/dashboard/ComingSoonView";

export const metadata: Metadata = {
  title: "Notes | StudyTraka",
  description: "Access and organize your study notes.",
  openGraph: {
    title: "Notes | StudyTraka",
    description: "Access and organize your study notes.",
  },
  twitter: {
    title: "Notes | StudyTraka",
    description: "Access and organize your study notes.",
  },
};

export default function NotesPage() {
  return (
    <ComingSoonView
      title="Study Notes"
      description="Create, organize, and link rich study notes directly to your courses and reading list topics. This section is currently under development."
    />
  );
}
