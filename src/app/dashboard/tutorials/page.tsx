import type { Metadata } from "next";
import { ComingSoonView } from "@/components/dashboard/ComingSoonView";

export const metadata: Metadata = {
  title: "Tutorials | StudyTraka",
  description: "Learn how to use StudyTraka with our step-by-step tutorials.",
  openGraph: {
    title: "Tutorials | StudyTraka",
    description: "Learn how to use StudyTraka with our step-by-step tutorials.",
  },
  twitter: {
    title: "Tutorials | StudyTraka",
    description: "Learn how to use StudyTraka with our step-by-step tutorials.",
  },
};

export default function TutorialsPage() {
  return (
    <ComingSoonView
      title="Tutorials & Guides"
      description="Step-by-step walkthroughs on organizing courses, planning exam countdowns, and setting up schedule reminders are on the way."
    />
  );
}
