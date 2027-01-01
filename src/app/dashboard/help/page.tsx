import type { Metadata } from "next";
import { ComingSoonView } from "@/components/dashboard/ComingSoonView";

export const metadata: Metadata = {
  title: "Help | StudyTraka",
  description: "Get help and support for using StudyTraka.",
  openGraph: {
    title: "Help | StudyTraka",
    description: "Get help and support for using StudyTraka.",
  },
  twitter: {
    title: "Help | StudyTraka",
    description: "Get help and support for using StudyTraka.",
  },
};

export default function HelpPage() {
  return (
    <ComingSoonView
      title="Help & Support"
      description="FAQs, troubleshooting guides, and direct support tools are coming soon. In the meantime, check Settings to manage your account and notifications."
    />
  );
}
