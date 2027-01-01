"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must not exceed 128 characters")
      .refine((pw) => /[a-z]/.test(pw), {
        message: "Password must contain at least one lowercase letter",
      })
      .refine((pw) => /[A-Z]/.test(pw), {
        message: "Password must contain at least one uppercase letter",
      })
      .refine((pw) => /[0-9]/.test(pw), {
        message: "Password must contain at least one number",
      })
      .refine((pw) => /[^a-zA-Z0-9]/.test(pw), {
        message: "Password must contain at least one special character",
      })
      .refine((pw) => !/\s/.test(pw), {
        message: "Password cannot contain spaces",
      }),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    document.title = "Reset Password | StudyTraka";
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setHasSession(Boolean(data.user));
      setCheckingSession(false);
    });
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
    mode: "onTouched",
  });

  const onSubmit = async (data: ResetPasswordForm) => {
    const supabase = createClient();

    try {
      const { error } = await supabase.auth.updateUser({
        password: data.password,
      });

      if (error) {
        toast.error("Failed to reset password", {
          description: error.message,
        });
        return;
      }

      toast.success("Password updated!", {
        description: "Redirecting to your dashboard...",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Something went wrong", {
        description: "Please try again.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col">
      <motion.header
        className="px-8 py-6"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="w-10 h-10 bg-linear-to-t from-[#3946F0] to-[#737BEF] rounded-full flex items-center justify-center shadow-lg">
            <span className="text-white text-[17px] font-medium">S</span>
          </div>
          <h1 className="text-[17px]">
            <span className="text-[#000000] font-bold">Study</span>
            <span className="text-[#000000] font-medium">Traka</span>
          </h1>
        </Link>
      </motion.header>

      <div className="flex-1 flex items-center justify-center px-4">
        {checkingSession ? (
          <div className="flex items-center gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Verifying reset session...</span>
          </div>
        ) : !hasSession ? (
          <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4 shadow-sm">
            <h1 className="text-2xl font-medium text-gray-900">
              Reset link expired
            </h1>
            <p className="text-sm text-gray-600">
              Your password reset session is missing or expired. Request a new
              reset link to continue.
            </p>
            <div className="pt-2 flex flex-col gap-3">
              <Link
                href="/forgot-password"
                className="w-full py-3 px-4 bg-[#3946F0] text-white font-medium rounded-[0.8rem] hover:bg-blue-700 transition-colors text-sm"
              >
                Request new reset link
              </Link>
              <Link
                href="/login"
                className="text-sm font-medium text-[#3946F0] hover:text-blue-700"
              >
                Back to login
              </Link>
            </div>
          </div>
        ) : (
          <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-2xl border border-gray-200 shadow-sm">
            <div className="text-center">
              <h1 className="text-2xl font-medium text-gray-900">
                Set a new password
              </h1>
              <p className="mt-2 text-sm text-gray-600">
                Choose a strong password for your StudyTraka account.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder=" "
                  autoComplete="new-password"
                  {...register("password")}
                  className={`peer mt-1 block w-full text-[#000000] text-[0.75rem] px-3 py-[0.8rem] pt-5 pr-10 border rounded-md shadow-sm focus:outline-none focus:ring-[#3946F0] focus:border-[#3946F0] transition-colors ${
                    errors.password ? "border-red-500" : "border-gray-300"
                  }`}
                />
                <label
                  htmlFor="password"
                  className="absolute left-3 top-1 text-gray-500 text-xs transition-all duration-200 peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#3946F0]"
                >
                  New password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  placeholder=" "
                  autoComplete="new-password"
                  {...register("confirmPassword")}
                  className={`peer mt-1 block w-full text-[#000000] text-[0.75rem] px-3 py-[0.8rem] pt-5 pr-10 border rounded-md shadow-sm focus:outline-none focus:ring-[#3946F0] focus:border-[#3946F0] transition-colors ${
                    errors.confirmPassword
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                />
                <label
                  htmlFor="confirmPassword"
                  className="absolute left-3 top-1 text-gray-500 text-xs transition-all duration-200 peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#3946F0]"
                >
                  Confirm new password
                </label>
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  tabIndex={-1}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  {showConfirm ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
                {errors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 bg-[#3946F0] text-white font-medium rounded-[0.8rem] hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-[#3946F0] focus:ring-offset-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition-all duration-200"
              >
                {isSubmitting ? "Updating password..." : "Update password"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
