import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Toaster } from "sonner";
import { getCountdown } from "@/lib/supabase/countdownActions";
import { getAppearancePreferences } from "@/lib/supabase/settingsActions";
import { AppearanceApplier } from "@/components/settings/AppearanceApplier";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [countdown, appearancePrefs] = await Promise.all([
    getCountdown(),
    getAppearancePreferences(),
  ]);

  return (
    <AppearanceApplier preferences={appearancePrefs}>
      <div className="flex min-h-screen bg-gray-50">
        <Toaster richColors position="top-right" />
        <DashboardSidebar user={user} initialCountdown={countdown}>
          {children}
        </DashboardSidebar>
      </div>
    </AppearanceApplier>
  );
}
